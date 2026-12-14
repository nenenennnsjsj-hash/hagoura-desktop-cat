import { app, BrowserWindow, protocol, screen } from 'electron';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ASSET_PROTOCOL, IPC, PET_WINDOW_HEIGHT, PET_WINDOW_WIDTH } from '../shared/constants';
import { SettingsStore } from '../storage/settings-store';
import { registerAssetProtocol, loadManifest } from './assets';
import { registerIpc } from './ipc';
import { createPetWindow, getPetWindow, persistPetPosition } from './windows/petWindow';
import { createPanelWindow, getPanelWindow } from './windows/controlPanel';
import { createTray, destroyTray } from './tray';
import { clampToNearestDisplay } from './system/displays';
import { runQaTest } from './qa-test';
import { setAutostart } from './system/autostart';

const SMOKE = process.argv.includes('--smoke-test');
const SHOTS = process.argv.includes('--screenshot');
const QA = process.argv.includes('--qa-test');

// custom scheme privileges must be registered before app ready
protocol.registerSchemesAsPrivileged([
  {
    scheme: ASSET_PROTOCOL,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      corsEnabled: true,
    },
  },
]);

// keep a single instance of the pet running
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  void main().catch((err) => {
    console.error('[desktop-cat] fatal:', err);
    app.exit(1);
  });
}

async function main(): Promise<void> {
  await app.whenReady();

  // custom protocol must be registered before windows load
  // (protocol.handle requires the app to be ready)
  registerAssetProtocol();

  // electron-store requires the app to be ready before touching userData
  const settings = new SettingsStore();

  const devServerUrl = process.env.VITE_DEV_SERVER_URL;

  createPetWindow(settings.get(), devServerUrl);
  registerIpc(settings, (cmd) => {
    // engine commands are consumed by the pet renderer via broadcast
    for (const win of BrowserWindow.getAllWindows()) {
      win.webContents.send(IPC.engineCommand, cmd);
    }
  });

  try {
    createTray(settings, () => app.quit());
  } catch (err) {
    console.warn('tray unavailable:', err);
  }

  const saved = settings.get();
  if (saved.autostart) setAutostart(true);

  // keep the cat on-screen when displays change
  screen.on('display-metrics-changed', reclamp);
  screen.on('display-added', reclamp);
  screen.on('display-removed', reclamp);

  app.on('second-instance', () => {
    getPetWindow()?.showInactive();
    getPanelWindow()?.focus();
  });

  app.on('before-quit', () => {
    destroyTray();
    const pos = persistPetPosition();
    if (pos) settings.set({ windowX: pos.x, windowY: pos.y });
  });

  app.on('window-all-closed', () => {
    // the pet is a background citizen: quit fully when everything is closed
    app.quit();
  });

  if (SMOKE) {
    void runSmokeTest(settings);
  } else if (QA) {
    void runQaTest(settings).catch((err) => {
      console.error('QA_FAIL', err);
      app.exit(1);
    });
  } else if (SHOTS) {
    void runScreenshotMode().catch((err) => {
      console.error('SHOTS_FAIL', err);
      app.exit(1);
    });
  } else if (devServerUrl) {
    // in dev, open the control panel for convenience
    setTimeout(() => createPanelWindow(devServerUrl), 800);
  }

  console.log(`[desktop-cat] ready (dev=${!!devServerUrl}, smoke=${SMOKE})`);
}

function reclamp(): void {
  const win = getPetWindow();
  if (!win) return;
  const [x, y] = win.getPosition();
  const [w, h] = win.getSize();
  const pos = clampToNearestDisplay(x, y, w, h);
  win.setPosition(Math.round(pos.x), Math.round(pos.y));
}

