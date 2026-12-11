import { app, BrowserWindow, protocol, screen } from 'electron';
import { ASSET_PROTOCOL, IPC, PET_WINDOW_HEIGHT, PET_WINDOW_WIDTH } from '../shared/constants';
import { SettingsStore } from '../storage/settings-store';
import { registerAssetProtocol, loadManifest } from './assets';
import { registerIpc } from './ipc';
import { createPetWindow, getPetWindow, persistPetPosition } from './windows/petWindow';
import { createPanelWindow, getPanelWindow } from './windows/controlPanel';
import { createTray, destroyTray } from './tray';
import { clampToNearestDisplay } from './system/displays';
import { setAutostart } from './system/autostart';

const SMOKE = process.argv.includes('--smoke-test');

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

/** Headless smoke test: verifies startup, windows, manifest and preload. */
async function runSmokeTest(settings: SettingsStore): Promise<void> {
  const results: string[] = [];
  try {
    const pet = getPetWindow();
    if (!pet) throw new Error('pet window missing');
    results.push('pet-window:ok');

    const manifest = loadManifest();
    const animCount = Object.keys(manifest.animations).length;
    if (animCount < 20) throw new Error(`manifest too small: ${animCount}`);
    results.push(`manifest:ok(${animCount})`);

    const panel = createPanelWindow();
    results.push('panel-window:ok');

    // verify preload bridge is present in the renderer
    const hasApi = await pet.webContents.executeJavaScript(
      'typeof window.catAPI === "object" && typeof window.catAPI.getSettings === "function"',
    );
    if (!hasApi) throw new Error('preload bridge missing');
    results.push('preload:ok');

    const s = settings.get();
    if (typeof s.petName !== 'string') throw new Error('settings broken');
    results.push('settings:ok');

    const pos = clampToNearestDisplay(-5000, -5000, PET_WINDOW_WIDTH, PET_WINDOW_HEIGHT);
    if (pos.x < 0 && pos.y < 0) throw new Error('display clamp broken');
    results.push('display-clamp:ok');

    panel.close();
    console.log(`SMOKE_OK ${results.join(' ')}`);
  } catch (err) {
    console.error('SMOKE_FAIL', err);
    app.exit(1);
    return;
  }
  app.exit(0);
}
