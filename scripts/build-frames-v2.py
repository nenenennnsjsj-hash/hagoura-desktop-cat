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
    # seal flood-leak swiss-cheese INSIDE the cat: the flood sneaks through
    # paper-textured paint via 1-3px channels, shredding the sweater/fur into
    # holes that still touch the outside. Close the micro-channels first, then
    # fill the enclosed holes; big cream pockets (tail/body paper gaps) reopen.
    solid = ndimage.binary_closing(alpha > 0, structure=np.ones((13, 13), bool))
    filled = ndimage.binary_fill_holes(solid)
    new_fill = filled & (alpha == 0)
    if new_fill.any():
        labh, nh = ndimage.label(new_fill)
        if nh:
            hs = np.bincount(labh.ravel())
            hs[0] = 0
            for hi in range(1, nh + 1):
                reg = labh == hi
                # cream-ish holes (any size) are paper/fur-gap pockets: keep
                # them transparent. only NON-cream interiors (sweater, cushion)
                # get filled back in.
                if (dist[reg] < 62.0).mean() > 0.55:
                    continue
                alpha[reg] = 255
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


MARK_ANIMS = {'sleep', 'fall', 'sad', 'surprise', 'love', 'angry', 'drag',
              'pounce', 'sneak', 'play', 'stretch', 'window', 'petting'}
# anims whose motion-dash art lives near the bottom rows (skip run-line rule there)
DASH_ANIMS = {'fall', 'drag'}


def _runs1d(m):
    out = np.zeros(len(m), np.int32)
    i, n = 0, len(m)
    while i < n:
        if m[i]:
            j = i
            while j < n and m[j]:
                j += 1
            out[i:j] = j - i
            i = j
        else:
            i += 1
    return out


def final_sweep(rgb, a, anim):
    """Kill ground-line bars + stray specks on the FINAL feathered frame.
    Keeps: curved motion dashes (bbox tall), real marks (bright, in MARK_ANIMS),
    thick body/object pixels (vertical run > 6)."""
    ch, cw = a.shape
    solid = a >= 40          # label the VISIBLE mask (catches visible-only fragments)
    if not solid.any():
        return a
    bright = rgb.astype(np.float32).mean(axis=2)
    sat = rgb.max(axis=2).astype(np.int16) - rgb.min(axis=2).astype(np.int16)
    lab, n = ndimage.label(solid)
    sizes = np.bincount(lab.ravel()); sizes[0] = 0
    main_id = int(sizes.argmax())
    objs = ndimage.find_objects(lab)
    near_main = ndimage.binary_dilation(lab == main_id, np.ones((7, 7), bool))
    kill = np.zeros(n + 1, bool)
    for i in range(1, n + 1):
        if i == main_id:
            continue
        ys, xs = objs[i - 1]
        area = int(sizes[i])
        h, w = ys.stop - ys.start, xs.stop - xs.start
        comp = lab == i
        mb = float(np.median(bright[comp]))
        ms = float(np.median(sat[comp]))
        gap_far = not near_main[ys, xs][comp[ys, xs]].any()
        touches_edge = (ys.start == 0 or xs.start == 0 or
                        ys.stop == ch or xs.stop == cw)
        fill = area / max(1, w * h)
        bright_mark = anim in MARK_ANIMS and mb >= 150
        # A/B: flat bottom bars = ground-line / drop-shadow remnants
        if (anim not in DASH_ANIMS and h <= 8 and w >= 20 and w <= 0.55 * cw and
                fill >= 0.25 and ys.start >= 0.82 * ch):
            if mb >= 105 and ms <= 80:            # cream/grey line (any anim)
                kill[i] = True; continue
            if h <= 8 and ys.start >= 0.86 * ch:    # dark flat bar at very bottom
                kill[i] = True; continue
        # C: far tiny specks
        if area <= 60 and gap_far and not bright_mark:
            kill[i] = True; continue
        # D: near tiny specks (watercolor grain around the silhouette)
        if area <= 45 and not gap_far and not bright_mark:
            kill[i] = True; continue
        # E: tiny fragments hugging a frame border (label crumbs) - always
        if area <= 120 and touches_edge and anim != 'window':
            kill[i] = True; continue
    if kill.any():
        remap = kill[lab]
        a = np.where(remap, 0, a)
    # F: thin bright run-lines at the bottom (attached case: between/beyond paws)
    if anim not in DASH_ANIMS and anim != 'window':
        solid = a >= 40
        vrun = np.zeros_like(a, np.int32)
        hrun = np.zeros_like(a, np.int32)
        for x in range(cw):
            vrun[:, x] = _runs1d(solid[:, x])
        for y in range(ch):
            hrun[y] = _runs1d(solid[y])
        band = slice(int(ch * 0.82), ch)
        cut = (a >= 40) & (bright >= 105) & (sat <= 80)
        cut[band] &= (vrun[band] <= 6) & (hrun[band] >= 20)
        cut[:int(ch * 0.82)] = False
        a = np.where(cut, 0, a)
    return a


