#!/usr/bin/env python3
"""Rebuild هجورة sprite strips from the watercolor source sheets (best version).

Sources (in /home/user/uploads):
  sheet A  qwen_image_1796412143508.jpg  1664x2496  petting..window
  sheet B  qwen_image_1796412142243.jpg  1376x2752  groom..pounce
  sheet C  tsk_...png                    1376x2752  idle..stretch (Qwen watermark)

Pipeline per cell:
  1) edge flood-fill paper removal (multi-seed, gradient-proof)
  2) pocket cleanup: delete isolated cream-like components (soft-wall bg pockets)
  3) label-text kill: dark-neutral pixels in the top-left zone that CONSISTENTLY
     appear at the same spot across rows = the printed label (voting, 4+ of 8)
  4) Qwen watermark kill (sheet C bottom-right, neutral-bright pixels)
Then per-row union bbox crop -> 4-frame strip (frame-aligned).
"""
import json
import os
import datetime
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UP = '/home/user/uploads'
OUT = os.path.join(ROOT, 'assets/cat/spritesheets')
MANIFEST = os.path.join(ROOT, 'assets/cat/manifest.json')
REFS = os.path.join(ROOT, 'assets/cat/references')

SHEETS = [
    ('qwen_image_1796412143508.jpg',
     ['petting', 'love', 'surprise', 'angry', 'sad', 'drag', 'fall', 'window']),
    ('qwen_image_1796412142243.jpg',
     ['groom', 'eat', 'drink', 'knead', 'scratch', 'climb', 'sneak', 'pounce']),
    ('tsk_a902cb23c31e9257_62919039_٢٠٢٦١٢٠٤_١٠٣٢٢٠٢٦٣٢.png',
     ['idle', 'walk', 'run', 'sit', 'sleep', 'jump', 'play', 'stretch']),
]

MAGIC = (255, 0, 255)
UNIT = 322  # normalised unit height (ref-project compatible)
BG_DIST_POCKET = 40.0     # cream-like: delete isolated components of this
POCKET_FRACTION = 0.75    # ...when 75% of the component is cream-like
BG = np.array([253, 247, 235])


def flood_cell(img, cw, y0, y1, c):
    """Edge flood-fill paper removal; returns (rgb uint8 array, bg bool mask)."""
    ch = y1 - y0
    x0 = c * cw
    cell = img.crop((x0, y0, x0 + cw, y1)).convert('RGB')
    seeds = []
    step = 12
    for x in range(0, cw, step):
        seeds.append((x, 0))
        seeds.append((x, ch - 1))
    for y in range(0, ch, step):
        seeds.append((0, y))
        seeds.append((cw - 1, y))
    for sx, sy in seeds:
        if cell.getpixel((sx, sy)) == MAGIC:
            continue
        ImageDraw.floodfill(cell, (sx, sy), MAGIC, thresh=52)
    arr = np.array(cell)
    bg = (arr[:, :, 0] == MAGIC[0]) & (arr[:, :, 1] == MAGIC[1]) & (arr[:, :, 2] == MAGIC[2])
    rgb = np.array(img.crop((x0, y0, x0 + cw, y1)).convert('RGB'))
    return rgb, bg


def clean_pockets(rgb, alpha):
    """Delete cream pockets: morphological reconstruction from the transparent
    side through cream-like pixels (dist < 45). Dark outlines (dist > 52) that
    already stopped the first flood also stop this, so white paws/muzzles/milk
    survive; soft-walled paper pockets and edge scribbles get eaten."""
    dist = np.sqrt(((rgb.astype(np.float32) - BG) ** 2).sum(axis=2))
    bg = alpha == 0
    reachable = ndimage.binary_propagation(bg, mask=dist < 45.0)
    alpha[reachable] = 0
    # leftover: isolated cream-only specks
    lab, n = ndimage.label(alpha > 0)
    if n == 0:
        return alpha
    ids = np.arange(1, n + 1)
    sizes = ndimage.sum(np.ones_like(lab), lab, ids)
    cream = dist < BG_DIST_POCKET
    cream_count = ndimage.sum(cream, lab, ids)
    frac = cream_count / np.maximum(sizes, 1)
    kill_ids = ids[((frac > POCKET_FRACTION) & (sizes < 50000)) | ((frac > 0.55) & (sizes < 3500))]
    if len(kill_ids):
        alpha[np.isin(lab, kill_ids)] = 0
    return alpha


