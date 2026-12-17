// Motion QA: frame-by-frame captures of the animation engine (dissolve, feet glue,
// physics frames, pounce). Usage: xvfb-run -a npx electron scripts/motion-qa.cjs
const { app, BrowserWindow } = require('electron');
const { mkdirSync, writeFileSync } = require('fs');

const OUT = '/home/user/desktop-cat/screenshots/motion';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  await app.whenReady();
  mkdirSync(OUT, { recursive: true });
  const win = new BrowserWindow({ width: 1400, height: 820, show: true });
  await win.loadFile('/home/user/desktop-cat/desktop-cat-preview.html');
  const js = (code) => win.webContents.executeJavaScript(code, true);
  await wait(1800);
  const state = () => js('JSON.stringify(window.__state())').then(JSON.parse);
  const shot = async (name) => {
    const img = await win.webContents.capturePage();
    writeFileSync(`${OUT}/${name}.png`, img.toPNG());
    console.log('shot', name);
  };
  const send = (type, x, y) => win.webContents.sendInputEvent({ type, x: Math.round(x), y: Math.round(y) });

  // 1) walk cycle - 4 frames with dissolve + feet glue
  await js(`window.__demo({x:300, y:222, anim:'walk', hold:3}); undefined;`);
  await js(`window.__state().h = 0; undefined;`); // keep her visible
  await wait(150);
  await js(`window.__demo({anim:'walk', hold:3}); undefined;`);
  for (let i = 0; i < 4; i++) { await shot(`walk-f${i}`); await wait(170); }

  // 2) idle timeline - the soft dissolve beats
  await js(`window.__demo({x:700, y:222, anim:'idle', hold:5}); undefined;`);
  await wait(200);
  await shot('idle-f0');
  await wait(1350); await shot('idle-f1-blend'); // the frame-1 beat
  await wait(250);  await shot('idle-f1');
  await wait(1500); await shot('idle-f3-blend');

  // 3) drop physics - carry high, release, capture the fall + splat
  await js(`window.__demo({x:200, y:120, anim:'drag', hold:0.5}); undefined;`);
  await wait(300);
  await js(`window.__demo({anim:'fall', hold:0}); undefined;`);
  await js(`__state().y=140; undefined;`);
  // release her into a fall via the real physics
  await js(`(()=>{const s=window.__state(); return 0})()`);
  await send('mouseDown', 200, 130); await wait(80);
  await send('mouseMove', 200, 120); await wait(60);
  await send('mouseUp', 200, 120);
  await wait(120); await shot('fall-f0');
  await wait(120); await shot('fall-f1');
  await wait(120); await shot('fall-f2');
  await wait(300); await shot('fall-splat');

  // 4) pounce - wiggle then the leap
  await js(`window.__demo({x:700, y:222, anim:'idle', hold:2}); undefined;`);
  await wait(350);
  await js(`doPounce(1); undefined;`);
  await wait(300); await shot('pounce-wiggle');
  await wait(450); await shot('pounce-leap1');
  await wait(220); await shot('pounce-leap2');
  await wait(350); await shot('pounce-land');

  // 5) run cycle (fast frames)
  await js(`window.__demo({x:300, y:222, anim:'run', hold:2.2}); undefined;`);
  await wait(120);
  for (let i = 0; i < 3; i++) { await shot(`run-f${i}`); await wait(100); }

  console.log('MOTION_DONE');
  await wait(300);
  app.exit(0);
})().catch((e) => { console.error(e); app.exit(1); });
