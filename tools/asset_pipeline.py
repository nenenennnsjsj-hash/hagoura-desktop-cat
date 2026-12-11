#!/usr/bin/env python3
"""
Desktop Cat — Character Asset Pipeline
======================================
Slices the reference sprite sheets (the user's cat artwork) into individual
transparent frames and rebuilds them as uniform, bottom-aligned animation
strips + an asset manifest consumed by the Electron app.

Pipeline stages
---------------
1. Load reference sheet, sample background colour (robust median of borders).
2. Pre-clean watermarks / artifacts.
3. Segment rows (animation bands) via horizontal projection of content.
4. Segment cells (frames) via vertical projection clustering (labels are tiny
   clusters and get filtered by size).
5. Remove label text (small dark connected components hugging the top-left).
6. Background removal: flood-fill from crop borders (keeps cream-coloured
   *interior* details such as the bow and muzzle intact), soft alpha feathering.
7. Trim to content, bottom-centre align to a uniform per-animation canvas.
8. Emit strip sprite sheets (PNG, RGBA) + manifest.json + app icons.

Usage:  python3 tools/asset_pipeline.py
"""

from __future__ import annotations

import json
import os
import re
import sys
from collections import deque
from datetime import date

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UPLOADS = "/home/user/uploads"
OUT_SPRITES = os.path.join(ROOT, "assets", "cat", "spritesheets")
OUT_FRAMES = os.path.join(ROOT, "assets", "cat", "processed")
OUT_REFS = os.path.join(ROOT, "assets", "cat", "references")
OUT_ICONS = os.path.join(ROOT, "assets", "cat", "icons")
MANIFEST = os.path.join(ROOT, "assets", "cat", "manifest.json")

# ---------------------------------------------------------------- sheet maps
# (file, [animation name per row top->bottom])
SHEETS = [
    (
        "qwen_image_1796412143508.jpg",
        ["petting", "love", "surprise", "angry", "sad", "drag", "fall", "window"],
    ),
    (
        "tsk_a902cb23c31e9257_62919039_٢٠٢٦١٢٠٤_١٠٣٢٢٠٢٦٣٢.png",
        ["idle", "walk", "run", "sit", "sleep", "jump", "play", "stretch"],
    ),
    (
        "qwen_image_1796412142243.jpg",
        ["groom", "eat", "drink", "knead", "scratch", "climb", "sneak", "pounce"],
    ),
]

# playback defaults per animation
FPS = {
    "idle": 3, "blink": 10, "walk": 8, "run": 12, "sit": 3, "sleep": 2,
    "stretch": 3, "jump": 10, "play": 6, "groom": 5, "eat": 6, "drink": 5,
    "knead": 5, "scratch": 8, "climb": 6, "sneak": 8, "pounce": 10,
    "petting": 4, "love": 5, "surprise": 8, "angry": 6, "sad": 3,
    "drag": 8, "fall": 10, "window": 2,
}
LOOP = {name: True for name in FPS}          # all strips loop; engine gates duration
LOOP.update({"surprise": False, "fall": False, "jump": False})

BG_TOL = 42          # flood-fill background tolerance (RGB euclidean)
FEATHER = 1.1        # alpha feather radius (px)


# ------------------------------------------------------------------ helpers
def rgb_dist(a: np.ndarray, ref: np.ndarray) -> np.ndarray:
    d = a.astype(np.int32) - ref.astype(np.int32)
    return np.sqrt((d * d).sum(axis=-1))


def median_border(arr: np.ndarray) -> np.ndarray:
    h, w, _ = arr.shape
    edges = np.concatenate([
        arr[:6, :].reshape(-1, 3), arr[-6:, :].reshape(-1, 3),
        arr[:, :6].reshape(-1, 3), arr[:, -6:].reshape(-1, 3),
    ])
    return np.median(edges, axis=0).astype(np.uint8)


def cluster_ranges(mask1d: np.ndarray, min_gap: int, min_len: int):
    """Split a 1-D boolean projection into clusters separated by gaps."""
    idx = np.flatnonzero(mask1d)
    if idx.size == 0:
        return []
    clusters, start, prev = [], idx[0], idx[0]
    for i in idx[1:]:
        if i - prev > min_gap:
            clusters.append((start, prev))
            start = i
        prev = i
    clusters.append((start, prev))
    return [(a, b) for a, b in clusters if b - a + 1 >= min_len]


