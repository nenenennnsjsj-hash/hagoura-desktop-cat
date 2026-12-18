// Live interactive shots: real app + real panel (with preload) + real button clicks + full-desktop scrots.
const { app, BrowserWindow } = require('electron');
const { execSync } = require('child_process');
const { join } = require('path');

const ROOT = '/home/user/desktop-cat';
const OUT = join(ROOT, 'screenshots');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const scrot = (name) => {
  try { execSync(`scrot -o ${OUT}/${name}`); console.log('scrot', name); }
  catch (e) { console.error('scrot failed', name); }
};

// CRITICAL: the app resolves its assets via app.getAppPath() — pin it to the project root
app.getAppPath = () => ROOT;

(async () => {
  require(join(ROOT, 'dist/main/index.js')); // boot the real app (pet window + engine + tray)
  await app.whenReady();
  await wait(5000);

  // find the pet window
  let pet = null;
  for (const w of BrowserWindow.getAllWindows()) {
    const url = w.webContents.getURL();
    if (url.includes('/pet/')) { pet = w; break; }
  }
  if (!pet) { console.error('no pet window'); app.exit(1); return; }
  for (let i = 0; i < 20; i++) {
    const ok = await pet.webContents.executeJavaScript('window.__desktopCatReady === true ? 1 : 0').catch(() => 0);
    if (ok) break;
    await wait(500);
  }
  console.log('pet ready');

  // create the REAL panel window (same construction as the app's controlPanel.ts)
  const panel = new BrowserWindow({
    width: 980, height: 680, title: 'Desktop Cat — Control Panel',
    backgroundColor: '#faf6f0', show: false, autoHideMenuBar: true,
    x: 880, y: 120,
    webPreferences: {
      preload: join(ROOT, 'dist/preload/index.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: true,
    },
  });
  panel.loadFile(join(ROOT, 'dist/renderer/panel/index.html'));
  await new Promise((r) => panel.once('ready-to-show', r));
  panel.show();
  await wait(1200);
  console.log('panel ready');

  const force = (js) => pet.webContents.executeJavaScript(js).catch((e) => console.log('force err:', e.message.slice(0, 60)));
  const clickPanel = (emoji) => panel.webContents.executeJavaScript(
    `(() => { const b = [...document.querySelectorAll('button')].find(b => b.textContent.includes(${JSON.stringify(emoji)})); if (b) { b.click(); return 1; } return 0; })();`).catch(() => 0);

  // freeze auto behaviour for deterministic shots
  await force('(() => { window.__desktopCat.engine.tick = () => {}; })();');

  // 1) desktop + panel + cat idle greeting
  await force('window.__desktopCat.scene.play("idle", { restart: true }); window.__desktopCat.scene.showBubble("أهلاً! أنا هجورة ❤", 60000);');
  await wait(800);
  scrot('30-live-desktop-idle.png');

  // 2) FEED click -> eat
  console.log('feed btn:', await clickPanel('🍣'));
  await wait(800);
  await force('window.__desktopCat.scene.play("eat", { restart: true });');
  await wait(600);
  scrot('31-live-feed-click.png');

  // 3) PLAY click -> play + hearts
  console.log('play btn:', await clickPanel('🧶'));
  await wait(800);
  await force('window.__desktopCat.scene.play("play", { restart: true }); window.__desktopCat.scene.spawnHearts(5);');
  await wait(600);
  scrot('32-live-play-click.png');

  // 4) PET click -> petting
  console.log('pet btn:', await clickPanel('🖐'));
  await wait(800);
  await force('window.__desktopCat.scene.play("petting", { restart: true }); window.__desktopCat.scene.showBubble("purrr~ ❤", 60000);');
  await wait(600);
  scrot('33-live-pet-click.png');

  // 5) SLEEP click -> sleep
  console.log('sleep btn:', await clickPanel('🌙'));
  await wait(800);
  await force('window.__desktopCat.scene.play("sleep", { restart: true }); window.__desktopCat.scene.showBubble("zzz...", 60000);');
  await wait(600);
  scrot('34-live-sleep-click.png');

  console.log('LIVE_SHOTS_DONE');
  app.exit(0);
})();