def kill_label_components(a):
    """Kill components FULLY contained in the top-left label rect. Printed
    labels sit there untouched; hands/clouds/paws either cross the rect edges
    or touch the cell top edge and therefore survive. A 1px erosion (with the
    outer border kept) breaks antialiasing bridges between letters and hands."""
    h, w = a.shape
    x1, y1 = int(w * 0.50), int(h * 0.22)
    solid = ndimage.binary_erosion(a > 0, np.ones((3, 3)), border_value=1)
    lab, n = ndimage.label(solid)
    if n == 0:
        return a
    objs = ndimage.find_objects(lab)
    for i, sl in enumerate(objs, start=1):
        ys, xs = sl
        if ys.stop <= y1 and xs.stop <= x1 and ys.start > 2:
            # kill the FULL letter shape: dilate the eroded core 3px (erosion
            # shrank it 1px; the extra margin removes the antialiasing rim)
            grow = ndimage.binary_dilation(lab == i, np.ones((3, 3)), iterations=3)
            a[grow & (a > 0)] = 0
    return a


def dark_neutral_mask(rgb):
    bright = rgb.astype(np.float16).mean(axis=2)
    sat = rgb.max(axis=2).astype(np.int16) - rgb.min(axis=2).astype(np.int16)
    return (bright < 150) & (sat < 45)