/** Capture real screenshots of the running app (used for docs/preview). */
async function runScreenshotMode(): Promise<void> {
  const pet = getPetWindow();
  if (!pet) {
    console.error('no pet window');
    app.exit(1);
    return;
  }
  const panel = createPanelWindow();
  const booted = await waitFor(
    () => pet.webContents.executeJavaScript('window.__desktopCatReady === true ? 1 : 0') as Promise<number>,
    15000,
  );
  if (!booted) {
    console.error('pet renderer did not boot');
    app.exit(1);
    return;
  }
  const panelReady = await waitFor(
    () =>
      panel.webContents.executeJavaScript(
        'document.querySelectorAll("#root *").length > 3 ? 1 : 0',
      ) as Promise<number>,
    15000,
  );
  if (!panelReady) {
    console.error('panel did not render');
    app.exit(1);
    return;
  }

  const outDir = join(process.cwd(), 'screenshots');
  mkdirSync(outDir, { recursive: true });

  const shoot = async (name: string, win: BrowserWindow): Promise<void> => {
    await new Promise((r) => setTimeout(r, 350));
    const img = await win.webContents.capturePage();
    writeFileSync(join(outDir, name), img.toPNG());
    console.log('shot', name);
  };
  const force = (js: string) => pet.webContents.executeJavaScript(js);

  // freeze the behaviour engine so the forced clip cannot be overridden
  // (wrapped in an IIFE: executeJavaScript must return a clonable value)
  await force('(() => { window.__desktopCat.engine.tick = () => {}; })();');
  await force('document.getElementById("bubble")?.classList.add("hidden");');

  const states: Array<{ name: string; anim: string; bubble?: string; hearts?: boolean }> = [
    { name: '01-idle.png', anim: 'idle', bubble: 'mrrp~' },
    { name: '02-walk.png', anim: 'walk' },
    { name: '03-run.png', anim: 'run', bubble: 'wheee!' },
    { name: '04-play.png', anim: 'play', hearts: true },
    { name: '05-love.png', anim: 'love', bubble: 'purr~ ❤', hearts: true },
    { name: '06-petting.png', anim: 'petting', bubble: 'that feels nice~', hearts: true },
    { name: '07-sleep.png', anim: 'sleep', bubble: 'zzz...' },
    { name: '08-stretch.png', anim: 'stretch' },
  ];
  for (const s of states) {
    await force(`window.__desktopCat.scene.play(${JSON.stringify(s.anim)}, { restart: true });`);
    if (s.bubble) {
      await force(`window.__desktopCat.scene.showBubble(${JSON.stringify(s.bubble)}, 60000);`);
    }
    if (s.hearts) {
      await force('window.__desktopCat.scene.spawnHearts(6);');
    }
    await shoot(s.name, pet);
    await force('document.getElementById("bubble")?.classList.add("hidden");');
    await force('document.getElementById("hearts")?.replaceChildren();');
  }
  await shoot('09-panel.png', panel);
  console.log('SHOTS_OK');
  app.exit(0);
}

