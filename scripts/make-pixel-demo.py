#!/usr/bin/env python3
"""Pixel-art edition of the desktop cat (Shimeji/TikTok style).
Produces: 14-pixel-cat-on-desktop.png (static hero)
          15-pixel-cat-on-desktop.gif (animated demo)
          16-pixel-sprites.png (character sheet)"""
from PIL import Image, ImageDraw
import os

ROOT = '/home/user/desktop-cat'
SPRITES = os.path.join(ROOT, 'assets/cat/spritesheets')
OUT = os.path.join(ROOT, 'screenshots')
W, H = 960, 540
PIXEL_H = 38          # sprite height in true pixels
PX = 4                # display upscale (nearest) -> 152 px on screen

def pixelify(img, target_h=PIXEL_H, colors=18):
    w = max(1, int(img.width * target_h / img.height))
    rgb = img.convert('RGB').resize((w, target_h), Image.LANCZOS)
    alpha = img.getchannel('A').resize((w, target_h), Image.LANCZOS)
    q = rgb.quantize(colors=colors, method=Image.MEDIANCUT).convert('RGB')
    a = alpha.point(lambda v: 255 if v > 110 else 0)
    out = q.convert('RGBA')
    out.putalpha(a)
    return out.resize((w * PX, target_h * PX), Image.NEAREST)

def load_sheet(name):
    img = Image.open(os.path.join(SPRITES, name + '.png')).convert('RGBA')
    fw, fh = img.width // 4, img.height
    return [pixelify(img.crop((i * fw, 0, (i + 1) * fw, fh))) for i in range(4)]

def wallpaper():
    wall = Image.new('RGB', (W, H))
    px = wall.load()
    for y in range(H):
        t = y / H
        c = (int(18 + 26 * t), int(12 + 10 * t), int(38 + 48 * t))
        for x in range(W):
            px[x, y] = c
    d = ImageDraw.Draw(wall, 'RGBA')
    for x, w, col in [(60, 120, (120, 60, 160)), (230, 90, (60, 90, 180)),
                      (760, 140, (160, 50, 120)), (600, 80, (70, 60, 170))]:
        d.rounded_rectangle([x, 90, x + w, 300], 12, fill=col + (60,))
        d.rounded_rectangle([x, 90, x + w, 300], 12, outline=col + (160,), width=2)
    for gx in range(0, W, 80):
        d.line([(gx, 0), (gx, H)], fill=(255, 255, 255, 8))
    d.rectangle([0, H - 78, W, H - 74], fill=(255, 105, 180, 70))
    d.rectangle([0, H - 64, W, H], fill=(232, 110, 158, 255))
    d.rectangle([0, H - 64, W, H - 60], fill=(255, 160, 200, 255))
    for i in range(6):
        x = W // 2 - 190 + i * 62
        col = [(90, 60, 110), (110, 70, 130), (80, 60, 120), (120, 80, 140), (100, 70, 130), (90, 65, 115)][i]
        d.rounded_rectangle([x, H - 50, x + 40, H - 14], 9, fill=col + (255,))
    d.text((W - 70, H - 42), '9:41', fill=(255, 235, 245, 255))
    for i in range(4):
        y = 24 + i * 74
        d.rounded_rectangle([18, y, 54, y + 36], 8, fill=(255, 255, 255, 26))
        d.rectangle([22, y + 42, 66, y + 52], fill=(255, 255, 255, 40))
    return wall

walk, idle, sit = load_sheet('walk'), load_sheet('idle'), load_sheet('sit')
sleep, stretch, love = load_sheet('sleep'), load_sheet('stretch'), load_sheet('love')
cat_h = idle[0].height
ground_y = H - 64

def paste_cat(base, fr, x):
    base.paste(fr, (x, ground_y - fr.height), fr)

