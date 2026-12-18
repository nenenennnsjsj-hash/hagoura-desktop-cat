const { app, BrowserWindow } = require('electron');
const { writeFileSync } = require('fs');
(async () => {
  await app.whenReady();
  const win = new BrowserWindow({ width: 1400, height: 820, show: true });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  await win.loadFile('/tmp/site-staging/index.html');
  await wait(3500);
  writeFileSync('/home/user/desktop-cat/screenshots/18-site-landing.png', (await win.webContents.capturePage()).toPNG());
  console.log('shot landing');
  await win.loadFile('/home/user/desktop-cat/desktop-cat-preview.html');
  await wait(4500);
  writeFileSync('/home/user/desktop-cat/screenshots/19-site-preview-live.png', (await win.webContents.capturePage()).toPNG());
  console.log('shot live preview');
  app.exit(0);
})();
