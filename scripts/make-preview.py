#!/usr/bin/env python3
"""Generate a self-contained interactive preview of Desktop Cat.
Sprites are embedded as WebP data URIs so the page works offline (workspace viewer)."""
import base64, io, json, os
from PIL import Image

ROOT = '/home/user/desktop-cat'
SPRITES = os.path.join(ROOT, 'assets/cat/spritesheets')
OUT = os.path.join(ROOT, 'desktop-cat-preview.html')
SCALE = 0.70
Q = 76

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
        'frames': meta['frames'],
        'fps': meta.get('fps', 6),
        'loop': meta.get('loop', True),
    }
    print(name, len(b64) // 1024, 'KB b64')

total = sum(len(v['src']) for v in sheets.values())
print('total embedded:', total // 1024, 'KB')

HTML = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>Desktop Cat — Interactive Preview</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: "Segoe UI", system-ui, Tahoma, sans-serif; height: 100vh; display: flex;
         overflow: hidden; background: #fdf3f6; }
  /* ===== desktop pane ===== */
  #desktop { flex: 1.5; position: relative; overflow: hidden;
    background: linear-gradient(160deg, #d6c6e8 0%, #f8d8e0 55%, #fdecd6 100%); }
  #sun { position: absolute; width: 340px; height: 340px; border-radius: 50%;
    right: 14%; top: 10%; background: radial-gradient(circle, rgba(255,246,224,.95), rgba(255,246,224,0) 70%); }
  #taskbar { position: absolute; bottom: 0; left: 0; right: 0; height: 52px;
    background: rgba(40,28,46,.85); display: flex; align-items: center; justify-content: center; gap: 14px; }
  .ticon { width: 34px; height: 34px; border-radius: 9px; }
  #clock { position: absolute; right: 18px; color: #ffeaf0; font-size: 13px; }
  #stage { position: absolute; inset: 0 0 52px 0; cursor: pointer; }
  canvas { position: absolute; bottom: 4%; left: 50%; transform: translateX(-50%); }
  #bubble { position: absolute; left: 50%; top: 30%; background: #fff; border: 3px solid #8a4b6b; color: #8a4b6b;
    padding: 8px 16px; border-radius: 16px; font-weight: 600; font-size: 15px;
    transform: translateX(-50%); white-space: nowrap; pointer-events: none;
    transition: opacity .25s; box-shadow: 0 4px 14px rgba(138,75,107,.25); }
  #bubble.hidden { opacity: 0; }
  .heart { position: absolute; font-size: 22px; pointer-events: none; animation: floatUp 1.8s ease-out forwards; }
  @keyframes floatUp { from { opacity: 1; transform: translateY(0) scale(.8); }
    to { opacity: 0; transform: translateY(-90px) scale(1.25) rotate(12deg); } }
  #hint { position: absolute; top: 14px; left: 50%; transform: translateX(-50%);
    background: rgba(255,255,255,.75); padding: 7px 18px; border-radius: 999px;
    color: #8a4b6b; font-size: 13px; font-weight: 600; backdrop-filter: blur(6px); }

  /* ===== control panel replica ===== */
  #panel { flex: 1; background: #fdf6f2; display: flex; min-width: 380px; max-width: 560px;
    box-shadow: -8px 0 30px rgba(120,60,90,.12); overflow-y: auto; }
  #side { width: 148px; background: #fff; padding: 18px 12px; display: flex; flex-direction: column; gap: 6px; }
  .logo { display: flex; align-items: center; gap: 8px; margin-bottom: 16px; }
  .logo-badge { width: 36px; height: 36px; border-radius: 11px; background: #8a4b6b; color: #fff;
    display: flex; align-items: center; justify-content: center; font-size: 18px; }
  .logo b { font-size: 13px; color: #4a3040; line-height: 1.2; }
  .logo small { color: #b394a4; font-size: 10px; }
  .nav { text-align: right; padding: 9px 12px; border-radius: 11px; font-size: 13px;
    color: #6d5261; cursor: pointer; font-weight: 600; }
  .nav.active, .nav:hover { background: #8a4b6b; color: #fff; }
  #main { flex: 1; padding: 22px; }
  h1 { font-size: 22px; color: #4a3040; }
  .sub { color: #9b7488; font-size: 13px; margin: 4px 0 16px; }
  .stats { display: flex; gap: 10px; margin-bottom: 18px; }
  .stat { flex: 1; background: #fff; border-radius: 14px; padding: 12px; text-align: center;
    box-shadow: 0 3px 12px rgba(120,60,90,.07); }
  .stat .ic { width: 34px; height: 34px; margin: 0 auto 6px; border-radius: 10px;
    display: flex; align-items: center; justify-content: center; font-size: 17px; }
  .stat .lbl { font-size: 10px; letter-spacing: .8px; color: #9b7488; font-weight: 700; }
  .stat .val { font-size: 21px; font-weight: 800; color: #4a3040; margin: 2px 0 6px; }
  .bar { height: 5px; border-radius: 99px; background: #f0dfe8; overflow: hidden; }
  .bar i { display: block; height: 100%; border-radius: 99px; background: #8a4b6b; }
  .card { background: #fff; border-radius: 16px; padding: 16px; margin-bottom: 14px;
    box-shadow: 0 3px 12px rgba(120,60,90,.07); }
  .card h2 { font-size: 15px; color: #4a3040; margin-bottom: 3px; }
  .card p { font-size: 12px; color: #9b7488; margin-bottom: 10px; }
  .btn { border: 0; border-radius: 11px; padding: 10px 14px; font-size: 13px; font-weight: 700;
    cursor: pointer; background: #8a4b6b; color: #fff; transition: transform .08s; }
  .btn:hover { transform: translateY(-1px); background: #6d3a53; }
  .btn.ghost { background: #fff; color: #8a4b6b; border: 1.5px solid #e8cfdc; }
  .row { display: flex; flex-wrap: wrap; gap: 8px; }
  .poses .btn { padding: 7px 13px; border-radius: 999px; font-size: 12px; }
  .poses .btn.on { background: #6d3a53; }
  .slider { width: 100%; accent-color: #8a4b6b; }
</style>
</head>
<body>
<div id="desktop">
  <div id="sun"></div>
  <div id="hint">✨ محاكاة تفاعلية — اضغط على القطة وجرّب الأزرار</div>
  <div id="stage">
    <canvas id="cat" width="360" height="300"></canvas>
    <div id="bubble" class="hidden"></div>
  </div>
  <div id="taskbar">
    <div class="ticon" style="background:#8a4b6b"></div>
    <div class="ticon" style="background:#ec8294"></div>
    <div class="ticon" style="background:#f0c896"></div>
    <div class="ticon" style="background:#b4aadc"></div>
    <div id="clock">9:41 AM</div>
  </div>
</div>
<div id="panel">
  <div id="side">
    <div class="logo"><div class="logo-badge">🐱</div><div><b>Desktop Cat</b><br/><small>بيت هجورة</small></div></div>
    <div class="nav active">🐱 My Cat</div>
    <div class="nav">✨ Personality</div>
    <div class="nav">⚙ Settings</div>
    <div class="nav">♡ About</div>
  </div>
  <div id="main">
    <h1>أهلاً! أنا هجورة ❤</h1>
    <div class="sub">Your desktop companion is up and about.</div>
    <div class="stats">
      <div class="stat"><div class="ic" style="background:#fde8d8">🐱</div><div class="lbl">HAPPINESS</div><div class="val">75</div><div class="bar"><i style="width:75%"></i></div></div>
      <div class="stat"><div class="ic" style="background:#dce8fb">⚡</div><div class="lbl">ENERGY</div><div class="val">80</div><div class="bar"><i style="width:80%"></i></div></div>
      <div class="stat"><div class="ic" style="background:#fbdce8">💗</div><div class="lbl">AFFECTION</div><div class="val">60</div><div class="bar"><i style="width:60%"></i></div></div>
    </div>
    <div class="card">
      <h2>Live preview</h2><p>Click a pose to preview it</p>
      <div class="row poses" id="poses"></div>
    </div>
    <div class="card">
      <h2>Quick actions</h2><p>Talk to your cat right now</p>
      <div class="row">
        <button class="btn" data-act="call">📢 نادِ هجورة</button>
        <button class="btn" data-act="treat">🍪 Feed a treat</button>
        <button class="btn" data-act="play">🎮 Play together</button>
        <button class="btn" data-act="pet">🖐 Pet the cat</button>
        <button class="btn ghost" data-act="sleep">🌙 Let it sleep</button>
        <button class="btn ghost" data-act="wake">☀️ Wake it up</button>
      </div>
    </div>
    <div class="card">
      <h2>Window</h2><p>How the cat shows up on your desktop</p>
      <div class="row">
        <button class="btn ghost" data-act="pause">⏸ Pause</button>
        <button class="btn ghost" data-act="hide">🙈 Hide cat</button>
        <button class="btn ghost" data-act="scale">🔍 Cat size: <span id="scaleVal">100%</span></button>
      </div>
    </div>
  </div>
</div>
<script>
const SHEETS = __SHEETS__;
const ORDER = __ORDER__;
const canvas = document.getElementById('cat');
const ctx = canvas.getContext('2d');
const bubble = document.getElementById('bubble');
const stage = document.getElementById('stage');
const LINES = ['mrrp~', 'purr~ ❤', 'wheee!', 'nyaa~', 'zzz...', 'play with me!', '❤', 'hello~', 'that feels nice~', 'yaaawn~'];

const imgCache = {};
for (const k of ORDER) { const im = new Image(); im.src = SHEETS[k].src; imgCache[k] = im; }

let anim = 'idle', frame = 0, acc = 0, last = performance.now();
let scale = 1, hidden = false, paused = false, facing = 1, catX = 0, walkTarget = null;

function play(name) {
  if (!SHEETS[name]) return;
  anim = name; frame = 0; acc = 0;
  document.querySelectorAll('#poses .btn').forEach(b => b.classList.toggle('on', b.dataset.anim === name));
}
function showBubble(text) {
  bubble.textContent = text;
  bubble.classList.remove('hidden');
  clearTimeout(bubble._t);
  bubble._t = setTimeout(() => bubble.classList.add('hidden'), 2600);
}
function hearts(n) {
  for (let i = 0; i < n; i++) {
    const h = document.createElement('div');
    h.className = 'heart'; h.textContent = ['❤','💕','♥','🩷'][i % 4];
    h.style.left = (canvas.offsetLeft + 90 + Math.random() * 180) + 'px';
    h.style.top = (canvas.offsetTop + 40 + Math.random() * 60) + 'px';
    h.style.animationDelay = (i * 0.1) + 's';
    stage.appendChild(h);
    setTimeout(() => h.remove(), 2200);
  }
}

function tick(now) {
  const dt = (now - last) / 1000; last = now;
  if (!paused && !hidden) {
    const s = SHEETS[anim];
    acc += dt;
    const frameDur = 1 / s.fps;
    while (acc >= frameDur) {
      acc -= frameDur;
      frame++;
      if (frame >= s.frames) frame = s.loop ? 0 : s.frames - 1;
    }
    if (anim === 'walk' || anim === 'run' || anim === 'sneak') {
      const speed = anim === 'run' ? 160 : 70;
      if (walkTarget === null) walkTarget = Math.random() < .5 ? -220 : 220;
      catX += (walkTarget > 0 ? 1 : -1) * speed * dt;
      facing = walkTarget > 0 ? 1 : -1;
      if (Math.abs(catX) > 260) { walkTarget = -Math.sign(catX) * 220; }
    } else catX *= 0.9;
  }
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!hidden) {
    const s = SHEETS[anim];
    const im = imgCache[anim];
    if (im.complete) {
      const fw = s.fw, fh = s.fh;
      const dw = fw * 1.35 * scale, dh = fh * 1.35 * scale;
      ctx.save();
      ctx.translate(canvas.width / 2 + catX, canvas.height - 10);
      ctx.scale(facing, 1);
      ctx.drawImage(im, frame * fw, 0, fw, fh, -dw / 2, -dh, dw, dh);
      ctx.restore();
    }
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

// pose buttons
const poses = document.getElementById('poses');
ORDER.filter(n => ['idle','walk','run','sit','sleep','play','love','surprise','petting','sad','stretch','eat','groom','jump','pounce','angry'].includes(n)).forEach(n => {
  const b = document.createElement('button');
  b.className = 'btn ghost'; b.textContent = n[0].toUpperCase() + n.slice(1);
  b.dataset.anim = n;
  b.onclick = () => { play(n); showBubble(LINES[Math.floor(Math.random() * LINES.length)]); };
  poses.appendChild(b);
});

// quick actions
document.querySelectorAll('[data-act]').forEach(btn => {
  btn.onclick = () => {
    const a = btn.dataset.act;
    if (a === 'call') { play('surprise'); showBubble('yes? I am here~ ❤'); hearts(3); }
    if (a === 'treat') { play('eat'); showBubble('nyaa~ delicious!'); }
    if (a === 'play') { play('play'); showBubble('wheee! catch me!'); hearts(4); }
    if (a === 'pet') { play('petting'); showBubble('purr~ that feels nice~'); hearts(6); }
    if (a === 'sleep') { play('sleep'); showBubble('zzz...'); }
    if (a === 'wake') { play('stretch'); showBubble('yaaawn~ good morning!'); }
    if (a === 'pause') { paused = !paused; btn.textContent = paused ? '▶ Resume' : '⏸ Pause'; }
    if (a === 'hide') { hidden = !hidden; btn.textContent = hidden ? '🐱 Show cat' : '🙈 Hide cat'; }
    if (a === 'scale') {
      scale = scale >= 1.6 ? 0.7 : scale + 0.3;
      document.getElementById('scaleVal').textContent = Math.round(scale * 100) + '%';
    }
  };
});

// click the cat
stage.onclick = () => {
  play('love'); showBubble(LINES[Math.floor(Math.random() * LINES.length)]); hearts(5);
};

// ambient auto-behavior
setInterval(() => {
  if (paused || hidden) return;
  const r = Math.random();
  if (r < 0.3) play('walk');
  else if (r < 0.45) play('sleep');
  else if (r < 0.6) play('play');
  else if (r < 0.72) play('groom');
  else if (r < 0.85) play('sit');
  else play('idle');
  if (Math.random() < 0.4) showBubble(LINES[Math.floor(Math.random() * LINES.length)]);
}, 7000);
</script>
</body>
</html>"""

order = list(sheets.keys())
html = HTML.replace('__SHEETS__', json.dumps(sheets)).replace('__ORDER__', json.dumps(order))
open(OUT, 'w').write(html)
print('saved', OUT, os.path.getsize(OUT) // 1024, 'KB')
