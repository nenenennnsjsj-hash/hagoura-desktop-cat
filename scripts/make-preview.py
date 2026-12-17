#!/usr/bin/env python3
"""Generate the self-contained interactive preview of Desktop Cat (هجورة).

The cat roams FREELY on a simulated desktop: she walks on the taskbar, jumps
onto window title bars and strolls between windows - never trapped in an app.
Fully mouse-interactive: carry her and drop her anywhere, stroke her to purr,
double-click to jump, drag windows (she rides them), buttons, sounds.
Sprites are embedded as WebP data URIs so the page works fully offline.
"""
import base64, io, json, os
from PIL import Image

ROOT = '/home/user/desktop-cat'
SPRITES = os.path.join(ROOT, 'assets/cat/spritesheets')
OUT = os.path.join(ROOT, 'desktop-cat-preview.html')
SCALE = 0.70
Q = 74

manifest = json.load(open(os.path.join(ROOT, 'assets/cat/manifest.json')))
sheets = {}
for name, meta in sorted(manifest['animations'].items()):
    img = Image.open(os.path.join(SPRITES, os.path.basename(meta['file']))).convert('RGBA')
    nw = int(img.width * SCALE)
    nh = int(img.height * SCALE)
    img = img.resize((nw, nh), Image.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, 'WEBP', quality=Q, method=6)
    b64 = base64.b64encode(buf.getvalue()).decode()
    sheets[name] = {
        'src': 'data:image/webp;base64,' + b64,
        'fw': int(meta['frameWidth'] * SCALE),
        'fh': int(meta['frameHeight'] * SCALE),
        'bl': int(meta.get('baseline', meta['frameHeight'] * 0.94) * SCALE),
        'frames': meta['frames'],
        'fps': meta.get('fps', 6),
        'loop': meta.get('loop', True),
    }
    print(name, len(b64) // 1024, 'KB b64')

total = sum(len(v['src']) for v in sheets.values())
print('total embedded:', total // 1024, 'KB')

# static fallback cat (idle frame 0) so she is visible even without JS
imeta = manifest['animations']['idle']
sheet = Image.open(os.path.join(SPRITES, os.path.basename(imeta['file']))).convert('RGBA')
fw, fh = imeta['frameWidth'], imeta['frameHeight']
frame0 = sheet.crop((0, 0, fw, fh))
h = 300
frame0 = frame0.resize((int(fw * h / fh), h), Image.LANCZOS)
buf = io.BytesIO()
frame0.save(buf, 'WEBP', quality=82, method=6)
FALLBACK = 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()
print('fallback cat:', len(FALLBACK) // 1024, 'KB b64')

HTML = """<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>هجورة — معاينة تفاعلية على سطح المكتب</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { height: 100%; overflow: hidden; }
  body { font-family: "Segoe UI", Tahoma, system-ui, sans-serif; }

  /* ============ desktop ============ */
  #desktop { position: fixed; inset: 0; overflow: hidden;
    background: linear-gradient(165deg, #cfc2ec 0%, #f6d5df 52%, #fdecd2 100%); }
  #sun { position: absolute; width: 420px; height: 420px; border-radius: 50%;
    left: 8%; top: 6%; background: radial-gradient(circle, rgba(255,246,224,.95), rgba(255,246,224,0) 70%); }
  .cloud { position: absolute; background: rgba(255,255,255,.5); border-radius: 999px; filter: blur(2px); }
  .desk-icons { position: absolute; top: 18px; right: 18px; display: flex; flex-direction: column; gap: 16px; }
  .desk-ic { width: 84px; text-align: center; color: #6d4560; font-size: 12px; font-weight: 600;
    text-shadow: 0 1px 3px rgba(255,255,255,.7); }
  .desk-ic div { font-size: 34px; margin-bottom: 3px; filter: drop-shadow(0 3px 5px rgba(120,60,90,.25)); }

  /* ============ taskbar ============ */
  #taskbar { position: absolute; left: 0; right: 0; bottom: 0; height: 56px; z-index: 45;
    background: rgba(42,28,48,.88); backdrop-filter: blur(10px);
    display: flex; align-items: center; justify-content: center; gap: 12px; }
  .ticon { width: 38px; height: 38px; border-radius: 10px; display: flex; align-items: center;
    justify-content: center; font-size: 19px; background: rgba(255,255,255,.12); }
  .ticon.on { background: rgba(255,255,255,.22); box-shadow: 0 3px 10px rgba(0,0,0,.25); }
  #clock { position: absolute; left: 20px; color: #ffeaf0; font-size: 13px; text-align: center; line-height: 1.35; }
  #startbtn { position: absolute; right: 18px; color: #ffeaf0; font-size: 15px; font-weight: 700;
    display: flex; align-items: center; gap: 7px; }

  /* ============ windows ============ */
  .win { position: absolute; background: #fff; border-radius: 12px; overflow: hidden;
    box-shadow: 0 14px 40px rgba(110,55,85,.22), 0 2px 8px rgba(110,55,85,.10);
    border: 1px solid rgba(255,255,255,.65); z-index: 10; }
  .titlebar { height: 38px; display: flex; align-items: center; gap: 8px; padding: 0 12px;
    background: linear-gradient(180deg, #fff, #fdeef3); cursor: grab; user-select: none;
    border-bottom: 1px solid #f3dbe4; }
  .titlebar:active { cursor: grabbing; }
  .titlebar b { font-size: 12.5px; color: #6d4560; flex: 1; white-space: nowrap; overflow: hidden; }
  .wdot { width: 11px; height: 11px; border-radius: 50%; }
  .wbody { padding: 14px; font-size: 12.5px; color: #7a5566; }

  /* panel window */
  #win-panel .wbody { display: flex; padding: 0; height: 590px; }
  #side { width: 132px; background: #fdf6f2; padding: 14px 10px; display: flex; flex-direction: column; gap: 5px; }
  .nav { text-align: right; padding: 8px 11px; border-radius: 10px; font-size: 12px;
    color: #6d5261; cursor: pointer; font-weight: 700; }
  .nav.active, .nav:hover { background: #8a4b6b; color: #fff; }
  #main { flex: 1; padding: 16px; overflow: auto; }
  h1 { font-size: 17px; color: #4a3040; }
  .sub { color: #9b7488; font-size: 11px; margin: 2px 0 8px; }
  .stats { display: flex; gap: 8px; margin-bottom: 10px; }
  .stat { flex: 1; background: #fff; border-radius: 12px; padding: 7px; text-align: center;
    box-shadow: 0 3px 12px rgba(120,60,90,.08); border: 1px solid #f6e6ec; }
  .stat .ic { width: 28px; height: 28px; margin: 0 auto 4px; border-radius: 9px;
    display: flex; align-items: center; justify-content: center; font-size: 14px; }
  .stat .lbl { font-size: 8.5px; letter-spacing: .8px; color: #9b7488; font-weight: 800; }
  .stat .val { font-size: 17px; font-weight: 800; color: #4a3040; margin: 1px 0 4px; }
  .bar { height: 4px; border-radius: 99px; background: #f0dfe8; overflow: hidden; }
  .bar i { display: block; height: 100%; border-radius: 99px; background: #8a4b6b; }
  .card { background: #fff; border-radius: 13px; padding: 10px; margin-bottom: 8px;
    box-shadow: 0 3px 12px rgba(120,60,90,.07); border: 1px solid #f6e6ec; }
  .card h2 { font-size: 13px; color: #4a3040; margin-bottom: 2px; }
  .card p { font-size: 10.5px; color: #9b7488; margin-bottom: 8px; }
  .btn { border: 0; border-radius: 10px; padding: 7px 10px; font-size: 11.5px; font-weight: 700;
    cursor: pointer; background: #8a4b6b; color: #fff; transition: transform .08s; }
  .btn:hover { transform: translateY(-1px); background: #6d3a53; }
  .btn.ghost { background: #fff; color: #8a4b6b; border: 1.5px solid #e8cfdc; }
  button[data-act] { min-width: 88px; text-align: center; }
  .row { display: flex; flex-wrap: wrap; gap: 6px; }
  .poses .btn { padding: 5px 9px; border-radius: 999px; font-size: 10px; }
  .poses .btn.on { background: #6d3a53; }

  /* chat window */
  .chatline { margin-bottom: 8px; }
  .bub { display: inline-block; padding: 7px 11px; border-radius: 13px; max-width: 86%; font-size: 11.5px; }
  .bub.me { background: #8a4b6b; color: #fff; }
  .bub.you { background: #f4e3ea; color: #6d4560; }

  /* notes window */
  .note-line { border-bottom: 1.5px dashed #eccfdf; padding: 7px 2px; font-size: 12px; }

  /* browser window */
  .urlbar { background: #f4e6ec; border-radius: 999px; padding: 7px 14px; color: #9b7488; font-size: 11px; margin-bottom: 10px; }
  .result { margin-bottom: 9px; }
  .result a { color: #7b57c9; font-size: 12px; font-weight: 700; text-decoration: none; }
  .result p { font-size: 10.5px; color: #9b7488; margin-top: 2px; }

  /* ============ cat layer ============ */
  #catcanvas { position: absolute; inset: 0; z-index: 60; pointer-events: none; }
  #fallbackCat { position: absolute; bottom: 44px; left: 42%; height: 150px; z-index: 55;
    pointer-events: none; filter: drop-shadow(0 6px 10px rgba(110,55,85,.25)); }
  .js #fallbackCat { display: none; }
  #bubble { position: absolute; z-index: 70; background: #fff; border: 3px solid #8a4b6b; color: #8a4b6b;
    padding: 7px 15px; border-radius: 15px; font-weight: 700; font-size: 14px;
    white-space: nowrap; pointer-events: none; transition: opacity .25s;
    box-shadow: 0 4px 14px rgba(138,75,107,.25); transform: translateX(-50%); }
  @keyframes bubblePop {
    0% { transform: translateX(-50%) scale(.45) translateY(8px); opacity: 0; }
    55% { transform: translateX(-50%) scale(1.1) translateY(-3px); opacity: 1; }
    100% { transform: translateX(-50%) scale(1) translateY(0); opacity: 1; } }
  #bubble.pop { animation: bubblePop .3s cubic-bezier(.22,1.3,.42,1); }
  #bubble.hidden { opacity: 0; }
  .heart { position: absolute; z-index: 70; font-size: 22px; pointer-events: none;
    animation: floatUp 1.8s ease-out forwards; }
  @keyframes floatUp { from { opacity: 1; transform: translateY(0) scale(.8); }
    to { opacity: 0; transform: translateY(-90px) scale(1.25) rotate(12deg); } }

  #hint { position: absolute; top: 14px; left: 18px; z-index: 80;
    background: rgba(255,255,255,.78); padding: 8px 18px; border-radius: 999px;
    color: #8a4b6b; font-size: 12.5px; font-weight: 700; backdrop-filter: blur(6px);
    box-shadow: 0 4px 14px rgba(120,60,90,.14); white-space: nowrap; }
  body.carrying, body.carrying * { cursor: grabbing !important; }
</style>
</head>
<body>
<script>document.documentElement.classList.add('js');</script>
<div id="desktop">
  <div id="sun"></div>
  <div class="cloud" style="width:180px;height:52px;left:22%;top:12%"></div>
  <div class="cloud" style="width:130px;height:42px;left:52%;top:8%"></div>
  <div class="cloud" style="width:160px;height:46px;left:70%;top:22%"></div>

  <div class="desk-icons">
    <div class="desk-ic"><div>📁</div>مشاريعي</div>
    <div class="desk-ic"><div>🗑️</div>سلة المحذوفات</div>
    <div class="desk-ic"><div>🎵</div>الموسيقى</div>
  </div>

  <div id="hint">✨ اسحب القطة وحطها فوق أي نافذة! وارسم عليها تخرخر · دبل كلك = نطّة</div>

  <!-- ===== windows ===== -->
  <div class="win" id="win-browser" style="left:4.5%; top:28%; width:400px; z-index:12;">
    <div class="titlebar">
      <span class="wdot" style="background:#ec8294"></span><span class="wdot" style="background:#f0c896"></span><span class="wdot" style="background:#b4aadc"></span>
      <b>🌐 المتصفح — بحث عن هجورة</b>
    </div>
    <div class="wbody">
      <div class="urlbar">🔍 hagoura.cat — لماذا القطط تحب الجلوس على الشاشة؟</div>
      <div class="result"><a>قطة صغيرة تمشي على سطح المكتب 🐱</a><p>القطة البني الصغيرة تمشي على شريط المهام وتقفز بين النوافذ...</p></div>
      <div class="result"><a>10 أسباب لامتلاك قطة سطح مكتب</a><p>المرافقة، اللعب، والخرخرة أثناء العمل...</p></div>
    </div>
  </div>

  <div class="win" id="win-chat" style="left:6%; top:56%; width:320px; z-index:11;">
    <div class="titlebar">
      <span class="wdot" style="background:#ec8294"></span><span class="wdot" style="background:#f0c896"></span><span class="wdot" style="background:#b4aadc"></span>
      <b>💬 محادثة مع الأصدقاء</b>
    </div>
    <div class="wbody">
      <div class="chatline"><span class="bub you">شوف القطة بتعمل إيه! 😹</span></div>
      <div class="chatline" style="text-align:left"><span class="bub me">ماشية على الشريط! 🐾</span></div>
      <div class="chatline"><span class="bub you">قعدت فوق النافذة 😍</span></div>
    </div>
  </div>

  <div class="win" id="win-notes" style="left:41%; top:28%; width:300px; z-index:13;">
    <div class="titlebar">
      <span class="wdot" style="background:#ec8294"></span><span class="wdot" style="background:#f0c896"></span><span class="wdot" style="background:#b4aadc"></span>
      <b>📝 ملاحظاتي</b>
    </div>
    <div class="wbody">
      <div class="note-line">☑ إطعام هجورة</div>
      <div class="note-line">☑ لعب مع هجورة</div>
      <div class="note-line">☐ شراء مزيد من البسكويت 🍪</div>
      <div class="note-line">☐ تحسين سطح المكتب</div>
    </div>
  </div>

  <div class="win" id="win-panel" style="right:3.2%; top:14%; width:430px; z-index:14;">
    <div class="titlebar">
      <span class="wdot" style="background:#ec8294"></span><span class="wdot" style="background:#f0c896"></span><span class="wdot" style="background:#b4aadc"></span>
      <b>🐱 لوحة تحكم هجورة</b>
    </div>
    <div class="wbody">
      <div id="side">
        <div class="nav active">🐱 قطتي</div>
        <div class="nav">✨ الشخصية</div>
        <div class="nav">⚙ الإعدادات</div>
        <div class="nav">♡ حول</div>
      </div>
      <div id="main">
        <h1>أهلاً! أنا هجورة ❤</h1>
        <div class="sub">رفيقتك على سطح المكتب — حرة بين النوافذ</div>
        <div class="stats">
          <div class="stat"><div class="ic" style="background:#fde8d8">🐱</div><div class="lbl">السعادة</div><div class="val">75</div><div class="bar"><i style="width:75%"></i></div></div>
          <div class="stat"><div class="ic" style="background:#dce8fb">⚡</div><div class="lbl">الطاقة</div><div class="val">80</div><div class="bar"><i style="width:80%"></i></div></div>
          <div class="stat"><div class="ic" style="background:#fbdce8">💗</div><div class="lbl">المودة</div><div class="val">60</div><div class="bar"><i style="width:60%"></i></div></div>
        </div>
        <div class="card">
          <h2>أوضاع حية</h2><p>اضغط لتشوف هجورة تعمل الحركة</p>
          <div class="row poses" id="poses"></div>
        </div>
        <div class="card">
          <h2>أوامر سريعة</h2><p>كلّم هجورة — وتحكّم في ظهورها</p>
          <div class="row">
            <button class="btn" data-act="call">📢 نادِ هجورة</button>
            <button class="btn" data-act="treat">🍪 أعطِها بسكويتة</button>
            <button class="btn" data-act="play">🎮 العبوا معًا</button>
            <button class="btn" data-act="pet">🖐 الحِسْها</button>
            <button class="btn ghost" data-act="sleep">🌙 نَمْ</button>
            <button class="btn ghost" data-act="wake">☀️ استيقظي</button>
            <button class="btn ghost" data-act="pause">⏸ إيقاف مؤقت</button>
            <button class="btn ghost" data-act="hide">🙈 إخفاء</button>
            <button class="btn ghost" data-act="scale">🔍 الحجم: <span id="scaleVal">100%</span></button>
            <button class="btn ghost" data-act="sound">🔊 الصوت: مفعّل</button>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- ===== cat layer ===== -->
  <canvas id="catcanvas"></canvas>
  <img id="fallbackCat" src="__FALLBACK__" alt="هجورة واقفة على سطح المكتب"/>
  <div id="bubble" class="hidden"></div>

  <!-- ===== taskbar ===== -->
  <div id="taskbar">
    <div class="ticon on">🌐</div>
    <div class="ticon">💬</div>
    <div class="ticon">📝</div>
    <div class="ticon">🐱</div>
    <div class="ticon">🎵</div>
    <div id="startbtn">🪟 ابدأ</div>
    <div id="clock">9:41 ص<br/>2026/12/13</div>
  </div>
</div>

<script>
const SHEETS = __SHEETS__;
const ORDER = __ORDER__;
const canvas = document.getElementById('catcanvas');
const ctx = canvas.getContext('2d');
const bubbleEl = document.getElementById('bubble');
const desktop = document.getElementById('desktop');
const LINES = ['مياو~', 'خرخر~ ❤', 'يلّا نلعب!', 'نياا~', 'zzz...', 'العب معايا!', '❤', 'أهلاً~', 'ده حلو أوي~', 'بالت بالت~', 'بشوفك! 👀', 'بحبك! ❤'];

const imgCache = {};
for (const k of ORDER) { const im = new Image(); im.src = SHEETS[k].src; imgCache[k] = im; }

const TASKBAR_H = 56;
const BASE_DH = 148;
const UNIT = 225.4; // 322 unit px x 0.70 embed scale - keeps the cat the same size in every anim

// hand-crafted frame timelines [frame, seconds] - human rhythm (ref-project technique)
const TL = {
  idle: [[0,1.3],[1,0.22],[0,1.6],[3,0.55],[0,1.1],[2,0.5],[0,0.9]],
  walk: [[0,0.16],[1,0.16],[2,0.16],[3,0.16]],
  run: [[0,0.09],[1,0.09],[2,0.09],[3,0.09]],
  sneak: [[0,0.22],[1,0.22],[2,0.22],[3,0.22]],
  sit: [[0,0.28],[1,0.34],[3,1.8],[2,0.3],[3,2.4],[2,0.35]],
  sleep: [[0,0.6],[1,0.6],[2,0.6],[3,2.8]],
  stretch: [[0,0.35],[1,1.1],[2,1.2],[3,0.5],[0,0.35]],
  play: [[0,0.22],[1,0.22],[0,0.22],[1,0.22],[2,0.35],[3,0.4],[3,0.4],[2,0.3],[0,0.25]],
  groom: [[0,0.5],[1,0.4],[0,0.3],[1,0.4],[2,0.4],[1,0.35],[2,0.4],[3,0.9]],
  eat: [[0,0.6],[1,0.35],[0,0.35],[1,0.35],[0,0.35],[1,0.35],[2,0.9],[3,0.9]],
  drink: [[0,0.6],[1,0.35],[2,0.35],[1,0.35],[2,0.35],[1,0.35],[2,0.35],[3,1.1]],
  knead: [[0,0.38],[1,0.38],[2,0.38],[3,0.38],[0,0.38],[1,0.38],[2,0.38],[3,0.38],[0,0.38],[1,0.38],[2,0.38],[3,0.8]],
  scratch: [[0,0.3],[1,0.3],[2,0.3],[3,0.3],[0,0.3],[1,0.3],[2,0.3],[3,0.3],[0,0.3],[1,0.3],[2,0.3],[3,0.5]],
  climb: [[0,0.55],[1,0.55],[2,0.55],[3,2.0]],
  window: [[0,0.8],[1,0.8],[2,0.8],[3,0.8],[0,0.8],[1,0.8],[2,0.8],[3,0.8],[0,0.8],[1,0.8],[2,0.8],[3,0.9]],
  petting: [[0,0.3],[1,0.3],[0,0.3],[1,0.3],[2,0.35],[3,0.35],[2,0.35],[3,0.35]],
  love: [[0,0.35],[1,0.35],[2,0.35],[3,0.35],[2,0.35],[1,0.35],[2,0.35],[3,0.5]],
  surprise: [[0,0.5],[1,0.16],[2,0.22],[3,0.5]],
  angry: [[0,0.4],[1,0.3],[2,0.4],[1,0.3],[2,0.4],[3,0.7]],
  sad: [[0,0.5],[1,0.5],[2,0.5],[3,0.5],[2,0.5],[1,0.5],[2,0.5],[3,0.7]],
  drag: [[0,0.3],[1,0.17],[2,0.17],[3,0.17],[2,0.17],[1,0.17]],
  jump: [[0,0.22],[1,99],[2,99],[3,0.32]],
  fall: [[0,0.125],[1,0.125],[2,0.85],[3,1.3]],
  pounce: [[0,0.7],[1,0.2],[3,0.22],[2,0.5]],
};
// soft drawings get a short frame-dissolve; snappy ones cut instantly
const SOFT = new Set(['idle','sit','sleep','window','sad','love','petting','stretch','eat','drink','groom','knead','climb']);
let dpr = Math.min(window.devicePixelRatio || 1, 2);

function resizeCanvas() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = innerWidth * dpr;
  canvas.height = innerHeight * dpr;
  canvas.style.width = innerWidth + 'px';
  canvas.style.height = innerHeight + 'px';
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// ================= tiny offline sounds (safe everywhere) =================
let ac = null, soundOn = true;
function ensureAudio() {
  if (!soundOn) return null;
  try {
    if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    return ac;
  } catch (e) { return null; }
}
function tone(freqs, dur, type, vol) {
  try {
    const a = ensureAudio(); if (!a) return;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type;
    const t0 = a.currentTime;
    o.frequency.setValueAtTime(freqs[0], t0);
    for (let i = 1; i < freqs.length; i++) {
      o.frequency.exponentialRampToValueAtTime(Math.max(30, freqs[i]), t0 + dur * i / freqs.length);
    }
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(a.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  } catch (e) { /* no audio - never break interaction */ }
}
function meow() { tone([520, 860, 420], 0.38, 'sawtooth', 0.07); }
function purr() { tone([62, 70, 58, 66], 0.55, 'triangle', 0.11); }
function chirp() { tone([880, 1320], 0.16, 'square', 0.05); }
function boing() { tone([300, 700, 380], 0.22, 'triangle', 0.08); }
function crunch() { tone([220, 140, 260, 150], 0.35, 'square', 0.05); }

// ================= cat model =================
const cat = {
  x: innerWidth * 0.42, y: innerHeight - TASKBAR_H + 16,
  vx: 0, vy: 0, facing: 1,
  anim: 'idle', frame: 0, acc: 0,
  on: true, platform: null, ridden: null, rideLastX: 0,
  targetX: null, speed: 82,
  behaveIn: 2.2, poseHold: 0,
  scale: 1, hidden: false, paused: false, frozen: false,
  carrying: false,
  sq: 1, sqv: 0, flipX: 1, movePhase: 0, carryT: 0,
  rot: 0, breatheV: 1, shadowY: null,
  prev: null, dust: [],
  segI: 0, leap: null, hop: 0, wiggleUntil: 0, chaseUntil: 0,
  lastPounce: 0, dropSmall: false, dragTo: null, dragSamples: [], clicks: [], lastAction: '',
  rect: { x: 0, y: 0, w: 0, h: 0 },
};

// landing dust puffs
function puff(x, y) {
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
    cat.dust.push({
      x: x + (Math.random() * 30 - 15), y: y - 3,
      vx: Math.cos(a) * (30 + Math.random() * 55),
      vy: Math.sin(a) * (18 + Math.random() * 36),
      r: 2.6 + Math.random() * 4.6, life: 1,
    });
  }
  if (cat.dust.length > 40) cat.dust.splice(0, cat.dust.length - 40);
}
const mouse = { x: -1, y: -1, inside: false };

function floorY() { return innerHeight - TASKBAR_H + 16; }

function platforms() {
  const out = [{ x1: 10, x2: innerWidth - 10, y: floorY(), el: null }];
  document.querySelectorAll('.win').forEach((w) => {
    const r = w.getBoundingClientRect();
    out.push({ x1: r.left + 6, x2: r.right - 6, y: r.top, el: w });
  });
  return out;
}
function platformUnder(x, y) {
  let best = null;
  for (const p of platforms()) {
    if (x >= p.x1 && x <= p.x2 && p.y <= y + 6) {
      if (!best || p.y > best.y) best = p;
    }
  }
  return best;
}
function surfaceBelow(x, y) {
  let best = null;
  for (const p of platforms()) {
    if (x >= p.x1 && x <= p.x2 && p.y >= y - 4) {
      if (!best || p.y < best.y) best = p;
    }
  }
  return best || { x1: 0, x2: innerWidth, y: floorY(), el: null };
}

function play(name, hold = 0, restart = false) {
  if (!SHEETS[name]) return;
  if (cat.anim === name && hold === 0 && !restart) return; // continuous states must not reset the cycle
  if (cat.anim !== name && imgCache[cat.anim]) {
    cat.prev = { anim: cat.anim, frame: cat.frame, t0: performance.now(), dur: 220 };
  }
  cat.anim = name; cat.acc = 0; cat.segI = 0;
  cat.frame = (TL[name] ? TL[name][0][0] : 0);
  cat.poseHold = hold;
  document.querySelectorAll('#poses .btn').forEach((b) => b.classList.toggle('on', b.dataset.anim === name));
}

function showBubble(text) {
  bubbleEl.textContent = text;
  bubbleEl.classList.remove('hidden');
  bubbleEl.classList.remove('pop');
  void bubbleEl.offsetWidth; // restart the pop animation
  bubbleEl.classList.add('pop');
  clearTimeout(bubbleEl._t);
  bubbleEl._t = setTimeout(() => bubbleEl.classList.add('hidden'), 2600);
}

function hearts(n) {
  for (let i = 0; i < n; i++) {
    const h = document.createElement('div');
    h.className = 'heart';
    h.textContent = ['❤', '💕', '♥', '🩷'][i % 4];
    h.style.left = (cat.x - 60 + Math.random() * 120) + 'px';
    h.style.top = (cat.rect.y + Math.random() * 50) + 'px';
    h.style.animationDelay = (i * 0.1) + 's';
    desktop.appendChild(h);
    setTimeout(() => h.remove(), 2200);
  }
}

// ================= ambient behaviour =================
function decide() {
  const here = platformUnder(cat.x, cat.y) || platforms()[0];
  const cursorNear = mouse.inside;
  // weighted action table (ref-project rhythm) - never the same action twice in a row
  const table = [
    ['idle', 14, () => { cat.targetX = null; play('idle'); }],
    ['walk', 18, () => {
      cat.targetX = here.x1 + 40 + Math.random() * Math.max(40, (here.x2 - here.x1) - 80);
      cat.speed = 70 + Math.random() * 35; play('walk');
    }],
    ['run', 7, () => {
      cat.targetX = here.x1 + 40 + Math.random() * Math.max(40, (here.x2 - here.x1) - 80);
      cat.speed = 195; play('run');
    }],
    ['sit', 9, () => { cat.targetX = null; play('sit'); }],
    ['sleep', 6, () => { cat.targetX = null; play('sleep'); }],
    ['stretch', 6, () => { cat.targetX = null; play('stretch'); }],
    ['play', 6, () => { cat.targetX = null; play('play'); }],
    ['groom', 8, () => { cat.targetX = null; play('groom'); }],
    ['jump', 8, () => {
      const ps = platforms().filter((p) => p !== here);
      if (ps.length) {
        const p = ps[Math.floor(Math.random() * ps.length)];
        const tx = (p.x1 + p.x2) / 2 + (Math.random() * 80 - 40);
        const dy = Math.max(30, cat.y - p.y + 40);
        cat.vy = -Math.sqrt(2 * 2100 * dy); cat.sq = 1.16; cat.sqv = 0;
        cat.vx = (tx - cat.x) * 1.15;
        cat.on = false;
        cat.targetX = Math.min(Math.max(tx, p.x1 + 30), p.x2 - 30);
        play('jump');
      } else { cat.targetX = null; play('idle'); }
    }],
    ['sneak', 4, () => {
      cat.targetX = here.x1 + 60 + Math.random() * Math.max(40, (here.x2 - here.x1) - 120);
      cat.speed = 55; cat.pounceAfter = true; play('sneak');
    }],
    ['eat', 2.5, () => { cat.targetX = null; play('eat'); }],
    ['drink', 2.5, () => { cat.targetX = null; play('drink'); }],
    ['knead', 3, () => { cat.targetX = null; play('knead'); }],
    ['scratch', 3, () => { cat.targetX = null; play('scratch'); }],
    ['climb', 2, () => { cat.targetX = null; play('climb'); }],
    ['window', 3, () => { cat.targetX = null; play('window'); }],
    ['sad', 1, () => { cat.targetX = null; play('sad'); }],
    ['angry', 1, () => { cat.targetX = null; play('angry'); }],
    ['chase', cursorNear ? 20 : 0, () => { cat.chaseUntil = performance.now() + 9000; }],
  ];
  const pool = table.filter((t) => t[1] > 0 && t[0] !== cat.lastAction);
  let total = 0;
  for (const t of pool) total += t[1];
  let r = Math.random() * total;
  let chosen = pool[0];
  for (const t of pool) { r -= t[1]; if (r <= 0) { chosen = t; break; } }
  cat.lastAction = chosen[0];
  chosen[2]();
}

// ================= physics & draw =================
const G = 2100;
let last = performance.now();

function advanceFrames(dt, now) {
  const tl = TL[cat.anim];
  const s = SHEETS[cat.anim] || SHEETS.idle;
  if (!tl) {
    cat.acc += dt;
    const frameDur = 1 / (s.fps || 6);
    while (cat.acc >= frameDur) { cat.acc -= frameDur; cat.frame = (cat.frame + 1) % Math.max(1, s.frames); }
    return;
  }
  cat.acc += dt;
  for (let g = 0; g < 8; g++) {
    const seg = tl[cat.segI];
    if (!seg || cat.acc < seg[1]) break;
    cat.acc -= seg[1];
    const prevFrame = cat.frame;
    cat.segI = (cat.segI + 1) % tl.length;
    cat.frame = Math.min(s.frames - 1, tl[cat.segI][0]);
    if (SOFT.has(cat.anim) && prevFrame !== cat.frame && imgCache[cat.anim]) {
      cat.prev = { anim: cat.anim, frame: prevFrame, t0: now, dur: 160 };
    }
  }
  // physics-driven air frames (ref-project technique)
  if (!cat.on && !cat.carrying) {
    if (cat.anim === 'jump') cat.frame = cat.vy < 0 ? 1 : 2;
    else if (cat.anim === 'fall') cat.frame = Math.floor(now * 0.008) % 2;
  }
}

// pounce: wiggle-butt then a parabolic leap (ref-project technique)
function doPounce(dir) {
  const S = BASE_DH * cat.scale;
  const tx = Math.min(Math.max(cat.x + dir * (1.2 * S + Math.random() * 0.8 * S), 80), innerWidth - 80);
  play('pounce', 2.4);
  cat.wiggleUntil = performance.now() + 700;
  setTimeout(() => {
    if (cat.anim !== 'pounce' || cat.leap) return;
    cat.leap = { t: 0, dur: 0.58, x0: cat.x, x1: tx, h: 0.18 * S };
    cat.facing = tx > cat.x ? 1 : -1;
  }, 700);
}

function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (!cat.paused && !cat.hidden && !cat.frozen) {
    if (cat.carrying) {
      cat.targetX = null; cat.vy = 0;
      const lag = 1 - Math.exp(-dt * 22); // the carried cat lags the hand
      if (cat.dragTo) {
        cat.x += (cat.dragTo.x - cat.x) * lag;
        cat.y += (cat.dragTo.y - cat.y) * lag;
      }
    } else if (cat.poseHold > 0) {
      cat.poseHold -= dt;
      cat.targetX = null;
    } else {
      // curiosity: look toward the mouse when it is near
      if (mouse.inside && (cat.anim === 'idle' || cat.anim === 'sit')) {
        const d = Math.hypot(mouse.x - cat.x, mouse.y - cat.y);
        if (d < 300) cat.facing = mouse.x > cat.x ? 1 : -1;
      }
      cat.behaveIn -= dt;
      // pounce leap (parabolic hop, eased x - ref-project technique)
      if (cat.leap) {
        const L = cat.leap; L.t += dt;
        const p = Math.min(1, L.t / L.dur);
        cat.x = L.x0 + (L.x1 - L.x0) * (1 - (1 - p) * (1 - p));
        cat.hop = Math.sin(Math.PI * p) * L.h;
        if (p >= 1) { cat.leap = null; cat.hop = 0; cat.sq = 1.12; cat.behaveIn = 0.6 + Math.random(); }
      }
      // chase the cursor: run -> sneak -> pounce (ref-project behavior)
      if (cat.chaseUntil > now && mouse.inside && cat.targetX === null && !cat.leap) {
        const mdx = mouse.x - cat.x, ad = Math.abs(mdx);
        if (ad > 260) { cat.targetX = mouse.x; cat.speed = 195; play('run'); }
        else if (ad > 90) { cat.targetX = mouse.x; cat.speed = 55; play('sneak'); }
        else if (ad > 34 && now - cat.lastPounce > 3000) {
          cat.lastPounce = now; cat.targetX = null; doPounce(mdx > 0 ? 1 : -1);
        }
      }
      const moving = cat.targetX !== null;
      if (moving) {
        const dir = Math.sign(cat.targetX - cat.x);
        if (Math.abs(cat.targetX - cat.x) > 5 || Math.abs(cat.vx) > 26) {
          // eased acceleration / deceleration - organic start & stop
          const targetV = dir * cat.speed;
          cat.vx += (targetV - cat.vx) * Math.min(1, dt * 5.5);
          cat.x += cat.vx * dt;
          cat.facing = dir || cat.facing;
          if (cat.on && cat.speed > 150) play('run');
          else if (cat.on) play('walk');
        } else {
          cat.vx = 0; cat.targetX = null; cat.behaveIn = 0.6 + Math.random() * 1.6;
          if (cat.pounceAfter) {
            cat.pounceAfter = false;
            doPounce(cat.facing);
            cat.behaveIn = 1.2 + Math.random();
          }
        }
      } else if (cat.behaveIn <= 0) {
        cat.behaveIn = 3 + Math.random() * 3.5;
        decide();
      }
    }

    if (!cat.on && !cat.carrying) {
      cat.vy += G * dt;
      cat.x += cat.vx * dt;
      cat.y += cat.vy * dt;
      cat.vx *= (1 - dt * 1.2);
      if (cat.vy > 0 && cat.anim !== 'fall' && cat.anim !== 'drag') play('fall');

      const prevY = cat.y - cat.vy * dt;
      const p = platformUnder(cat.x, cat.y);
      if (p && cat.vy > 0 && prevY <= p.y + 8 && cat.y >= p.y - 2) {
        const impact = cat.vy;
        cat.y = p.y; cat.vy = 0; cat.vx = 0; cat.on = true; cat.platform = p;
        cat.sq = Math.max(0.7, 1 - impact / 2600); cat.sqv = 0;
        if (impact > 420) puff(cat.x, p.y);
        if (cat.targetX === null) cat.behaveIn = 0.4 + Math.random() * 1.2;
        // small drop -> surprised hop; hard fall -> the dizzy splat (ref-project)
        if (cat.dropSmall && impact < 260) {
          play('surprise', 1.0); showBubble('!!'); cat.dropSmall = false;
        } else if (impact > 620 && cat.targetX === null) {
          play('fall', 2.2); cat.dropSmall = false;
        } else {
          play(cat.targetX !== null ? (cat.speed > 150 ? 'run' : 'walk') : 'idle');
        }
      }
      if (cat.y > floorY() + 4) { const impact = cat.vy; cat.y = floorY(); cat.vy = 0; cat.on = true; cat.platform = platforms()[0]; cat.sq = Math.max(0.7, 1 - Math.max(0, impact) / 2600); cat.sqv = 0; if (impact > 420) puff(cat.x, cat.y); }
      if (cat.x < 60) { cat.x = 60; cat.vx = Math.abs(cat.vx) * 0.4; }
      if (cat.x > innerWidth - 60) { cat.x = innerWidth - 60; cat.vx = -Math.abs(cat.vx) * 0.4; }
    } else if (!cat.carrying) {
      const p = cat.platform && cat.platform.el ? platforms().find((q) => q.el === cat.platform.el) : platformUnder(cat.x, cat.y - 4);
      if (p) {
        cat.platform = p;
        cat.y = p.y;
        // ride the window while standing on it
        if (p.el) {
          const r = p.el.getBoundingClientRect();
          if (cat.ridden !== p.el) { cat.ridden = p.el; cat.rideLastX = r.left; }
          else {
            cat.x += r.left - cat.rideLastX;
            cat.rideLastX = r.left;
          }
        } else cat.ridden = null;
        if (cat.x < p.x1 - 2 || cat.x > p.x2 + 2) { cat.on = false; cat.vy = 30; cat.targetX = null; cat.ridden = null; }
      } else {
        cat.on = false; cat.vy = 10;
      }
      if (cat.x < 60) { cat.x = 60; cat.targetX = null; }
      if (cat.x > innerWidth - 60) { cat.x = innerWidth - 60; cat.targetX = null; }
    }

    advanceFrames(dt, now);
  } else if (!cat.paused && !cat.hidden) {
    advanceFrames(dt, now);
  }

  // dust particles
  for (const d of cat.dust) {
    d.x += d.vx * dt; d.y += d.vy * dt;
    d.vy += 130 * dt;
    d.life -= dt * 1.75;
  }
  if (cat.dust.length) cat.dust = cat.dust.filter((d) => d.life > 0);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  if (!cat.hidden) {
    // soft contact shadow (grows/shrinks with height above the surface)
    const surf = surfaceBelow(cat.x, cat.y);
    if (cat.shadowY === null) cat.shadowY = surf.y;
    cat.shadowY += (surf.y - cat.shadowY) * Math.min(1, dt * 9);
    const hAbove = Math.max(0, cat.y - cat.shadowY);
    const t = Math.min(1, hAbove / 280);
    if (hAbove < 400) {
      ctx.save();
      ctx.globalAlpha = 0.22 * (1 - 0.72 * t);
      ctx.fillStyle = '#4a2b29';
      ctx.beginPath();
      ctx.ellipse(cat.x, cat.shadowY + 7, (86 - 36 * t) * cat.scale, 9 * (1 - 0.45 * t), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // landing dust (behind the cat)
    for (const d of cat.dust) {
      ctx.globalAlpha = Math.max(0, d.life) * 0.5;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, d.r * (1.5 - d.life * 0.5), d.r * (1.1 - d.life * 0.55), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const s = SHEETS[cat.anim] || SHEETS.idle;
    const im = imgCache[cat.anim] || imgCache.idle;
    if (im && im.complete) {
      const k = (BASE_DH / UNIT) * cat.scale; // every anim shares one unit scale
      const dh = s.fh * k;
      const dw = s.fw * k;
      const bl = (s.bl != null ? s.bl : s.fh * 0.94) * k; // feet line (baseline)
      // procedural juice: smooth flip, squash spring, step bob, breathing, carry wobble
      cat.flipX += (cat.facing - cat.flipX) * Math.min(1, dt * 11);
      cat.sqv += (1 - cat.sq) * 150 * dt;
      cat.sqv *= Math.max(0, 1 - dt * 7.5);
      cat.sq += cat.sqv * dt;
      const walking = cat.on && cat.targetX !== null && Math.abs(cat.vx) > 4;
      if (walking) cat.movePhase += dt * (5.2 + Math.abs(cat.vx) / 42);
      const bob = walking ? -Math.abs(Math.sin(cat.movePhase)) * 3.2 : 0;
      const breatheT = (cat.anim === 'idle' || cat.anim === 'sit' || cat.anim === 'sleep')
        ? 1 + Math.sin(now / 850) * 0.013 : 1;
      cat.breatheV += (breatheT - cat.breatheV) * Math.min(1, dt * 6);
      const sqY = cat.sq * cat.breatheV;
      const sqX = (1 / Math.sqrt(Math.max(0.6, cat.sq))) * (2 - cat.breatheV);
      let rotT = walking ? Math.sin(cat.movePhase) * 0.042 : 0;
      if (!cat.on && !cat.carrying) rotT += Math.max(-0.14, Math.min(0.14, cat.vy / 3800));
      if (cat.carrying) {
        cat.carryT += dt;
        // drag tilt from horizontal speed + a soft sway (ref-project)
        const drot = Math.max(-0.45, Math.min(0.45, -(cat.dragTo ? (cat.dragTo.x - cat.x) * 0.00045 : 0)));
        rotT += drot + Math.sin(cat.carryT * 7) * 0.05;
      }
      if (cat.wiggleUntil > now) rotT += Math.sin(now * 0.038) * 0.035; // pounce wiggle
      cat.rot += (rotT - cat.rot) * Math.min(1, dt * 9);
      // flip: never fully collapse - min width + a turn bulge while crossing zero
      const fmag = Math.abs(cat.flipX);
      const fx = (fmag < 0.14 ? 0.14 : fmag) * (cat.flipX < 0 ? -1 : 1);
      const turnBulge = 1 + (1 - Math.min(1, fmag)) * 0.12;
      const px = Math.round(cat.x), py = Math.round(cat.y + bob - (cat.hop || 0));
      // cross-fade from the previous pose (no popping between animations)
      let curAlpha = 1;
      if (cat.prev) {
        const k = (now - cat.prev.t0) / cat.prev.dur;
        if (k >= 1) cat.prev = null;
        else {
          curAlpha = Math.min(1, k * 1.7);
          const ps = SHEETS[cat.prev.anim];
          const pim = imgCache[cat.prev.anim];
          if (ps && pim && pim.complete) {
            const pratio = ps.fw / ps.fh, pdh = BASE_DH * cat.scale, pdw = pdh * pratio;
            ctx.save();
            ctx.globalAlpha = 1 - k;
            ctx.translate(px, py);
            ctx.rotate(cat.rot);
            ctx.scale(fx * sqX, sqY * turnBulge);
            const pbl = (ps.bl != null ? ps.bl : ps.fh * 0.94) * (BASE_DH / UNIT) * cat.scale;
            ctx.drawImage(pim, cat.prev.frame * ps.fw, 0, ps.fw, ps.fh, -pdw / 2, -pbl, pdw, pdh);
            ctx.restore();
          }
        }
      }
      ctx.save();
      ctx.globalAlpha = curAlpha;
      ctx.translate(px, py);
      ctx.rotate(cat.rot);
      ctx.scale(fx * sqX, sqY * turnBulge);
      ctx.drawImage(im, cat.frame * s.fw, 0, s.fw, s.fh, -dw / 2, -bl, dw, dh);
      ctx.restore();
      cat.rect = { x: cat.x - dw / 2, y: cat.y - bl, w: dw, h: dh };
    }
  }

  if (!bubbleEl.classList.contains('hidden')) {
    bubbleEl.style.left = cat.x + 'px';
    bubbleEl.style.top = Math.max(6, cat.rect.y - 46) + 'px';
  }

  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

// ================= mouse interaction =================
const alphaCache = {};
function alphaMap(anim) {
  if (alphaCache[anim]) return alphaCache[anim];
  const im = imgCache[anim];
  if (!im || !im.complete || !im.naturalWidth) return null;
  try {
    const c = document.createElement('canvas');
    c.width = im.naturalWidth; c.height = im.naturalHeight;
    const cx = c.getContext('2d', { willReadFrequently: true });
    cx.drawImage(im, 0, 0);
    const d = cx.getImageData(0, 0, c.width, c.height).data;
    const a = new Uint8Array(c.width * c.height);
    for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3];
    alphaCache[anim] = { a, w: c.width };
    return alphaCache[anim];
  } catch (e) { return null; }
}
function overCat(p) {
  const r = cat.rect;
  if (cat.hidden || r.w <= 0) return false;
  if (p.x < r.x - 16 || p.x > r.x + r.w + 16 || p.y < r.y - 16 || p.y > r.y + r.h + 16) return false;
  const m = alphaMap(cat.anim);
  if (!m) return true;
  const s = SHEETS[cat.anim] || SHEETS.idle;
  // inside the sprite box: require opaque pixels (clicks pass through gaps)
  if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
    let lx = (p.x - r.x) * (s.fw / r.w);
    if (cat.flipX < 0) lx = s.fw - lx;
    const ly = (p.y - r.y) * (s.fh / r.h);
    const ix0 = cat.frame * s.fw;
    const R = Math.max(1, Math.round((4 * s.fw) / r.w));
    for (const oy of [-R, 0, R]) {
      for (const ox of [-R, 0, R]) {
        const ix = Math.round(lx + ox), iy = Math.round(ly + oy);
        if (ix >= 0 && ix < s.fw && iy >= 0 && iy < s.fh && m.a[iy * m.w + ix0 + ix] > 40) return true;
      }
    }
    return false;
  }
  return true; // the generous grab ring around her
}

let press = null, strokeTimes = [], lastPurr = 0;

document.addEventListener('pointerdown', (e) => {
  const ui = e.target && e.target.closest ? e.target.closest('.btn, .nav, .titlebar') : null;
  if (ui) return; // buttons and title bars win over cat grabbing
  const p = { x: e.clientX, y: e.clientY };
  if (overCat(p)) {
    e.stopPropagation();
    e.preventDefault();
    press = { sx: p.x, sy: p.y, moved: false };
    ensureAudio();
  }
}, true);

document.addEventListener('pointermove', (e) => {
  const p = { x: e.clientX, y: e.clientY };
  mouse.x = p.x; mouse.y = p.y; mouse.inside = true;

  if (press) {
    const d = Math.hypot(p.x - press.sx, p.y - press.sy);
    if (d > 9 && !press.moved) {
      press.moved = true;
      cat.carrying = true;
      cat.on = false;
      cat.ridden = null;
      cat.targetX = null;
      play('drag');
      showBubble('شيليني! wheee~ 🐾');
    }
    if (press.moved) {
      cat.dragTo = { x: p.x, y: p.y + 10 };
      cat.dragSamples.push({ t: performance.now(), x: p.x, y: p.y });
      if (cat.dragSamples.length > 8) cat.dragSamples.shift();
      cat.vy = 0;
    }
    return;
  }

  // cursor feedback
  document.body.style.cursor = overCat(p) ? 'grab' : '';

  // stroke petting: quick passes over the cat make her purr
  if (overCat(p)) {
    const now = performance.now();
    strokeTimes.push(now);
    strokeTimes = strokeTimes.filter((t) => now - t < 800);
    if (strokeTimes.length >= 3 && now - lastPurr > 1800) {
      lastPurr = now;
      strokeTimes = [];
      play('petting', 1.8);
      showBubble('خرخر~ ده حلو أوي~ ❤');
      hearts(3);
      purr();
    }
  }
}, true);

document.addEventListener('pointerup', (e) => {
  document.body.classList.remove('carrying');
  document.body.style.cursor = '';
  if (!press) return;
  const p = { x: e.clientX, y: e.clientY };
  if (press.moved) {
    // throw with momentum from the recent samples (flick her!)
    let vx = 0, vy = 0;
    const smp = cat.dragSamples;
    const nowMs = performance.now();
    if (smp.length >= 2) {
      const a = smp[0], b = smp[smp.length - 1];
      const span = b.t - a.t;
      if (span > 16 && nowMs - b.t < 120) {
        vx = (b.x - a.x) / (span / 1000) * 0.5;
        vy = (b.y - a.y) / (span / 1000) * 0.5;
      }
    }
    const lim = 6 * BASE_DH * cat.scale;
    cat.vx = Math.max(-lim, Math.min(lim, vx));
    cat.vy = Math.max(-lim * 0.7, Math.min(lim, vy));
    cat.carrying = false;
    cat.on = false;
    cat.poseHold = 0;
    cat.dragTo = null;
    cat.dragSamples = [];
    const sp = surfaceBelow(cat.x, cat.y, cat.y - 4);
    cat.dropSmall = !!sp && sp.y - cat.y < 52 * cat.scale;
  } else if (overCat(p)) {
    const now = performance.now();
    if (now - (cat._lastTap || 0) < 400) {
      cat._lastTap = 0;
      play('jump', 1.2);
      cat.vy = -780; cat.sq = 1.2; cat.sqv = 0;
      cat.on = false;
      showBubble('boing! 🎀');
      boing();
    } else {
      cat._lastTap = now;
      // tap variety (ref-project): 3+ rapid taps -> angry, else random reaction
      cat.clicks.push(now);
      cat.clicks = cat.clicks.filter((t) => now - t < 2400);
      if (cat.clicks.length >= 3) {
        cat.clicks = [];
        play('angry', 1.8);
        showBubble('بس بس!! زهقت 😾');
        meow();
      } else {
        const r = Math.random();
        if (r < 0.6) {
          play('petting', 1.8);
          showBubble('خرخر~ ده حلو أوي~ ❤');
          hearts(3);
          purr();
        } else if (r < 0.82) {
          play('surprise', 1.2);
          showBubble('!؟ اتفاجأت');
          boing();
        } else {
          play('love', 2.2);
          showBubble(LINES[Math.floor(Math.random() * LINES.length)]);
          hearts(5);
          meow();
        }
      }
    }
  }
  press = null;
}, true);

document.addEventListener('dblclick', (e) => {
  const p = { x: e.clientX, y: e.clientY };
  if (overCat(p)) {
    e.stopPropagation();
    play('jump', 1.2);
    cat.vy = -780; cat.sq = 1.2; cat.sqv = 0;
    cat.on = false;
    showBubble('boing! 🎀');
    boing();
  }
}, true);

// activate on pointerup OR click (deduped 250ms) - robust for every input pipeline
function onActivate(el, fn) {
  let last = 0;
  const fire = (e) => {
    const now = performance.now();
    if (now - last < 100) return;
    last = now;
    fn(e);
  };
  el.addEventListener('pointerup', fire);
  el.addEventListener('click', fire);
}

// pose buttons
const poses = document.getElementById('poses');
ORDER.filter((n) => ['idle', 'walk', 'run', 'sit', 'sleep', 'play', 'love', 'surprise', 'petting', 'sad', 'stretch', 'eat', 'groom', 'jump', 'pounce', 'angry'].includes(n)).forEach((n) => {
  const b = document.createElement('button');
  b.className = 'btn ghost';
  b.textContent = n[0].toUpperCase() + n.slice(1);
  b.dataset.anim = n;
  onActivate(b, () => { play(n, 2.8); showBubble(LINES[Math.floor(Math.random() * LINES.length)]); });
  poses.appendChild(b);
});

// quick actions
document.querySelectorAll('[data-act]').forEach((btn) => {
  onActivate(btn, () => {
    const a = btn.dataset.act;
    if (a === 'call') {
      play('surprise', 2.4);
      showBubble('نعم؟ أنا هنا! ❤');
      hearts(3);
      meow();
      const r = document.getElementById('win-panel').getBoundingClientRect();
      cat.targetX = r.left + r.width / 2; cat.speed = 175;
    }
    if (a === 'treat') { play('eat', 3); showBubble('نيامم~ لذيذة! 🍪'); crunch(); }
    if (a === 'play') {
      play('run');
      const ps = platforms();
      const p = ps[Math.floor(Math.random() * ps.length)];
      cat.targetX = p.x1 + 40 + Math.random() * Math.max(40, (p.x2 - p.x1) - 80);
      cat.speed = 215;
      showBubble('يلّا الحقني! 🐾');
      hearts(4);
      chirp();
    }
    if (a === 'pet') {
      play('petting', 3);
      showBubble('خرخر~ ده حلو أوي~');
      hearts(6);
      purr();
    }
    if (a === 'sleep') { play('sleep', 4); showBubble('zzz...'); }
    if (a === 'wake') { play('stretch', 2); showBubble('صباح الخير! ☀️'); meow(); }
    if (a === 'pause') {
      cat.paused = !cat.paused;
      btn.textContent = cat.paused ? '▶ استئناف' : '⏸ إيقاف مؤقت';
    }
    if (a === 'hide') {
      cat.hidden = !cat.hidden;
      btn.textContent = cat.hidden ? '🐱 إظهار' : '🙈 إخفاء';
    }
    if (a === 'scale') {
      cat.scale = cat.scale >= 1.5 ? 0.7 : cat.scale + 0.4;
      document.getElementById('scaleVal').textContent = Math.round(cat.scale * 100) + '%';
    }
    if (a === 'sound') {
      soundOn = !soundOn;
      btn.textContent = soundOn ? '🔊 الصوت: مفعّل' : '🔇 الصوت: مكتوم';
      if (soundOn) meow();
    }
  });
});

// ================= draggable windows =================
let drag = null;
document.querySelectorAll('.titlebar').forEach((tb) => {
  tb.addEventListener('pointerdown', (e) => {
    const win = tb.closest('.win');
    const r = win.getBoundingClientRect();
    drag = { win, dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width };
    win.style.zIndex = 30;
    tb.setPointerCapture(e.pointerId);
  });
  tb.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const nx = Math.max(4, Math.min(innerWidth - drag.w - 4, e.clientX - drag.dx));
    const ny = Math.max(4, Math.min(innerHeight - TASKBAR_H - 8, e.clientY - drag.dy));
    drag.win.style.left = nx + 'px';
    drag.win.style.right = 'auto';
    drag.win.style.top = ny + 'px';
  });
  tb.addEventListener('pointerup', () => { drag = null; });
  tb.addEventListener('pointercancel', () => { drag = null; });
});

// ================= demo & QA hooks =================
window.__demo = function (opts) {
  opts = opts || {};
  if (opts.anim) play(opts.anim, opts.hold == null ? 3.2 : opts.hold);
  if (typeof opts.x === 'number') cat.x = opts.x;
  if (typeof opts.y === 'number') {
    cat.y = opts.y; cat.vy = 0; cat.vx = 0; cat.on = !opts.air;
    cat.platform = opts.air ? null : (platformUnder(cat.x, cat.y - 4) || platforms()[0]);
    cat.targetX = null;
  }
  cat.frozen = !!opts.air;
  cat.carrying = false;
  if (opts.targetX) { cat.targetX = opts.targetX; cat.speed = opts.speed || 90; }
  if (opts.bubble) showBubble(opts.bubble);
  if (opts.hearts) hearts(opts.hearts);
};
window.__demoOn = function (winId, opts) {
  opts = opts || {};
  const r = document.getElementById(winId).getBoundingClientRect();
  window.__demo(Object.assign({}, opts, {
    x: (opts && opts.x) || (r.left + r.width / 2),
    y: r.top,
  }));
};
window.__state = function () {
  return {
    x: Math.round(cat.x), y: Math.round(cat.y), anim: cat.anim,
    on: cat.on, carrying: cat.carrying, frozen: cat.frozen,
    hidden: cat.hidden, paused: cat.paused, facing: cat.facing,
    hold: Math.round(cat.poseHold * 10) / 10, scale: cat.scale,
    bubble: bubbleEl.classList.contains('hidden') ? '' : bubbleEl.textContent,
    rect: { x: Math.round(cat.rect.x), y: Math.round(cat.rect.y), w: Math.round(cat.rect.w), h: Math.round(cat.rect.h) },
  };
};
window.__ready = true;
</script>
</body>
</html>"""

order = list(sheets.keys())
html = (HTML.replace('__SHEETS__', json.dumps(sheets))
            .replace('__ORDER__', json.dumps(order))
            .replace('__FALLBACK__', FALLBACK))
open(OUT, 'w').write(html)
print('saved', OUT, os.path.getsize(OUT) // 1024, 'KB')