def adaptive_split(counts: np.ndarray, gap_min: int, target: int,
                   min_len: int = 4, lo_frac: float = 0.12):
    """Enforce exactly `target` content clusters on a 1-D projection.

    Noise can bridge real gaps (→ too few clusters) or speckle can split one
    object (→ too many). Merge the closest adjacent pairs first (noise splits
    always have smaller gaps than real ones), then split oversized clusters at
    their deepest internal valley.
    """
    clusters = cluster_ranges(counts > 0, min_gap=gap_min, min_len=min_len)
    while len(clusters) > target:
        gaps = [(clusters[i + 1][0] - clusters[i][1], i)
                for i in range(len(clusters) - 1)]
        _, i = min(gaps)
        clusters[i] = (clusters[i][0], clusters[i + 1][1])
        del clusters[i + 1]
    while len(clusters) < target:
        widths = [b - a for a, b in clusters]
        did = False
        for i in sorted(range(len(clusters)), key=lambda k: -widths[k]):
            a, b = clusters[i]
            L = b - a
            if L < 2 * min_len:
                continue
            s, e = a + int(L * lo_frac), b - int(L * lo_frac)
            valley = s + int(np.argmin(counts[s:e + 1]))
            if valley <= a + 1 or valley >= b - 1:
                continue
            clusters[i:i + 1] = [(a, valley), (valley + 1, b)]
            did = True
            break
        if not did:
            break
    return clusters


def connected_components(mask: np.ndarray):
    """Simple 2-pass-free BFS labelling. Returns list of component pixel lists."""
    h, w = mask.shape
    seen = np.zeros_like(mask, dtype=bool)
    comps = []
    for y in range(h):
        row = mask[y]
        for x in np.flatnonzero(row & ~seen[y]):
            q = deque([(y, x)])
            seen[y, x] = True
            pix = []
            while q:
                cy, cx = q.popleft()
                pix.append((cy, cx))
                for ny, nx in ((cy-1, cx), (cy+1, cx), (cy, cx-1), (cy, cx+1)):
                    if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True
                        q.append((ny, nx))
            comps.append(pix)
    return comps


MARK = (1, 254, 3)  # unique marker for erased label pixels


def remove_label_text(crop: Image.Image, bg_ref: np.ndarray) -> Image.Image:
    """Erase the row-label word hugging the top-left corner of a cell-0 crop.

    Labels are printed words of small letter components sharing a baseline.
    A 'text run' = >= 2 small components with aligned tops; clouds, drops,
    hearts and cat parts fail the size/alignment tests and survive.
    """
    arr = np.array(crop.convert("RGB")).astype(np.int32)
    h, w, _ = arr.shape
    dist = rgb_dist(arr.astype(np.uint8), bg_ref)
    zone = np.zeros((h, w), dtype=bool)
    zone[: int(h * 0.30), : int(w * 0.92)] = True
    fg = (dist > 30) & zone
    luma = arr.mean(axis=-1)

    comps = connected_components(fg)
    cands = []
    for pix in comps:
        a = np.array(pix)
        ys, xs = a[:, 0], a[:, 1]
        y1 = int(ys.max())
        bh = int(ys.max() - ys.min() + 1)
        bw = int(xs.max() - xs.min() + 1)
        lv = luma[ys, xs]
        # glyph = compact dark-dominant mark; dust (<80px) and thin ground
        # strokes (aspect > 2) are excluded so baselines stay trustworthy
        if (80 <= len(pix) < 1100 and 8 <= bh < 40 and bw <= 2.0 * bh
                and float((lv < 120).mean()) > 0.5):
            cands.append((pix, y1))

    kill: set[tuple[int, int]] = set()
    if len(cands) >= 3:
        # a label word = >= 3 glyphs sharing one baseline (y1 within +-4px)
        best, best_n = None, 0
        for _, y1 in cands:
            n = sum(1 for _, y2 in cands if abs(y2 - y1) <= 4)
            if n > best_n:
                best, best_n = y1, n
        if best_n >= 3:
            for pix, y1 in cands:
                if abs(y1 - best) <= 4:
                    kill.update(pix)

    for py, px in kill:
        arr[py, px] = MARK
    return Image.fromarray(arr.astype(np.uint8))


def drop_islands(im: Image.Image, min_area: int = 200) -> Image.Image:
    """Remove tiny disconnected foreground specks and edge slivers."""
    a = np.array(im.getchannel("A"))
    fg = a > 30
    out = np.array(im)
    for pix in connected_components(fg):
        ay = np.array(pix)
        ys, xs = ay[:, 0], ay[:, 1]
        bh = ys.max() - ys.min() + 1
        bw = xs.max() - xs.min() + 1
        sliver = bw <= 3 and len(pix) / float(bw * bh) > 0.8
        if len(pix) < min_area or sliver:
            for py, px in pix:
                out[py, px] = (0, 0, 0, 0)
    return Image.fromarray(out, "RGBA")