def hearts_on(img, cx, cy):
    d = ImageDraw.Draw(img)
    for dx, dy, s in [(-36, -50, 16), (12, -74, 11), (44, -38, 13), (-8, -24, 9)]:
        hx, hy = cx + dx, cy + dy
        d.rectangle([hx - s, hy - s + s // 3, hx + s, hy + s // 2], fill=(255, 110, 150, 235))
        d.rectangle([hx - s + s // 3, hy - s, hx + s - s // 3, hy + s // 2], fill=(255, 110, 150, 235))
        d.rectangle([hx - s // 2, hy + s // 2, hx + s // 2, hy + s], fill=(255, 110, 150, 235))

def bubble_on(img, text, cx, cy):
    d = ImageDraw.Draw(img)
    w = 16 + 8 * len(text)
    d.rectangle([cx - w // 2, cy - 18, cx + w // 2, cy + 6], fill=(255, 255, 255, 245))
    d.rectangle([cx - w // 2, cy - 18, cx + w // 2, cy + 6], outline=(138, 75, 107, 255))
    d.rectangle([cx - 6, cy + 6, cx + 6, cy + 12], fill=(255, 255, 255, 245))
    d.text((cx - w // 2 + 8, cy - 10), text, fill=(138, 75, 107, 255))

wall = wallpaper()

# --- static hero ---
hero = wall.copy()
sit_x = W // 2 - sit[0].width // 2
paste_cat(hero, sit[1], sit_x)
bubble_on(hero, 'mrrp~', W // 2, ground_y - cat_h - 52)
hero.save(os.path.join(OUT, '14-pixel-cat-on-desktop.png'))
print('saved 14-pixel-cat-on-desktop.png')

# --- character sheet: frame 0 of every animation, pixel edition ---
names = ['idle','walk','run','sit','sleep','jump','play','love','petting','sad',
         'surprise','stretch','groom','eat','drink','knead','scratch','climb',
         'sneak','pounce','angry','fall','drag','window']
cells = []
maxw = 0
for n in names:
    sheet = Image.open(os.path.join(SPRITES, n + '.png')).convert('RGBA')
    fw = sheet.width // 4
    fr = pixelify(sheet.crop((0, 0, fw, sheet.height)), target_h=32, colors=18)
    cells.append((n, fr))
    maxw = max(maxw, fr.width)
cols, rows = 6, 4
cw, ch = maxw + 28, 32 * PX + 44
sheet_img = Image.new('RGBA', (cols * cw + 32, rows * ch + 32), (253, 243, 246, 255))
d = ImageDraw.Draw(sheet_img)
for i, (n, fr) in enumerate(cells):
    cx = 16 + (i % cols) * cw + (cw - fr.width) // 2
    cy = 16 + (i // cols) * ch
    sheet_img.paste(fr, (cx, cy), fr)
    d.text((16 + (i % cols) * cw + cw // 2 - 22, cy + fr.height + 10), n, fill=(138, 75, 107, 255))
sheet_img.save(os.path.join(OUT, '16-pixel-sprites.png'))
print('saved 16-pixel-sprites.png')

# --- animated gif ---
frames = []
def snap(img, dur=150):
    frames.append((img.convert('P', palette=Image.ADAPTIVE, colors=64), dur))

start_x, end_x = -170, W + 50
steps = 14
for i in range(steps):
    x = int(start_x + (sit_x - start_x) * (i + 1) / steps)
    fr = wall.copy(); paste_cat(fr, walk[i % 4], x); snap(fr, 130)
for i in range(8):
    fr = wall.copy(); paste_cat(fr, sit[i % 4] if i % 2 else idle[i % 4], sit_x)
    if i == 0: bubble_on(fr, 'hello~', W // 2, ground_y - cat_h - 52)
    snap(fr, 170)
for i in range(8):
    fr = wall.copy(); paste_cat(fr, love[i % 4], sit_x)
    hearts_on(fr, sit_x + love[0].width // 2, ground_y - love[0].height // 2)
    if i == 0: bubble_on(fr, 'purr~ <3', W // 2, ground_y - cat_h - 52)
    snap(fr, 160)
for i in range(10):
    fr = wall.copy(); paste_cat(fr, sleep[i % 4], sit_x)
    if i == 0: bubble_on(fr, 'zzz...', W // 2, ground_y - cat_h - 52)
    snap(fr, 210)
for i in range(4):
    fr = wall.copy(); paste_cat(fr, stretch[i], sit_x); snap(fr, 160)
for i in range(12):
    x = int(sit_x + (end_x - sit_x) * (i + 1) / 12)
    fr = wall.copy(); paste_cat(fr, walk[i % 4], x); snap(fr, 120)

gif_path = os.path.join(OUT, '15-pixel-cat-on-desktop.gif')
frames[0][0].save(gif_path, save_all=True, append_images=[f for f, _ in frames[1:]],
                  duration=[d for _, d in frames], loop=0, optimize=True, disposal=1)
print('saved 15-pixel-cat-on-desktop.gif', os.path.getsize(gif_path) // 1024, 'KB', len(frames), 'frames')