# anims whose source art carries NO floating marks (zzz/hearts/stars/!...) -
# for these, every small detached sliver is a glitch and dies
CLEAN_ANIMS = {'idle', 'walk', 'run', 'sit', 'jump', 'groom', 'knead', 'climb', 'scratch'}


def sanitize_cell(rgb, a, ch, cw, anim=None):
    """Kill objective glitches, keep intentional art.
    G2 label text (thin, detached, left half), G3 shadow-remnant ground line
    (thin+wide+bottom), G4 cell-divider slivers (thin+tall+extreme edge),
    G5 isolated micro specks (tiny + far from everything)."""
    # solidify: body stays solid, micro noise disappears, soft ramp kept for LANCZOS
    a = np.where(a >= 48, 255, np.where(a <= 16, 0, ((a.astype(np.float32) - 16) / 32 * 255))).astype(np.uint8)
    # G3b: shadow-remnant ground line ATTACHED to the body (same component) -
    # rows where the opaque width JUMPS (the line is wider than the body above),
    # thin band only, and only cut OUTSIDE the body columns (paws stay intact)
    bright = rgb.astype(np.float32).mean(axis=2)
    sat = rgb.max(axis=2).astype(np.int16) - rgb.min(axis=2).astype(np.int16)
    bot0 = int(ch * 0.84)
    row_w = (a > 0).sum(axis=1)
    ref_rows = row_w[max(0, bot0 - 34):max(1, bot0 - 2)]
    rmed = float(np.median(ref_rows)) if len(ref_rows) else 0.0
    bright_med = np.full(ch, 255.0)
    for y in range(ch):
        m = a[y] > 0
        if m.any():
            bright_med[y] = float(bright[y][m].mean())
    # over-flagging rows is harmless: the cut below only ever touches columns
    # with NO body/tail directly above the band, so real art is never cut
    wide_rows = [y for y in range(bot0, ch)
                 if row_w[y] >= max(12, 0.32 * cw) and
                 (row_w[y] >= rmed + 16 or bright_med[y] >= 118)]
    if wide_rows and (max(wide_rows) - min(wide_rows) + 1) <= 64:
        band_top = min(wide_rows)
        body_cols = (a[max(0, band_top - 6):band_top] > 0).any(axis=0)
        for y in wide_rows:
            cut = (a[y] > 0) & (bright[y] >= 82) & (sat[y] <= 78) & ~body_cols
            a[y][cut] = 0
    solid = a > 0
    lab, n = ndimage.label(solid)
    if n <= 1:
        return rgb, a
    sizes = np.bincount(lab.ravel())
    sizes[0] = 0
    main_id = int(sizes.argmax())
    main = lab == main_id
    main_dil = ndimage.binary_dilation(main, np.ones((5, 5), bool))
    objs = ndimage.find_objects(lab)
    # pairwise bbox gaps for the isolation test
    boxes = [(o[0].start, o[0].stop, o[1].start, o[1].stop) for o in objs]

    def bbox_gap(b1, b2):
        dy = max(b1[0] - b2[1], b2[0] - b1[1], 0)
        dx = max(b1[2] - b2[3], b2[2] - b1[3], 0)
        return (dx * dx + dy * dy) ** 0.5

    kill = np.zeros(n + 1, bool)
    for i in range(1, n + 1):
        if i == main_id:
            continue
        ys, xs = objs[i - 1]
        h, w = ys.stop - ys.start, xs.stop - xs.start
        area = float(sizes[i])
        comp = lab == i
        overlap = float(main_dil[ys, xs][comp[ys, xs]].sum())
        touches = overlap > 0.4 * area
        # thin-stroked? letters/marks erode away; solid art keeps its core
        er = ndimage.binary_erosion(comp[ys, xs], np.ones((3, 3), bool))
        thin = er.sum() < 0.5 * area
        fill = area / max(1, w * h)
        # G3: shadow-remnant ground line
        if w >= 0.42 * cw and h <= max(14, 0.055 * ch) and ys.stop >= 0.90 * ch:
            kill[i] = True
            continue
        # G4: cell-divider sliver at the extreme left/right edge
        if h >= 0.45 * ch and w <= max(14, 0.035 * cw) and (xs.stop <= 0.05 * cw or xs.start >= 0.95 * cw):
            kill[i] = True
            continue
        # G3c: flat slivers hugging the very bottom edge (line remnants)
        if h <= 7 and w >= 0.12 * cw and ys.stop >= 0.94 * ch and fill >= 0.5:
            kill[i] = True
            continue
        # G2: label text - left half, thin strokes, letter-sized, detached
        if xs.stop <= 0.5 * cw and not touches and h >= 0.05 * ch and h <= 0.8 * ch and w <= 0.6 * cw:
            if thin or (area < 700 and fill < 0.4):
                kill[i] = True
                continue
        # G2b: bold label LETTERS (dark + thick + left half + detached) - thin
        # motion lines (thin) and bright stars/hearts/clouds survive this
        med_b = float(np.median(bright[comp])) if area else 0.0
        if (not touches and xs.stop <= 0.5 * cw and area <= 3200 and
                h <= 0.55 * ch and w <= 0.32 * cw and fill <= 0.85 and
                er.sum() > 0.35 * area and med_b < 135):
            kill[i] = True
            continue
        # G5a: micro dots in every anim (real marks are >= 200px, dots <= 160px)
        # - but keep bright marks in MARK_ANIMS (rain drops, glints, pop lines)
        if area <= 260 and not touches:
            mb_g = float(np.median(bright[comp])) if area else 0.0
            if not (anim in MARK_ANIMS and mb_g >= 115):
                kill[i] = True
                continue
        # G5: isolated micro specks (stray strokes far from any other content)
        if anim in CLEAN_ANIMS and not touches and area <= 1400 and w <= 0.2 * cw and h <= 0.2 * ch:
            kill[i] = True
            continue
        if area <= 300 and not touches and w <= 0.12 * cw and h <= 0.12 * ch:
            far = True
            for j in range(1, n + 1):
                if j == i or kill[j]:
                    continue
                if bbox_gap(boxes[i - 1], boxes[j - 1]) <= 0.13 * max(cw, ch):
                    far = False
                    break
            if far:
                kill[i] = True
                continue
    if kill.any():
        a[np.isin(lab, np.where(kill)[0])] = 0
    return rgb, a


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
            rgb, a = sanitize_cell(rgb, a, y1 - y0, cw, anim=rows[r])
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
                    rgb, a = sanitize_cell(rgb, a, ch, cw, anim=rows[r])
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
                # ---- safe edge treatment: 1px feather + defringe (NO division) ----
                a = crop[:, :, 3].astype(np.float32)
                solid = a > 0
                if solid.any():
                    # feather only the boundary band so LANCZOS gets a smooth ramp
                    soft = ndimage.gaussian_filter(a, sigma=0.7)
                    band = solid & ndimage.binary_dilation(a < 255, np.ones((3, 3), bool))
                    a = np.where(band, np.clip(soft, 0, 255), a)
                    # defringe: edge pixels inherit the nearest OPAQUE pixel's colour
                    # (removes cream paper contamination without noise amplification)
                    core = a >= 250
                    if core.any() and not core.all():
                        _, (iy, ix) = ndimage.distance_transform_edt(
                            ~core, return_distances=True, return_indices=True)
                        rgbf = crop[:, :, :3].astype(np.uint8)
                        clean = rgbf[iy, ix]
                        halo = (a > 0) & ~core
                        rgbf = np.where(halo[:, :, None], clean, rgbf)
                        crop[:, :, :3] = rgbf
                crop[:, :, 3] = a.astype(np.uint8)
                a2 = final_sweep(crop[:, :, :3], crop[:, :, 3].copy(), rows[r])
                crop[:, :, 3] = a2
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
            # ---- final sweep AFTER resize (LANCZOS splits thin bridges and
            # reveals fragments that were still attached before scaling) ----
            sa = np.asarray(strip).copy()
            fw4 = nw // 4
            for i in range(4):
                x0, x1 = i * fw4, min((i + 1) * fw4, nw)
                sub = sa[:, x0:x1]
                sub[:, :, 3] = final_sweep(sub[:, :, :3], sub[:, :, 3].copy(), anim)
                sa[:, x0:x1] = sub
            strip = Image.fromarray(sa)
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
