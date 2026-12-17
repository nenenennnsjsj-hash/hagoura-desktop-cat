// QA harness: drives the interactive preview with REAL mouse input events
// (webContents.sendInputEvent) and verifies the cat reacts correctly.
// Usage: xvfb-run -a npx electron scripts/preview-qa.cjs
const { app, BrowserWindow } = require('electron');
const { mkdirSync, writeFileSync } = require('fs');

const OUT = '/home/user/desktop-cat/screenshots/qa';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;

function check(name, cond, detail) {
  if (cond) { pass++; console.log('PASS  ' + name + (detail ? '  [' + detail + ']' : '')); }
  else { fail++; console.log('FAIL  ' + name + (detail ? '  [' + detail + ']' : '')); }
}

(async () => {
  console.log('QA_START');
  await app.whenReady();
  mkdirSync(OUT, { recursive: true });
  const win = new BrowserWindow({ width: 1400, height: 820, show: true });
  await win.loadFile('/home/user/desktop-cat/desktop-cat-preview.html');
  const jsRaw = (code) => win.webContents.executeJavaScript(code, true);
  const js = (code) => new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error('JS_TIMEOUT')), 6000);
    jsRaw(code).then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); });
  });
  win.webContents.on('render-process-gone', (e, d) => console.log('RENDERER_GONE', JSON.stringify(d)));
  process.on('unhandledRejection', (e) => console.log('UNHANDLED', String(e)));
  await wait(1800);

  const state = () => js('JSON.stringify(window.__state())').then(JSON.parse);
  const rect = (sel) => js(`JSON.stringify((()=>{const r=document.querySelector('${sel}').getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height};})())`).then(JSON.parse);
  const center = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
  const pin = async (hold = 1.8) => {
    await js(`window.__demo({anim:'idle', hold:${hold}}); undefined;`);
    await wait(120);
  };
  const send = (type, x, y) => win.webContents.sendInputEvent({ type, x: Math.round(x), y: Math.round(y) });
  const click = async (x, y) => { send('mouseDown', x, y); await wait(70); send('mouseUp', x, y); await wait(120); };
  const drag = async (x1, y1, x2, y2, steps = 12) => {
    send('mouseDown', x1, y1); await wait(90);
    for (let i = 1; i <= steps; i++) {
      send('mouseMove', x1 + (x2 - x1) * i / steps, y1 + (y2 - y1) * i / steps);
      await wait(45);
    }
    send('mouseUp', x2, y2); await wait(150);
  };
  const stroke = async (r, n = 6) => {
    for (let i = 0; i < n; i++) {
      send('mouseMove', r.x + r.w * (0.3 + 0.4 * (i % 2)), r.y + r.h * (0.38 + 0.24 * (i % 3)));
      await wait(55);
    }
    await wait(150);
  };
  const shot = async (name) => {
    await wait(450);
    const img = await win.webContents.capturePage();
    writeFileSync(OUT + '/' + name, img.toPNG());
    console.log('shot  ' + name);
  };

  console.log('step 1: initial');
  // ---------- 1. initial ----------
  let s = await state();
  check('initial: cat on the desktop floor', s.on && s.y > 700, `x=${s.x} y=${s.y}`);

  console.log('step 2: click');
  // ---------- 2. simple click -> love ----------
  await pin();
  s = await state();
  await click(s.rect.x + s.rect.w / 2, s.rect.y + s.rect.h * 0.55);
  s = await state();
  check('click cat -> love reaction', s.anim === 'love', 'anim=' + s.anim);
  check('click cat -> bubble shows', s.bubble.length > 0, 'bubble="' + s.bubble + '"');
  await shot('qa-01-click-love.png');

  await wait(2400); // let pose clear

  console.log('step 3: stroke');
  // ---------- 3. stroke -> petting ----------
  await pin();
  s = await state();
  await stroke(s.rect);
  s = await state();
  check('stroke cat -> petting + purr', s.anim === 'petting', 'anim=' + s.anim);
  await shot('qa-02-stroke-petting.png');
  await wait(2000);

  console.log('step 4: dblclick');
  // ---------- 4. double click -> jump ----------
  await pin(2.4);
  s = await state();
  const c = center(s.rect);
  await click(c.x, c.y); await wait(80); await click(c.x, c.y);
  await wait(250);
  s = await state();
  check('double click -> jump', s.anim === 'jump' || s.anim === 'fall', 'anim=' + s.anim);
  await shot('qa-03-dblclick-jump.png');

  // wait for landing
  await wait(1600);

  console.log('step 5: carry onto notes');

  const dbg = () => js(`JSON.stringify({carry:__state().carrying,on:__state().on,vy:Math.round(__state().vy||0),anim:__state().anim,x:Math.round(__state().x),y:Math.round(__state().y)})`);
  const notes2 = await rect('#win-notes');
  const notesTop = { x: notes2.x + notes2.w / 2, y: notes2.y - 20 };
  await js(`window.__demo({anim:'idle',hold:6}); undefined;`);
  await wait(150);
  s = await state();
  const from = center(s.rect);
  console.log('DBG start:', await dbg(), 'target', Math.round(notesTop.x), Math.round(notesTop.y));
  await drag(from.x, from.y, notesTop.x, notesTop.y);
  console.log('DBG end-drag:', await dbg());
  await wait(80);
  console.log('DBG +80ms:', await dbg());
  await wait(320);
  console.log('DBG +400ms:', await dbg());
  await wait(1000);
  console.log('DBG +1400ms:', await dbg());
  await require('node:fs').promises.writeFile('screenshots/qa/dbg.json', await dbg());
})().catch((e) => { console.log('FAIL', e); process.exit(1); });