def cutout(crop: Image.Image, bg_ref: np.ndarray) -> Image.Image:
    """Flood-fill background removal → RGBA with feathered alpha."""
    img = crop.convert("RGB")
    arr = np.array(img)
    h, w, _ = arr.shape
    sentinel = (255, 0, 255)
    # seed flood fill from border pixels that look like background
    dist = rgb_dist(arr, bg_ref)
    border_like = np.zeros((h, w), dtype=bool)
    border_like[0, :] = dist[0, :] < BG_TOL
    border_like[-1, :] = dist[-1, :] < BG_TOL
    border_like[:, 0] = dist[:, 0] < BG_TOL
    border_like[:, -1] = dist[:, -1] < BG_TOL
    seeds = list(zip(*np.nonzero(border_like)))
    step = max(1, len(seeds) // 400 + 1)
    for y, x in seeds[::step]:
        if tuple(img.getpixel((x, y))) == sentinel:
            continue
        ImageDraw.floodfill(img, (x, y), sentinel, thresh=BG_TOL)
    arr2 = np.array(img)
    bg_mask = np.all(arr2 == np.array(sentinel, dtype=np.uint8), axis=-1)
    # pixels whose colour is close to bg *and* touch the flood region get cleared
    # (soft halo): dilate bg_mask by one px over bg-like pixels
    soft = (dist < BG_TOL + 22)
    grown = bg_mask.copy()
    grown[1:, :] |= bg_mask[:-1, :] & soft[1:, :]
    grown[:-1, :] |= bg_mask[1:, :] & soft[:-1, :]
    grown[:, 1:] |= bg_mask[:, :-1] & soft[:, 1:]
    grown[:, :-1] |= bg_mask[:, 1:] & soft[:, :-1]

    rgba = np.dstack([arr2, np.where(grown, 0, 255).astype(np.uint8)])
    rgba[grown] = (0, 0, 0, 0)
    out = Image.fromarray(rgba, "RGBA")
    if FEATHER:
        alpha = out.getchannel("A").filter(ImageFilter.GaussianBlur(FEATHER))
        out.putalpha(alpha)
    return out


def trim(im: Image.Image, alpha_min: int = 12) -> Image.Image:
    a = np.array(im.getchannel("A"))
    ys, xs = np.nonzero(a > alpha_min)
    if xs.size == 0:
        return im
    return im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


def clean_watermarks(arr: np.ndarray, bg_ref: np.ndarray, sheet_name: str) -> np.ndarray:
    """Blank out greyscale watermark text (e.g. 'Qwen') in bottom-right corner."""
    h, w, _ = arr.shape
    mx = arr.max(axis=-1).astype(np.int32)
    mn = arr.min(axis=-1).astype(np.int32)
    sat = (mx - mn) / np.maximum(mx, 1)
    luma = arr.mean(axis=-1)
    greyish = (sat < 0.22) & (luma > 105) & (luma < 232)
    zone = np.zeros((h, w), dtype=bool)
    zone[int(h * 0.952):, int(w * 0.70):] = True
    kill = greyish & zone
    arr = arr.copy()
    arr[kill] = bg_ref
    return arr


# -------------------------------------------------------------------- main
def process_sheet(path: str, names: list[str]) -> list[dict]:
    raw = Image.open(path).convert("RGB")
    arr = np.array(raw)
    bg_ref = median_border(arr)
    arr = clean_watermarks(arr, bg_ref, os.path.basename(path))
    sheet_img = Image.fromarray(arr)
    h, w, _ = arr.shape

    content = rgb_dist(arr, bg_ref) > 36          # not-background (JPEG-noise-proof)
    row_counts = content.sum(axis=1)
    bands = adaptive_split(row_counts, gap_min=6, target=len(names),
                           min_len=int(h * 0.02))
    if len(bands) != len(names):
        print(f"  [warn] {os.path.basename(path)}: found {len(bands)} bands, expected {len(names)}")

    results = []
    for bi, (y0, y1) in enumerate(bands[: len(names)]):
        name = names[bi]
        band = content[y0: y1 + 1, :]
        col_counts = band.sum(axis=0)
        cells = adaptive_split(col_counts, gap_min=8, target=4,
                               min_len=int(w * 0.05))
        cells = sorted(cells)
        if len(cells) != 4:
            print(f"  [warn] {name}: found {len(cells)} cells (expected 4)")

        frames = []
        for ci, (x0, x1) in enumerate(cells):
            # margins: horizontal only, clipped to the gap so we never absorb
            # neighbouring frames or the row above/below (ground-line slivers)
            left = 14 if ci == 0 else max(2, min(14, (x0 - cells[ci - 1][1]) // 2 - 1))
            right = 14 if ci == len(cells) - 1 else max(2, min(14, (cells[ci + 1][0] - x1) // 2 - 1))
            crop = sheet_img.crop((
                max(0, x0 - left), y0,
                min(w, x1 + 1 + right), y1 + 1,
            ))
            if ci == 0:
                crop = remove_label_text(crop, bg_ref)
                # label-removed pixels are marked → repaint as sheet background
                ca = np.array(crop)
                ca[np.all(ca == np.array(MARK, dtype=np.uint8), axis=-1)] = bg_ref
                crop = Image.fromarray(ca)
            fg = cutout(crop, bg_ref)
            fg = drop_islands(fg)
            fg = trim(fg)
            frames.append(fg)

        fw = max(f.width for f in frames)
        fh = max(f.height for f in frames)
        strip = Image.new("RGBA", (fw * len(frames), fh), (0, 0, 0, 0))
        for i, f in enumerate(frames):
            # bottom-centre alignment keeps ground line stable between frames
            strip.paste(f, (i * fw + (fw - f.width) // 2, fh - f.height), f)
        os.makedirs(OUT_SPRITES, exist_ok=True)
        strip_path = os.path.join(OUT_SPRITES, f"{name}.png")
        strip.save(strip_path)

        os.makedirs(os.path.join(OUT_FRAMES, name), exist_ok=True)
        for i, f in enumerate(frames):
            f.save(os.path.join(OUT_FRAMES, name, f"{i:02d}.png"))

        results.append({
            "name": name,
            "file": f"spritesheets/{name}.png",
            "frames": len(frames),
            "frameWidth": fw,
            "frameHeight": fh,
            "fps": FPS.get(name, 6),
            "loop": LOOP.get(name, True),
        })
        print(f"  ok {name}: {len(frames)} frames {fw}x{fh}")
    return results


def make_icons() -> None:
    """App icons from the idle frame 1 cutout."""
    src = Image.open(os.path.join(OUT_FRAMES, "idle", "00.png")).convert("RGBA")
    for size in (512, 256, 128, 64, 32):
        canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        draw = ImageDraw.Draw(canvas)
        r = size // 5
        draw.rounded_rectangle([0, 0, size - 1, size - 1], radius=r,
                               fill=(122, 44, 62, 255))          # burgundy card
        draw.rounded_rectangle([size * 0.06, size * 0.06, size * 0.94, size * 0.94],
                               radius=r * 0.8, outline=(240, 224, 198, 255),
                               width=max(2, size // 64))
        scale = size * 0.78 / max(src.width, src.height)
        nw, nh = int(src.width * scale), int(src.height * scale)
        im = src.resize((nw, nh), Image.LANCZOS)
        canvas.alpha_composite(im, ((size - nw) // 2, size - nh + int(size * 0.10)))
        os.makedirs(OUT_ICONS, exist_ok=True)
        canvas.save(os.path.join(OUT_ICONS, f"icon_{size}.png"))
    print("  ok icons")


def main() -> int:
    for d in (OUT_SPRITES, OUT_FRAMES, OUT_REFS, OUT_ICONS):
        os.makedirs(d, exist_ok=True)

    animations = {}
    for fname, names in SHEETS:
        path = os.path.join(UPLOADS, fname)
        print(f"sheet {fname}")
        # keep a copy of the untouched reference
        Image.open(path).convert("RGB").save(
            os.path.join(OUT_REFS, re.sub(r"[^\w.]", "_", fname) + ".png"))
        for entry in process_sheet(path, names):
            animations[entry["name"]] = entry

    make_icons()

    manifest = {
        "version": 1,
        "generated": str(date.today()),
        "character": {
            "species": "cat",
            "style": "chibi watercolor illustration",
            "fur": "brown tabby with dark stripes, cream muzzle and chest",
            "eyes": "large amber/golden with dark pupils",
            "outfit": "burgundy sweater cape, cream bow, gold bell",
            "paws": "white mittens",
        },
        "animations": animations,
    }
    with open(MANIFEST, "w") as f:
        json.dump(manifest, f, indent=2)
    print(f"manifest → {MANIFEST}  ({len(animations)} animations)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
