const { app, BrowserWindow } = require('electron');
const { writeFileSync } = require('fs');

(async () => {
  await app.whenReady();
  const win = new BrowserWindow({ width: 1400, height: 820, show: true });
  await win.loadFile('/home/user/desktop-cat/desktop-cat-preview.html');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const js = (code) => win.webContents.executeJavaScript(code, true);
  const shoot = async (name) => {
    await wait(650);
    const st = await win.webContents.executeJavaScript(
      `document.getElementById('bubble').textContent + ' @' + document.getElementById('bubble').style.left`, true);
    console.log('state before', name, '=>', st);
    const img = await win.webContents.capturePage();
    writeFileSync('/home/user/desktop-cat/screenshots/' + name, img.toPNG());
    console.log('shot', name);
  };

  await wait(1500);

  // 01: idle on the taskbar, greeting bubble
  await js(`window.__demo({anim:'idle', x:690, bubble:'أهلاً! أنا هجورة ❤'}); undefined;`);
  await shoot('17-preview-01-idle.png');

  // 02: petting ON the browser window title bar (between windows) + hearts
  await js(`document.querySelector('[data-act="pet"]').click(); window.__demoOn('win-browser', {anim:'petting', x:260, hearts:6}); undefined;`);
  await shoot('17-preview-02-petting.png');

  // 03: sleeping on the taskbar + zzz bubble
  await js(`document.querySelector('[data-act="sleep"]').click(); window.__demo({anim:'sleep', x:1120, bubble:'zzz...'}); undefined;`);
  await shoot('17-preview-03-sleep.png');

  // 04: playing - running across the desktop
  await js(`document.querySelector('[data-act="play"]').click(); window.__demo({anim:'run', x:520, targetX:1050, speed:215, hearts:3}); undefined;`);
  await shoot('17-preview-04-play.png');

  // 05: call -> surprise on the notes window (jumped between windows)
  await js(`document.querySelector('[data-act="call"]').click(); window.__demoOn('win-notes', {anim:'surprise', bubble:'نعم؟ أنا هنا! ❤', hearts:4}); undefined;`);
  await shoot('17-preview-05-call.png');

  // 06: sitting ON the control panel window title bar - free on the desktop
  await js(`window.__demoOn('win-panel', {anim:'sit', x:1010, bubble:'قعدت فوق النافذة! 😺'}); undefined;`);
  await shoot('17-preview-06-on-windows.png');

  // 07: being carried mid-air between windows (interactive drag)
  await js(`window.__demo({anim:'drag', x:660, y:330, air:true, bubble:'شيليني! wheee~ 🐾', hearts:3}); undefined;`);
  await shoot('17-preview-07-carry.png');

  console.log('PREVIEW_SHOTS_OK');
  app.exit(0);
})();
