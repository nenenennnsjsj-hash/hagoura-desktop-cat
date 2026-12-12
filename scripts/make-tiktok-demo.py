#!/usr/bin/env python3
"""TikTok-style demo: small cat living on the desktop taskbar.
Produces: 12-desktop-like-tiktok.png (static) + 13-cat-on-desktop.gif (animated)."""
from PIL import Image, ImageDraw, ImageFilter
import os

ROOT = '/home/user/desktop-cat'
SPRITES = os.path.join(ROOT, 'assets/cat/spritesheets')
OUT = os.path.join(ROOT, 'screenshots')
W, H = 960, 540          # gif dimensions (hd look, small file)
SCALE_CAT = 0.62         # sprite display scale (~155px tall cat, like the video)

def load_sheet(name):
    img = Image.open(os.path.join(SPRITES, name + '.png')).convert('RGBA')
    fw, fh = img.width // 4, img.height
    frames = [img.crop((i * fw, 0, (i + 1) * fw, fh)) for i in range(4)]
    nw = int(fw * SCALE_CAT)
    nh = int(fh * SCALE_CAT)
    return [f.resize((nw, nh), Image.LANCZOS) for f in frames]

def wallpaper():
    """Dark neon-night desktop (original, evokes the video mood)."""
    wall = Image.new('RGB', (W, H))
    px = wall.load()
    for y in range(H):
        t = y / H
        c = (int(18 + 26 * t), int(12 + 10 * t), int(38 + 48 * t))
        for x in range(W):
            px[x, y] = c
    d = ImageDraw.Draw(wall, 'RGBA')
    # neon glow bars (abstract 'city window' lights)
    for x, w, col in [(60, 120, (120, 60, 160)), (230, 90, (60, 90, 180)),
                      (760, 140, (160, 50, 120)), (600, 80, (70, 60, 170))]:
        d.rounded_rectangle([x, 90, x + w, 300], 12, fill=col + (60,))
        d.rounded_rectangle([x, 90, x + w, 300], 12, outline=col + (160,), width=2)
    # faint grid lines
    for gx in range(0, W, 80):
        d.line([(gx, 0), (gx, H)], fill=(255, 255, 255, 8))
    # desk surface glow strip above taskbar
    d.rectangle([0, H - 78, W, H - 74], fill=(255, 105, 180, 70))
    # taskbar (pink like the video)
    d.rectangle([0, H - 64, W, H], fill=(232, 110, 158, 255))
    d.rectangle([0, H - 64, W, H - 60], fill=(255, 160, 200, 255))
    # taskbar icons
    for i in range(6):
        x = W // 2 - 190 + i * 62
        col = [(90, 60, 110), (110, 70, 130), (80, 60, 120), (120, 80, 140), (100, 70, 130), (90, 65, 115)][i]
        d.rounded_rectangle([x, H - 50, x + 40, H - 14], 9, fill=col + (255,))
    # tray clock
    d.text((W - 70, H - 42), '9:41', fill=(255, 235, 245, 255))
    # desktop icons left
    for i in range(4):
        y = 24 + i * 74
        d.rounded_rectangle([18, y, 54, y + 36], 8, fill=(255, 255, 255, 26))
        d.rectangle([22, y + 42, 66, y + 52], fill=(255, 255, 255, 40))
    return wall

# ---- load animation frame sets ----
walk = load_sheet('walk')
idle = load_sheet('idle')
sit = load_sheet('sit')
sleep = load_sheet('sleep')
stretch = load_sheet('stretch')
love = load_sheet('love')

cat_h = idle[0].height
ground_y = W and H - 66   # paws touch the taskbar top edge

def paste_cat(base, frame_img, x):
    f = frame_img.copy()
    base.paste(f, (x, ground_y - f.height), f)

