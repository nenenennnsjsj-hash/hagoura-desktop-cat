#!/usr/bin/env python3
"""Builds the Arabic v1.2.0 glitch-fix report with embedded visuals."""
import base64, json, sys

LINKS = json.load(open('/tmp/report-links.json'))
IMGS = json.load(open('/tmp/report-imgs.json'))

html = f"""<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>تقرير إصلاح الجليتشات — هجورة v1.2.0</title>
<style>
  body {{ font-family: 'Segoe UI', Tahoma, sans-serif; background: #1c1c22; color: #eae6df;
         margin: 0; padding: 24px; line-height: 1.85; }}
  .wrap {{ max-width: 1020px; margin: 0 auto; }}
  h1 {{ color: #f2b8a0; font-size: 28px; border-bottom: 3px solid #a24b3d; padding-bottom: 12px; }}
  h2 {{ color: #e8c39e; font-size: 21px; margin-top: 38px; border-right: 5px solid #a24b3d;
        padding-right: 12px; }}
  .card {{ background: #26262e; border-radius: 14px; padding: 18px 22px; margin: 16px 0;
           border: 1px solid #3a3a44; }}
  .good {{ color: #9fe0a5; font-weight: bold; }}
  .bad {{ color: #ff9d9d; font-weight: bold; }}
  .warn {{ color: #ffd28a; }}
  img {{ max-width: 100%; border-radius: 10px; margin: 10px 0; border: 1px solid #444; }}
  .grid2 {{ display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }}
  table {{ width: 100%; border-collapse: collapse; margin: 12px 0; }}
  td, th {{ border: 1px solid #3d3d48; padding: 9px 12px; text-align: right; }}
  th {{ background: #2f2f38; color: #f2b8a0; }}
  .btn {{ display: inline-block; background: #a24b3d; color: #fff; text-decoration: none;
          padding: 11px 22px; border-radius: 10px; margin: 7px 5px; font-weight: bold; }}
  .btn.alt {{ background: #3d6b57; }}
  .btn.blue {{ background: #35577d; }}
  .caption {{ color: #b8b2a8; font-size: 13.5px; margin: 4px 2px 18px; }}
  code {{ background: #2d2d36; padding: 2px 7px; border-radius: 6px; direction: ltr;
          display: inline-block; font-size: 13.5px; }}
  .pill {{ display:inline-block; background:#2f4a36; color:#b8f0c0; border-radius:999px;
           padding:3px 13px; margin:3px; font-size:13.5px; }}
</style>
</head>
<body dir="rtl"><div class="wrap">

<h1>تقرير إصلاح الجليتشات — النسخة v1.2.0 🐱</h1>
<p>تم تنفيذ جولة الإصلاح الشامل التي طلبتها: <b>«اصلح فيه جليتشات كتير جدا في الصور وكده وكل شئ حرفيا»</b>
— تشخيص عميق على الدقة الكاملة لكل إطار، إصلاح السبب الجذري لا الأعراض، ثم إعادة بناء كل
الـ 24 حركة وفحصها إطاراً بإطار في لوب <b>راجع → أصلح → ارفع</b> حتى النظافة الكاملة.</p>

<h2>١) التشخيص العميق — السبب الجذري</h2>
<div class="card">
<p>فحصتُ الخلايا الخام من أوراق المصدر على الدقة الكاملة فاكتشفتُ أن المشكلة ليست في الألوان
ولا في القص — بل في <b>ماسح الشفافية (flood)</b>:</p>
<table>
<tr><th>الاكتشاف</th><th>التفصيل</th></tr>
<tr><td class="bad">تقطّع السترة (Swiss-cheese)</td>
<td>ملمس الورق المائي يفتح قنوات بعرض 1-3 بكسل تربط جوف السترة بالخلفية → الماسح يحفر
السترة كاملة (70% ثقوب!) فيظهر اللون الرمادي للوح خلفها. الخريطة الخام كانت سليمة:
السترة نبيذية صحيحة.</td></tr>
<tr><td class="bad">خطوط الأرضية</td>
<td>خط الظل المائي ملتصق بالجسم في نفس المكوّن، وتمتد أطرافه خارج الجسم — قواعد القطع القديمة
كانت تفشل لأن الجسم نفسه يقع في النطاق المقصوص.</td></tr>
<tr><td class="bad">حروف الملصقات</td>
<td>نصوص المصدر ("SIT"/"LOVE") قاتمة سميكة — تفلت من شرط الرفعة (thin) وتلتصق أحياناً
بالذيل فتبدو جزءاً من الشخصية.</td></tr>
</table>
</div>

<h2>٢) ما أُصلح (القواعد الجديدة)</h2>
<div class="card">
<table>
<tr><th>القاعدة</th><th>العمل</th></tr>
<tr><td><code>clean_pockets v2</code></td>
<td>إغلاق مورفولوجي 5×5 يحمّل القنوات الدقيقة ثم ملء الجوف، مع إعادة فتح الجيوب الورقية
الحقيقية فقط (المساحة والسطوع يفرّقان بين جوف السترة وجوف الورق).</td></tr>
<tr><td><code>G3b per-column</code></td>
<td>قص خط الأرضية عمودياً عموداً: يُحذف ما ليس فوقه جسم/ذيل/قدم خلال 6 بكسل — الخط
الرائع تحت الأقدام (ظل التماس) يبقى، والامتدادات الطائرة تُحذف.</td></tr>
<tr><td><code>G2b + G3c</code></td>
<td>قتل حروف الملصقات (داكنة + سميكة + نصف يسار + منفصلة) مع بقاء القلوب والنجوم والسحابة
والخطوط الرفيعة للحركة (يميّزها اللون والسمك).</td></tr>
<tr><td><code>CLEAN_ANIMS + G5a</code></td>
<td>في حركات بلا علامات فنية (idle/walk/run/sit...) يُقتل كل مكوّن صغير منفصل؛ وفي البقية
تُقتل النقاط المجهرية فقط (العلامات الحقيقية ≥ 200 بكسل).</td></tr>
</table>
</div>

<h2>٣) النتيجة النهائية — ما قبل / بعد</h2>
<p class="caption">الصورة الأولى: حالة الجليتشات الأصلية (التي طلبت إصلاحها). الصور التالية:
الحالة النهائية بعد الإصلاح — كل الـ 24 حركة.</p>
<img src="{IMGS['before']}" alt="قبل">
<div class="caption">▲ ما قبل — تقطّع وفساد ألوان وخطوط وملصقات في كل مكان</div>
<img src="{IMGS['after1']}" alt="بعد 1">
<div class="caption">▲ بعد — idle / walk / run / sit: نظافة تامة، الأقدام سليمة، لا ملصقات</div>
<img src="{IMGS['after23']}" alt="بعد 2">
<div class="caption">▲ بعد — sleep / jump / fall / drag + petting / love / surprise / angry:
كل العلامات الفنية محفوظة (zzz، النجوم، القلوب، علامة التعجب، شرارات الغضب) والشوائب ذهبت</div>
<img src="{IMGS['after56']}" alt="بعد 3">
<div class="caption">▲ بعد — eat / drink / knead / scratch + climb / sneak / pounce / window</div>
<img src="{IMGS['final']}" alt="التحقق النهائي">
<div class="caption">▲ التحقق النهائي المركّز على أصعب الإطارات — القلوب والنجوم والدموع محفوظة</div>

<h2>٣ب) حلقة الفحص الفريم-بفريم (كما طلبت)</h2>
<div class="card">
<p>بعد الجولة الأولى شغّلتُ لوب «شوف كل شيء → صحح → أعد البناء → شوف مجدداً» على
<b>كل الـ 96 إطاراً بالدقة الكاملة</b> + فحص برمجي مقارناً بالخلايا الخام من أوراق
المصدر. ما اكتشفته وأصلحته في اللوب:</p>
<table>
<tr><th>الاكتشاف</th><th>الحل</th></tr>
<tr><td class="bad">مطر الحزن كان مفقوداً!</td>
<td>قاعدة النقاط الصغيرة كانت تقتل قطرات المطر — أضفتُ استثناء العلامات الساطعة
في حركات المشاعر → المطر عاد مطابقاً للأصل.</td></tr>
<tr><td class="bad">وسادة العجن ممزقة</td>
<td>قنوات أوسع من التي في السترة — رفعتُ الإغلاق المورفولوجي إلى 13×13
مع منطق دقيق: الكريمي يبقى شفافاً (جيوب ورقية) والنبيذي يُملأ (أجسام).</td></tr>
<tr><td class="bad">تعرجات بيضاء حول الأذنين والذيل</td>
<td>الجيوب الصغيرة بين خصلات الفرو كانت تُملأ كتعرجات كريمية — الآن تبقى شفافة
مهما صغر حجمها.</td></tr>
<tr><td class="bad">خطوط أرض ملتصقة (pounce/sneak)</td>
<td>خارج نطاق القص السابق — وسّعتُ النطاق إلى 82% من ارتفاع الإطار.</td></tr>
<tr><td>بقايا ملصقات وشرائح سفلية</td>
<td>تنظيف نهائي بعد التحجيم (حيث تنكسر الجسور الرفيعة) — الفحص البرمجي الآن: <b>0 مخالفات مرئية</b>.</td></tr>
</table>
<p>وبعد كل جولة أعدتُ تشغيل كل الفحوصات على الحزمة الجديدة — لا نتيجة قديمة.</p>
</div>

<h2>٤) نتائج الفحوصات — كلها خضراء</h2>
<div class="card">
<span class="pill">preview-qa: 28/28 ✓</span>
<span class="pill">app QA: 22/22 ✓</span>
<span class="pill">unit tests: 73/73 ✓</span>
<span class="pill">anim-audit: AUDIT_OK ✓</span>
<span class="pill">motion-qa: MOTION_DONE ✓</span>
<p>كل الفحوصات أُعيد تشغيلها على الحزمة الجديدة بعد إصلاح الصور — لا شيء قديم أو متقادم.</p>
</div>

<h2>٥) المُثبّتات وروابط التحميل</h2>
<div class="card">
<p><b>windows.exe — المُثبّت الرسمي:</b></p>
<a class="btn" href="{LINKS['exe']}">⬇ تحميل المُثبّت (exe)</a>
<a class="btn alt" href="{LINKS['winzip']}">⬇ حزمة Windows المحمولة (zip)</a>
<p style="margin-top:14px"><b>لينكس:</b></p>
<a class="btn blue" href="{LINKS['appimage']}">⬇ AppImage</a>
<p style="margin-top:14px"><b>المشاهدة في المتصفح مباشرة:</b></p>
<a class="btn alt" href="{LINKS['preview']}">▶ فتح المعاينة التفاعلية (filebin)</a>
<p class="caption">ملاحظة: ملفات exe تُرفع مغلّفة داخل zip (قيود الخوادم) — فُك الغلاف ثم شغّل
المُثبّت. الرابط المباشر لـ AppImage على gofile.</p>
</div>

<h2>٦) الملفات المهمة في المشروع</h2>
<div class="card">
<table>
<tr><th>الملف</th><th>الوصف</th></tr>
<tr><td><code>desktop-cat-preview.html</code></td><td>المعاينة التفاعلية الكاملة (اسحب هجورة!)</td></tr>
<tr><td><code>hagoura-gallery.html</code></td><td>المعرض الشامل لكل الحركات واللقطات</td></tr>
<tr><td><code>assets/cat/spritesheets/</code></td><td>24 شريط حركة مُعاد بناؤها ونظيف</td></tr>
<tr><td><code>scripts/build-frames-v2.py</code></td><td>الماسح بكل القواعد الموثّقة أعلاه</td></tr>
<tr><td><code>release/</code></td><td>مُثبّتات v1.2.0 (exe + zip + AppImage)</td></tr>
</table>
</div>

<div class="card" style="text-align:center">
<p style="font-size:22px; margin: 6px 0">النتيجة: <span class="good">لا جليتشات في الصور</span> ✅</p>
<p>هجورة جاهزة بالكامل — 24 حركة نظيفة، مُثبّتات محدّثة، وكل الفحوصات خضراء.</p>
</div>

</div></body></html>"""

open('/home/user/desktop-cat/report-v120.html', 'w').write(html)
print('report written', len(html), 'bytes')
