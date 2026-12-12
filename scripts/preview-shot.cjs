const { app, BrowserWindow } = require('electron');
const { writeFileSync } = require('fs');
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1400, height: 820, show: true });
  await win.loadFile('/home/user/desktop-cat/desktop-cat-preview.html');
  await new Promise((r) => setTimeout(r, 4000));
  const img = await win.webContents.capturePage();
  writeFileSync('/home/user/desktop-cat/screenshots/11-preview-page.png', img.toPNG());
  console.log('PREVIEW_SHOT_OK');
  app.exit(0);
});