def hearts_on(img, cx, cy):
    d = ImageDraw.Draw(img)
    for i, (dx, dy, s) in enumerate([(-30, -40, 14), (10, -60, 10), (36, -30, 12), (-6, -20, 8)]):
        hx, hy = cx + dx, cy + dy
        d.ellipse([hx - s, hy - s, hx, hy], fill=(255, 110, 150, 230))
        d.ellipse([hx, hy - s, hx + s, hy], fill=(255, 110, 150, 230))
        d.polygon([(hx - s, hy - s * 0.35), (hx + s, hy - s * 0.35), (hx, hy + s)], fill=(255, 110, 150, 230))

def bubble_on(img, text, cx, cy):
    d = ImageDraw.Draw(img)
    w = 12 + 7 * len(text)
    d.rounded_rectangle([cx - w // 2, cy - 20, cx + w // 2, cy + 8], 12,
                        fill=(255, 255, 255, 240), outline=(138, 75, 107, 255), width=2)
    d.polygon([(cx - 8, cy + 7), (cx + 8, cy + 7), (cx, cy + 18)], fill=(255, 255, 255, 240))
    d.text((cx - w // 2 + 8, cy - 12), text, fill=(138, 75, 107, 255))

wall = wallpaper()

# ---- static hero (TikTok composition): cat sitting bottom-center on taskbar ----
hero = wall.copy()
cx0 = W // 2 - sit[0].width // 2
paste_cat(hero, sit[1], cx0)
bubble_on(hero, 'mrrp~', W // 2, ground_y - cat_h - 46)
hero.save(os.path.join(OUT, '12-desktop-like-tiktok.png'))
print('saved 12-desktop-like-tiktok.png')

# ---- animated gif: walk in -> sit -> love(hearts) -> sleep -> stretch -> walk out ----
frames = []
def snap(img, dur=140):
    frames.append((img.convert('P', palette=Image.ADAPTIVE, colors=128), dur))

start_x = -160
end_x = W + 40
sit_x = W // 2 - sit[0].width // 2

# walk in from left to the center
steps = 14
for i in range(steps):
    x = int(start_x + (sit_x - start_x) * (i + 1) / steps)
    fr = wall.copy()
    paste_cat(fr, walk[i % 4], x)
    snap(fr, 120)

# sit + idle (tail flicks)
for i in range(8):
    fr = wall.copy()
    paste_cat(fr, sit[i % 4] if i % 2 else idle[i % 4], sit_x)
    if i == 0:
        bubble_on(fr, 'hello~', W // 2, ground_y - cat_h - 46)
    snap(fr, 160)

# love with hearts + bubble
for i in range(8):
    fr = wall.copy()
    paste_cat(fr, love[i % 4], sit_x)
    hearts_on(fr, sit_x + love[0].width // 2, ground_y - love[0].height // 2)
    if i == 0:
        bubble_on(fr, 'purr~ <3', W // 2, ground_y - cat_h - 46)
    snap(fr, 150)

# sleep (zzz)
for i in range(10):
    fr = wall.copy()
    paste_cat(fr, sleep[i % 4], sit_x)
    if i == 0:
        bubble_on(fr, 'zzz...', W // 2, ground_y - cat_h - 46)
    snap(fr, 200)

# stretch (wake up)
for i in range(4):
    fr = wall.copy()
    paste_cat(fr, stretch[i], sit_x)
    snap(fr, 150)

# walk out to the right
for i in range(12):
    x = int(sit_x + (end_x - sit_x) * (i + 1) / 12)
    fr = wall.copy()
    paste_cat(fr, walk[i % 4], x)
    snap(fr, 110)

gif_path = os.path.join(OUT, '13-cat-on-desktop.gif')
frames[0][0].save(gif_path, save_all=True, append_images=[f for f, _ in frames[1:]],
                  duration=[d for _, d in frames], loop=0, optimize=True, disposal=1)
print('saved 13-cat-on-desktop.gif', os.path.getsize(gif_path) // 1024, 'KB', len(frames), 'frames')
