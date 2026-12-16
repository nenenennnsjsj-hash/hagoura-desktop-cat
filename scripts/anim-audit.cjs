/** Animation audit: burst-capture walk / jump / bubble sequences for visual review. */
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  await app.whenReady();
  const win = new BrowserWindow({ width: 1400, height: 820, show: true });
  await win.loadFile('/home/user/desktop-cat/desktop-cat-preview.html');
  const js = (c) => win.webContents.executeJavaScript(c, true);
  await wait(1800);
  const dir = '/home/user/desktop-cat/screenshots/anim';
  fs.mkdirSync(dir, { recursive: true });

  const shot = async (name) => {
    await wait(20);
    const img = await win.webContents.capturePage();
    fs.writeFileSync(path.join(dir, name), img.toPNG());
    console.log('shot', name);
  };

  // ---- 1. walk burst: frames + easing + bob ----
  await js(`window.__demo({anim:'walk', x:220, y:753, targetX:1180, speed:230, hold:0}); undefined;`);
  await wait(120);
  for (let i = 0; i < 6; i++) { await shot(`walk-${i}.png`); await wait(105); }

  // ---- 2. jump burst: real dblclick -> arc + squash + dust ----
  await js(`window.__demo({anim:'idle', x:700, y:753, hold:3}); undefined;`);
  await wait(500);
  const r = await js(`JSON.stringify(window.__state().rect)`).then(JSON.parse);
  const cx = Math.round(r.x + r.w / 2), cy = Math.round(r.y + r.h / 2);
  win.webContents.sendInputEvent({ type: 'mouseMove', x: cx, y: cy }); await wait(120);
  win.webContents.sendInputEvent({ type: 'mouseMove', x: cx, y: cy }); await wait(60);
  win.webContents.sendInputEvent({ type: 'mouseDown', x: cx, y: cy, button: 'left', clickCount: 1 }); await wait(45);
  win.webContents.sendInputEvent({ type: 'mouseUp', x: cx, y: cy, button: 'left', clickCount: 1 }); await wait(75);
  win.webContents.sendInputEvent({ type: 'mouseDown', x: cx, y: cy, button: 'left', clickCount: 2 }); await wait(45);
  win.webContents.sendInputEvent({ type: 'mouseUp', x: cx, y: cy, button: 'left', clickCount: 2 });
  for (let i = 0; i < 7; i++) { await shot(`jump-${i}.png`); await wait(85); }

  // ---- 3. bubble pop ----
  await js(`window.__demo({anim:'idle', x:700, y:753, hold:3}); undefined;`);
  await wait(400);
  const r2 = await js(`JSON.stringify(window.__state().rect)`).then(JSON.parse);
  const bx = Math.round(r2.x + r2.w / 2), by = Math.round(r2.y + r2.h / 2);
  win.webContents.sendInputEvent({ type: 'mouseMove', x: bx, y: by }); await wait(120);
  win.webContents.sendInputEvent({ type: 'mouseDown', x: bx, y: by, button: 'left', clickCount: 1 }); await wait(45);
  win.webContents.sendInputEvent({ type: 'mouseUp', x: bx, y: by, button: 'left', clickCount: 1 });
  for (let i = 0; i < 3; i++) { await shot(`bubble-${i}.png`); await wait(75); }

  // ---- 4. turn-around burst: flip through zero while walking ----
  await js(`window.__demo({anim:'walk', x:400, y:753, targetX:1000, speed:220, hold:0}); undefined;`);
  await wait(420);
  await js(`window.__demo({anim:'walk', y:753, targetX:300, speed:220, hold:0}); undefined;`);
  for (let i = 0; i < 5; i++) { await shot(`turn-${i}.png`); await wait(90); }

  console.log('AUDIT_OK');
  app.exit(0);
})();
