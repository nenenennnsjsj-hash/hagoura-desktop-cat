#!/usr/bin/env python3
"""Build the self-contained RTL Arabic Hagoura gallery HTML (all images embedded)."""
import base64
import io
import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S = os.path.join(ROOT, 'screenshots')
OUT = os.path.join(ROOT, 'hagoura-gallery.html')

def jpg_uri(name, max_w=900, q=78):
    im = Image.open(os.path.join(S, name)).convert('RGBA')
    if im.width > max_w:
        im = im.resize((max_w, int(im.height * max_w / im.width)), Image.LANCZOS)
    bg = Image.new('RGB', im.size, (253, 243, 246))
    bg.paste(im, mask=im.split()[3])
    buf = io.BytesIO()
    bg.save(buf, 'JPEG', quality=q, optimize=True)
    return 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()

def gif_uri(name, max_w=440, colors=96):
    im = Image.open(os.path.join(S, name))
    frames, durs = [], []
    ratio = max_w / im.width
    size = (max_w, max(1, int(im.height * ratio)))
    try:
        while True:
            f = im.convert('RGBA').resize(size, Image.LANCZOS)
            frames.append(f.convert('P', palette=Image.ADAPTIVE, colors=colors))
            durs.append(im.info.get('duration', 110))
            im.seek(im.tell() + 1)
    except EOFError:
        pass
    buf = io.BytesIO()
    frames[0].save(buf, 'GIF', save_all=True, append_images=frames[1:],
                   duration=durs, loop=0, optimize=True)
    return 'data:image/gif;base64,' + base64.b64encode(buf.getvalue()).decode()

SECTIONS = [
    ('🐱 هجورة تعيش على سطح المكتب (صور متحركة)', [
        ('13-cat-on-desktop.gif', 'gif', 'GIF متحرك — هجورة تمشي وتنط على سطح المكتب زي الفيديو'),
        ('15-pixel-cat-on-desktop.gif', 'gif', 'النسخة البيكسل — متحركة كمان'),
    ]),
    ('🎬 لقطات حقيقية من التطبيق الشغّال', [
        ('01-idle.png', 'img', 'السكون — واقفة على المكتب'),
        ('02-walk.png', 'img', 'المشي'),
        ('03-run.png', 'img', 'الجري'),
        ('04-play.png', 'img', 'اللعب'),
        ('05-love.png', 'img', 'الحب والدلال'),
        ('06-petting.png', 'img', 'اللعب بالماوس (petting)'),
        ('07-sleep.png', 'img', 'النوم'),
        ('08-stretch.png', 'img', 'الاستطالة'),
    ]),
    ('🐾 شيتات المصدر الجديدة — النسخة المائية الأفضل (مصدر الحقيقة)', [
        ('sheets/sheet-a.png', 'img', 'الشيت الأول: Pet / Love / Surprise / Angry / Sad / Drag / Fall / Window'),
        ('sheets/sheet-b.png', 'img', 'الشيت الثاني: Groom / Eat / Drink / Knead / Scratch / Climb / Sneak / Pounce'),
        ('sheets/sheet-c.png', 'img', 'الشيت الثالث: Idle / Walk / Run / Sit / Sleep / Jump / Play / Stretch'),
        ('sheets/all-strips.png', 'img', '24 حركة بعد المعالجة: قص دقيق + خلفية شفافة + إطار محاذاة لكل صف'),
    ]),
    ('🧪 هجورة حرة على الديسك توب — بين النوافذ (معاينة حقيقية)', [
        ('17-preview-07-carry.png', 'img', 'بنشيلها بأيدينا ونحطها بين النوافذ! (تفاعلية)'),
        ('17-preview-06-on-windows.png', 'img', 'قعدت فوق شريط عنوان لوحة التحكم! 😺'),
        ('17-preview-02-petting.png', 'img', 'بلّغناها وهي قاعدة فوق نافذة المتصفح'),
        ('17-preview-04-play.png', 'img', 'بتجري على الديسك توب بين النوافذ'),
        ('17-preview-05-call.png', 'img', 'النداء — نطّت على نافذة الملاحظات'),
        ('17-preview-01-idle.png', 'img', 'سكون على شريط المهام'),
        ('17-preview-03-sleep.png', 'img', 'نوم + فقاعة كلام'),
    ]),
    ('✨ الأنيميشن المحسّن — مشي حيوي + نط بفيزياء', [
        ('anim/walk-4.png', 'img', 'مشي بتسارع ناعم + خطوات حقيقية + دوران جسم'),
        ('anim/jump-3.png', 'img', 'نط على نافذة — ظل ديناميكي + قلوب طايرة + فقاعة boing!'),
    ]),
    ('✅ اختبارات QA حقيقية — 48 فحصًا بماوس حقيقي (المعاينة 26/26 + التطبيق 22/22)', [
        ('qa-app/app-01-pet-window.png', 'img', 'التطبيق الحقيقي: هجورة تتفاعل — فقاعة coming!'),
        ('qa-app/app-02-panel-window.png', 'img', 'لوحة التحكم الحقيقية — كل الأوامر مُختبَرة بضغطات فعلية'),
        ('qa/qa-06-riding-window.png', 'img', 'المعاينة: بتركب النافذة وهي بتتسحب!'),
        ('qa/qa-04-dropped-on-notes.png', 'img', 'المعاينة: إفلاتها فوق نافذة الملاحظات'),
        ('qa/qa-02-stroke-petting.png', 'img', 'المعاينة: الفرك = خرخر'),
        ('qa/qa-01-click-love.png', 'img', 'المعاينة: الضغط = حب وقلوب'),
    ]),
    ('🎛️ لوحة التحكم وسطح المكتب', [
        ('09-panel.png', 'img', 'لوحة التحكم العربية (RTL) — اسم هجورة'),
        ('10-desktop-scene.png', 'img', 'مشهد سطح المكتب الكامل'),
        ('12-desktop-like-tiktok.png', 'img', 'بالستايل الفيروزي زي تيك توك'),
    ]),
    ('🕹️ النسخة البيكسل', [
        ('16-pixel-sprites.png', 'img', 'شيت السبرايتات البيكسل'),
        ('14-pixel-cat-on-desktop.png', 'img', 'هجورة البيكسل على المكتب'),
    ]),
]