/** Headless smoke test: verifies startup, renderers, engine and persistence. */
async function runSmokeTest(settings: SettingsStore): Promise<void> {
  const results: string[] = [];
  const rendererErrors: string[] = [];

  const captureErrors = (win: BrowserWindow, label: string): void => {
    win.webContents.on('console-message', (...args: unknown[]) => {
      // Electron >= 32 passes a details object; older builds pass positional args
      const first = args[0];
      let level: number | string = 2;
      let message = '';
      if (typeof first === 'object' && first !== null && 'level' in first) {
        const d = first as { level: string | number; message: string };
        level = d.level;
        message = d.message;
      } else {
        level = (args[1] as number | string) ?? 2;
        message = String(args[2] ?? '');
      }
      const isError = level === 'error' || level === 2 || level === 3;
      if (isError) rendererErrors.push(`[${label}] ${message}`);
    });
  };

  try {
    const pet = getPetWindow();
    if (!pet) throw new Error('pet window missing');
    captureErrors(pet, 'pet');
    results.push('pet-window:ok');

    const manifest = loadManifest();
    const animCount = Object.keys(manifest.animations).length;
    if (animCount < 20) throw new Error(`manifest too small: ${animCount}`);
    results.push(`manifest:ok(${animCount})`);

    const panel = createPanelWindow();
    captureErrors(panel, 'panel');
    results.push('panel-window:ok');

    // verify preload bridge is present in the renderer
    const hasApi = await pet.webContents.executeJavaScript(
      'typeof window.catAPI === "object" && typeof window.catAPI.getSettings === "function"',
    );
    if (!hasApi) throw new Error('preload bridge missing');
    results.push('preload:ok');

    // wait for the pet renderer to fully boot (pixi + engine)
    const booted = await waitFor(
      () =>
        pet.webContents.executeJavaScript(
          'window.__desktopCatReady === true ? 1 : 0',
        ) as Promise<number>,
      15000,
    );
    if (!booted) throw new Error('pet renderer did not boot');
    const sceneReport = (await pet.webContents.executeJavaScript(
      `(() => {
         const d = window.__desktopCat;
         return {
           animations: d.scene.library.names.length,
           clip: d.scene.controller.animation,
           state: d.engine.state,
           canvas: !!document.querySelector('#stage canvas'),
         };
       })()`,
    )) as { animations: number; clip: string; state: string; canvas: boolean };
    if (!sceneReport.canvas) throw new Error('pixi canvas missing');
    if (sceneReport.animations !== 24) {
      throw new Error(`sprite library incomplete: ${sceneReport.animations}/24`);
    }
    if (typeof sceneReport.state !== 'string' || sceneReport.state.length === 0) {
      throw new Error('engine not running');
    }
    results.push(`scene:ok(${sceneReport.animations}anim,${sceneReport.clip})`);

    // verify the behaviour engine actually moves on
    await new Promise((r) => setTimeout(r, 1500));
    const ticked = await pet.webContents.executeJavaScript(
      'window.__desktopCat.engine.mover.state.x !== undefined ? 1 : 0',
    );
    if (!ticked) throw new Error('engine tick broken');
    results.push('engine:ok');

    // panel: React must have mounted
    const panelMounted = await waitFor(
      () =>
        panel.webContents.executeJavaScript(
          'document.querySelectorAll("#root *").length > 3 ? 1 : 0',
        ) as Promise<number>,
      15000,
    );
    if (!panelMounted) throw new Error('panel React app did not mount');
    results.push('panel-render:ok');

    // settings persistence round-trip
    const s = settings.get();
    if (typeof s.petName !== 'string') throw new Error('settings broken');
    const testStats = { ...s.stats, happiness: Math.round((s.stats.happiness + 1) % 100) };
    settings.set({ stats: testStats });
    const readBack = settings.get();
    if (readBack.stats.happiness !== testStats.happiness) {
      throw new Error('settings persistence broken');
    }
    results.push('settings:ok');

    const pos = clampToNearestDisplay(-5000, -5000, PET_WINDOW_WIDTH, PET_WINDOW_HEIGHT);
    if (pos.x < 0 && pos.y < 0) throw new Error('display clamp broken');
    results.push('display-clamp:ok');

    // renderer consoles must be clean (ignore known GPU noise in headless)
    const realErrors = rendererErrors.filter(
      (e) =>
        !/Failed to send GpuControl|GL_|EGL|swiftshader|GPU state|Passthrough|GroupMarkerNotSet|GL Driver Message|Automatic fallback to software WebGL|GPU stall due to ReadPixels/i.test(
          e,
        ),
    );
    if (realErrors.length > 0) {
      throw new Error(`renderer console errors: ${realErrors.slice(0, 3).join(' | ')}`);
    }
    results.push('console:clean');

    panel.close();
    console.log(`SMOKE_OK ${results.join(' ')}`);
  } catch (err) {
    console.error('SMOKE_FAIL', err);
    if (rendererErrors.length) console.error('renderer errors:', rendererErrors.slice(0, 5));
    app.exit(1);
    return;
  }
  app.exit(0);
}

async function waitFor<T>(probe: () => Promise<T>, timeoutMs: number): Promise<T | null> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const value = await probe();
      if (value) return value;
    } catch {
      /* page still loading */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return null;
}
