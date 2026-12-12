#!/usr/bin/env python3
"""Composite a realistic desktop scene from the captured screenshots."""
from PIL import Image, ImageDraw, ImageFilter
import os

ROOT = '/home/user/desktop-cat'
SHOTS = os.path.join(ROOT, 'screenshots')
OUT = os.path.join(SHOTS, '10-desktop-scene.png')

W, H = 1920, 1080

# --- pastel wallpaper: dawn sky gradient with a soft sun glow ---
wall = Image.new('RGB', (W, H))
px = wall.load()
top = (214, 198, 232)     # lavender
mid = (248, 216, 224)     # rose
bot = (253, 236, 214)     # peach
for y in range(H):
    t = y / H
    if t < 0.55:
        k = t / 0.55
        c = tuple(int(top[i] + (mid[i] - top[i]) * k) for i in range(3))
    else:
        k = (t - 0.55) / 0.45
        c = tuple(int(mid[i] + (bot[i] - mid[i]) * k) for i in range(3))
    for x in range(W):
        px[x, y] = c

# sun glow
glow = Image.new('L', (W, H), 0)
gd = ImageDraw.Draw(glow)
cx, cy, r = int(W * 0.72), int(H * 0.30), 240
gd.ellipse([cx - r, cy - r, cx + r, cy + r], fill=90)
gd.ellipse([cx - r // 2, cy - r // 2, cx + r // 2, cy + r // 2], fill=140)
glow = glow.filter(ImageFilter.GaussianBlur(80))
wall = Image.composite(Image.new('RGB', (W, H), (255, 246, 224)), wall, glow)

# --- taskbar ---
draw = ImageDraw.Draw(wall, 'RGBA')
draw.rectangle([0, H - 64, W, H], fill=(40, 28, 46, 220))
# taskbar icons (simple rounded squares)
for i, emoji_col in enumerate([(236, 130, 148), (240, 200, 150), (180, 170, 220), (250, 224, 160)]):
    x = W // 2 - 150 + i * 74
    draw.rounded_rectangle([x, H - 52, x + 44, H - 12], 10, fill=emoji_col + (255,))
# tiny cat icon pinned (burgundy)
draw.rounded_rectangle([W // 2 - 222, H - 52, W // 2 - 178, H - 12], 10, fill=(138, 75, 107, 255))
draw.ellipse([W // 2 - 212, H - 44, W // 2 - 188, H - 20], fill=(255, 240, 245, 255))
# clock
draw.text((W - 120, H - 42), '9:41  AM', fill=(255, 235, 240, 255))

# --- window chrome helper ---
def window_frame(img, x, y, scale_w, title):
    ratio = scale_w / img.width
    tw, th = scale_w, int(img.height * ratio)
    body = img.resize((tw, th), Image.LANCZOS).convert('RGB')
    bar = 36
    win = Image.new('RGBA', (tw, th + bar), (0, 0, 0, 0))
    d = ImageDraw.Draw(win)
    d.rounded_rectangle([0, 0, tw, th + bar], 14, fill=(252, 248, 246, 255))
    win.paste(body, (0, bar))
    for i, col in enumerate([(255, 95, 86), (255, 189, 46), (39, 201, 63)]):
        d.ellipse([16 + i * 22, 12, 28 + i * 22, 24], fill=col + (255,))
    d.text((tw // 2 - 40, 11), title, fill=(120, 90, 105, 255))
    shadow = Image.new('RGBA', (tw + 60, th + bar + 60), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle([30, 30, tw + 30, th + bar + 30], 16, fill=(60, 30, 50, 90))
    shadow = shadow.filter(ImageFilter.GaussianBlur(18))
    shadow.alpha_composite(win, (0, 0))
    wall.paste(shadow, (x - 30, y - 30), shadow)

# --- panel window (left side, like an open app) ---
panel = Image.open(os.path.join(SHOTS, '09-panel.png'))
window_frame(panel, 150, 170, 860, 'Desktop Cat - Control Panel')

# --- pet cat on the desktop (bottom right area) ---
pet = Image.open(os.path.join(SHOTS, '01-idle.png')).convert('RGBA')
pw = 470
pet = pet.resize((pw, int(pet.height * pw / pet.width)), Image.LANCZOS)
px_x, px_y = W - pw - 260, H - 64 - pet.height + 60
wall.paste(pet, (px_x, px_y), pet)

wall.save(OUT)
print('saved', OUT)
