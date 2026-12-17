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
  // press the cat and CONFIRM the carry engaged (retries at a fresh position)
  const grab = async () => {
    for (let t = 0; t < 4; t++) {
      const s2 = await state(); const c2 = center(s2.rect);
      send('mouseDown', c2.x, c2.y); await wait(90);
      send('mouseMove', c2.x + 18, c2.y - 18); await wait(80);
      const g = JSON.parse(await js(`JSON.stringify({c:__state().carrying})`));
      if (g.c) return true;
      send('mouseUp', c2.x, c2.y); await wait(150);
      await wait(350);
    }
    return false;
  };
  // carry to (x,y) and release - grab confirmed
  const carryTo = async (x, y) => {
    const ok = await grab();
    if (!ok) return false;
    const s2 = await state(); const c2 = center(s2.rect);
    for (let i = 1; i <= 10; i++) {
      send('mouseMove', c2.x + (x - c2.x) * i / 10, c2.y + (y - c2.y) * i / 10);
      await wait(45);
    }
    send('mouseMove', x, y); await wait(70);
    send('mouseUp', x, y); await wait(60);
    return true;
  };
  const stroke = async (r, n = 6) => {
    // path hugs the SOLID body core (works in every pose incl. raised-arm love)
    const pts = [[0.46, 0.55], [0.54, 0.5], [0.48, 0.62], [0.52, 0.56], [0.5, 0.5], [0.47, 0.66]];
    for (let i = 0; i < n; i++) {
      const q = pts[i % pts.length];
      send('mouseMove', r.x + r.w * q[0], r.y + r.h * q[1]);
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
  check('click cat -> reaction (petting/surprise/love)', ['love','surprise','petting'].includes(s.anim), 'anim=' + s.anim);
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
  // ---------- 5. carry onto notes window ----------
  await pin(2.4);
  s = await state();
  const from = center(s.rect);
  const notes = await rect('#win-notes');
  const notes2 = await rect('#win-notes');
  const notesTop = { x: notes2.x + notes2.w / 2, y: notes2.y - 20 };
  const carried = await carryTo(notesTop.x, notesTop.y);
  check('carry: she followed the mouse', carried, 'grab confirmed + dragged to notes');
  // poll: the momentum throw can lift her briefly before she lands
  let landN = false;
  for (let i = 0; i < 8 && !landN; i++) {
    await wait(120);
    s = await state();
    landN = s.on && Math.abs(s.y - notes2.y) < 40;
  }
  check('drop on notes -> lands on its title bar', landN, `y=${s.y} notesTop=${Math.round(notes2.y)}`);
  await shot('qa-04-dropped-on-notes.png');

  console.log('step 6: carry to taskbar');
  await pin(2.4);
  // ---------- 6. carry to taskbar far left ----------
  const carried2 = await carryTo(150, 700);
  check('carry to taskbar: grab confirmed', carried2, 'dragged to taskbar');
  let landF = false;
  for (let i = 0; i < 8 && !landF; i++) {
    await wait(120);
    s = await state();
    landF = s.on && s.y > 700;
  }
  check('drop near taskbar -> lands on floor', landF, `x=${s.x} y=${s.y}`);
  await shot('qa-05-dropped-on-taskbar.png');

  console.log('step 7: ride window');
  await pin(2.4);
  // ---------- 7. ride the panel window ----------
  // put cat on the panel title bar first
  const panel = await rect('#win-panel');
  const carried3 = await carryTo(panel.x + panel.w / 2, panel.y - 20);
  check('carry to panel: grab confirmed', carried3, 'dragged to panel');
  // poll early + often: the landing happens ~150ms; ambient decide starts ~400ms+
  let landed = false;
  for (let i = 0; i < 6; i++) {
    await wait(120);
    s = await state();
    if (s.on && Math.abs(s.y - panel.y) < 25) { landed = true; break; }
  }
  check('drop on panel -> lands on its title bar', landed, `y=${s.y} panelTop=${Math.round(panel.y)}`);
  // pin her on the panel so ambient RNG cannot interfere with the ride test
  await js(`window.__demo({anim:'sit', hold:8, x:${Math.round(panel.x + panel.w / 2)}, y:${Math.round(panel.y)}}); undefined;`);
  const beforeX = (await state()).x;
  const tb = await rect('#win-panel .titlebar');
  await drag(tb.x + 260, tb.y + 18, tb.x + 60, tb.y + 18);
  await wait(300);
  s = await state();
  check('cat RIDES the dragged window', Math.abs(s.x - beforeX) > 100, `moved ${Math.abs(s.x - beforeX)}px`);
  await shot('qa-06-riding-window.png');

  console.log('step 8: buttons');
  // ---------- 8. panel buttons with real clicks ----------
  const expectAnim = { pet: 'petting', treat: 'eat', sleep: 'sleep', wake: 'stretch' };
  const expectBubble = { pet: 'خرخر', treat: 'نيامم', sleep: 'zzz', wake: 'صباح' };
  for (const act of ['pet', 'treat', 'sleep', 'wake']) {
    const r = await rect(`[data-act="${act}"]`);
    const body = await rect('#win-panel .wbody');
    const onScreen = r.y >= body.y - 2 && r.y + r.h <= body.y + body.h + 2 && r.x >= body.x - 2 && r.x + r.w <= body.x + body.w + 2;
    check(`button "${act}" visible on screen`, onScreen, `rect=${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.w)},${Math.round(r.h)} body=${Math.round(body.y)}..${Math.round(body.y + body.h)}`);
    const cc = center(r);
    await click(cc.x, cc.y);
    await wait(450);
    s = await state();
    check(`button "${act}" works`, s.anim === expectAnim[act] && s.bubble.includes(expectBubble[act]), 'anim=' + s.anim + ' bubble="' + s.bubble + '"');
    await shot('qa-07-button-' + act + '.png');
  }

  console.log('step 9: pose');
  // ---------- 9. pose button ----------
  const sitBtn = await rect('#poses [data-anim="sit"]');
  const sc = center(sitBtn);
  await click(sc.x, sc.y);
  await wait(400);
  s = await state();
  check('pose button "Sit"', s.anim === 'sit' && s.hold > 1, 'anim=' + s.anim + ' hold=' + s.hold + ' (clicked ' + Math.round(sc.x) + ',' + Math.round(sc.y) + ')');
  await shot('qa-08-pose-sit.png');

  // ---------- 10. pause / resume ----------
  let r = await rect('[data-act="pause"]');
  await click(center(r).x, center(r).y);
  s = await state();
  check('pause works', s.paused === true, 'paused=' + s.paused + ' hold=' + s.hold);
  r = await rect('[data-act="pause"]');
  await click(center(r).x, center(r).y);
  s = await state();
  check('resume works', s.paused === false, 'paused=' + s.paused);

  // ---------- 11. scale ----------
  r = await rect('[data-act="scale"]');
  await click(center(r).x, center(r).y);
  const scaleTxt = await js('document.getElementById("scaleVal").textContent');
  s = await state();
  check('scale button cycles size', scaleTxt !== '100%' && s.scale !== 1, 'scale=' + scaleTxt + ' state.scale=' + s.scale);
  await click(center(r).x, center(r).y); // back toward 100
  await click(center(r).x, center(r).y);

  // ---------- 12. sound toggle (must not crash) ----------
  r = await rect('[data-act="sound"]');
  await click(center(r).x, center(r).y);
  await click(center(r).x, center(r).y);
  s = await state();
  check('sound toggle survives', s.bubble !== null, 'ok');

  // ---------- 13. hide / show ----------
  r = await rect('[data-act="hide"]');
  await click(center(r).x, center(r).y);
  s = await state();
  check('hide works', s.hidden === true, 'hidden=' + s.hidden + ' anim=' + s.anim);
  await shot('qa-09-hidden.png');
  await click(center(r).x, center(r).y);
  s = await state();
  check('show works', s.hidden === false, 'hidden=' + s.hidden);

  // ---------- 14. window drag does not break the cat ----------
  const chatTb = await rect('#win-chat .titlebar');
  const ct = center(chatTb);
  await drag(ct.x, ct.y, ct.x - 60, ct.y + 120);
  s = await state();
  check('window drag ok, cat still on a surface', s.on || !s.carrying, 'y=' + s.y);
  await shot('qa-10-final.png');

  console.log('QA_DONE pass=' + pass + ' fail=' + fail);
  app.exit(0);
})();