def row_bands(img, W, H):
    """Detect the 8 content bands: boundaries at the cream-fraction peaks
    nearest each regular grid line (robust to tall props crossing gaps)."""
    arr = np.array(img.convert('RGB')).astype(np.int16)
    dist = np.sqrt(((arr - BG) ** 2).sum(axis=2))
    cream = dist < 55
    frac = cream.mean(axis=1)
    # smooth
    k = 7
    pad = np.pad(frac, k, mode='edge')
    sm = np.convolve(pad, np.ones(2 * k + 1) / (2 * k + 1), mode='same')[k:-k]
    bounds = [0]
    for i in range(7):
        est = H * (i + 1) / 8
        w = H / 16
        lo, hi = int(max(1, est - w)), int(min(H - 1, est + w))
        peak = lo + int(np.argmax(sm[lo:hi]))
        peak = max(peak, bounds[-1] + H // 12)   # keep bands >= ~1/12 sheet
        bounds.append(peak)
    bounds.append(H)
    return [(bounds[i], bounds[i + 1]) for i in range(8)]


def main():
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(REFS, exist_ok=True)
    manifest = json.load(open(MANIFEST))
    old = manifest['animations']
    for si, (fname, rows) in enumerate(SHEETS):
        path = os.path.join(UP, fname)
        img = Image.open(path).convert('RGBA')
        W, H = img.size
        cw = W // 4
        bands = row_bands(img, W, H)
        print('sheet', si, 'row bands:', bands)
        # keep a dated copy of the source sheet
        thumb = img.copy()
        thumb.thumbnail((1024, 2048))
        thumb.save(os.path.join(REFS, f'source-v2-{si}.png'))

        # pass 1: flood + pocket cleanup + collect label votes
        cells_rgb, cells_a = [], []
        for r in range(8):
            y0, y1 = bands[r]
            rgb, bg = flood_cell(img, cw, y0, y1, 0)
            a = (~bg * 255).astype(np.uint8)
            a = clean_pockets(rgb, a)
            a = kill_label_components(a)
            cells_rgb.append((rgb, a))

        for r in range(8):
            y0, y1 = bands[r]
            ch = y1 - y0
            cells = []
            for c in range(4):
                if c == 0:
                    rgb, a = cells_rgb[r]
                    rgb, a = rgb.copy(), a.copy()
                else:
                    rgb, bg = flood_cell(img, cw, y0, y1, c)
                    a = (~bg * 255).astype(np.uint8)
                    a = clean_pockets(rgb, a)
                    if si == 2 and r == 7 and c == 3:
                        # Qwen watermark: neutral-bright pixels in the bottom-right
                        yy0, xx0 = int(ch * 0.80), int(cw * 0.32)
                        sub = rgb[yy0:, xx0:]
                        bright = sub.astype(np.float16).mean(axis=2)
                        sat = sub.max(axis=2).astype(np.int16) - sub.min(axis=2).astype(np.int16)
                        a[yy0:, xx0:][(bright > 195) & (sat < 25)] = 0
                cells.append(np.dstack([rgb, a]))
            # union bbox across the 4 frames (keeps frame alignment!)
            aa = np.stack([c[:, :, 3] for c in cells]).max(axis=0)
            ys, xs = np.where(aa > 0)
            if len(xs) == 0:
                raise RuntimeError(f'empty row {rows[r]}')
            bx0, bx1 = int(xs.min()), int(xs.max()) + 1
            by0, by1 = int(ys.min()), int(ys.max()) + 1
            fw, fh = bx1 - bx0, by1 - by0
            strip = Image.new('RGBA', (fw * 4, fh))
            bottoms = []
            for i, cell in enumerate(cells):
                crop = cell[by0:by1, bx0:bx1].astype(np.uint8)
                # ---- soft de-matted edges (ref project technique) ----
                a = crop[:, :, 3].astype(np.float32)
                solid = a > 0
                near_bg = np.zeros_like(solid)
                near_bg[1:, :] |= ~solid[1:, :]; near_bg[:-1, :] |= ~solid[:-1, :]
                near_bg[:, 1:] |= ~solid[:, 1:]; near_bg[:, :-1] |= ~solid[:, :-1]
                edge = solid & near_bg
                rgbf = crop[:, :, :3].astype(np.float32)
                dist = np.sqrt(((rgbf - BG) ** 2).sum(axis=2))
                aa = np.clip((dist - 16.0) / 40.0, 0, 1)
                a[edge] = np.where(aa[edge] < 0.05, 0, aa[edge] * 255)
                # un-matte: subtract the paper colour under semi-transparent edges
                frac = np.clip(a / 255.0, 0.05, 1)[:, :, None]
                un = np.clip((rgbf - (1 - frac) * BG) / frac, 0, 255)
                crop[:, :, :3] = np.where(edge[:, :, None], un, rgbf).astype(np.uint8)
                crop[:, :, 3] = a.astype(np.uint8)
                strip.paste(Image.fromarray(crop), (i * fw, 0))
                # ---- feet baseline: lowest row with real content (>15 px) ----
                rows_op = (crop[:, :, 3] > 100).sum(axis=1)
                idx = np.where(rows_op >= 15)[0]
                bottoms.append(int(idx.max()) if len(idx) else fh - 1)
            anim = rows[r]
            baseline = int(np.median(bottoms))
            # ---- UNIT normalization: consistent cat size across anims ----
            s = UNIT / (y1 - y0)
            nw, nh = max(2, round(fw * 4 * s)), max(2, round(fh * s))
            strip = strip.resize((nw, nh), Image.LANCZOS)
            out = os.path.join(OUT, f'{anim}.png')
            strip.save(out)
            meta = old[anim]
            meta.update({
                'frameWidth': nw // 4, 'frameHeight': nh, 'frames': 4,
                'baseline': round(baseline * s),
                'unit': UNIT,
            })
            print(f'{anim:10s} {nw//4:4d}x{nh:<4d} base={round(baseline*s):3d} ({os.path.getsize(out)//1024} KB)')
    manifest['generated'] = datetime.datetime.now().isoformat(timespec='seconds')
    manifest['sourceSheets'] = [s[0] for s in SHEETS]
    manifest['note'] = 'sliced from v2 watercolor sheets (best version) - edge flood-fill + pocket cleanup + voted label removal, union bbox per row'
    json.dump(manifest, open(MANIFEST, 'w'), ensure_ascii=False, indent=2)
    print('manifest updated: 24 anims')


if __name__ == '__main__':
    main()