cards = []
for title, items in SECTIONS:
    cards.append(f'<h2 class="sec">{title}</h2><div class="grid">')
    for fname, kind, cap in items:
        uri = gif_uri(fname) if kind == 'gif' else jpg_uri(fname)
        cards.append(
            f'<figure class="card"><img loading="lazy" src="{uri}" alt="{cap}">'
            f'<figcaption>{cap}</figcaption></figure>')
    cards.append('</div>')

html = f'''<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>🎨 معرض هجورة — كل الصور</title>
<style>
  body {{ margin:0; font-family:'Segoe UI', Tahoma, sans-serif;
         background:linear-gradient(160deg,#fff7f4 0%,#ffeef5 100%); color:#4a2b29; }}
  header {{ text-align:center; padding:34px 16px 10px; }}
  header h1 {{ margin:0 0 8px; font-size:30px; color:#b3456b; }}
  header p {{ margin:0; color:#8a5a66; font-size:15px; }}
  .sec {{ max-width:1080px; margin:30px auto 12px; padding:0 18px;
          font-size:20px; color:#b3456b; border-right:5px solid #f3a9c4;
          padding-right:12px; }}
  .grid {{ max-width:1080px; margin:0 auto; padding:0 14px;
           display:grid; grid-template-columns:repeat(auto-fill,minmax(320px,1fr)); gap:16px; }}
  .card {{ margin:0; background:#fff; border-radius:16px; overflow:hidden;
           box-shadow:0 4px 14px rgba(179,69,107,.12); }}
  .card img {{ width:100%; display:block; }}
  figcaption {{ padding:10px 14px; font-size:14px; color:#7a4a55; text-align:center; }}
  footer {{ text-align:center; padding:26px 16px 40px; color:#8a5a66; font-size:13px; }}
  footer a {{ color:#b3456b; }}
</style>
</head>
<body>
<header>
  <h1>🎨 معرض صور هجورة</h1>
  <p>كل الصور متضمّنة جوّاه الصفحة دي — حتى المتحركات شغّالة هنا. من غير أي روابط!<br/>
  🎮 <b>عايز تجرّب بنفسك؟</b> افتح <a href="/play">المعاينة التفاعلية</a> — اسحب القطة وحطها فوق أي نافذة!</p>
</header>
{''.join(cards)}
<footer>
  تحميل الصور والمثبتات: <a href="https://filebin.net/hagoura-shots">filebin.net/hagoura-shots</a>
  (اضغط <b>Proceed to download</b> مرة واحدة بس) ·
  مثبتات v1.1.0: <a href="https://filebin.net/desktopcat110">filebin.net/desktopcat110</a>
</footer>
</body>
</html>'''

with open(OUT, 'w', encoding='utf-8') as f:
    f.write(html)
print('written', OUT, os.path.getsize(OUT), 'bytes')
