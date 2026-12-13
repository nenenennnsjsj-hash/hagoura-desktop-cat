const { app, BrowserWindow } = require('electron');
const { writeFileSync } = require('fs');

(async () => {
  await app.whenReady();
  const win = new BrowserWindow({ width: 1400, height: 820, show: true });
  await win.loadFile('/home/user/desktop-cat/desktop-cat-preview.html');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const shoot = async (name) => {
    await wait(750);
    const img = await win.webContents.capturePage();
    writeFileSync('/home/user/desktop-cat/screenshots/' + name, img.toPNG());
    console.log('shot', name);
  };

  await wait(1800);
  await shoot('17-preview-01-idle.png');

  // pet the cat -> hearts + bubble
  await win.webContents.executeJavaScript(`document.querySelector('[data-act="pet"]').click()`);
  await shoot('17-preview-02-petting.png');

  // let it sleep
  await win.webContents.executeJavaScript(`document.querySelector('[data-act="sleep"]').click()`);
  await shoot('17-preview-03-sleep.png');

  // play together
  await win.webContents.executeJavaScript(`document.querySelector('[data-act="play"]').click()`);
  await shoot('17-preview-04-play.png');

  // call the cat -> surprise + hearts
  await win.webContents.executeJavaScript(`document.querySelector('[data-act="call"]').click()`);
  await shoot('17-preview-05-call.png');

  console.log('PREVIEW_SHOTS_OK');
  app.exit(0);
})();
