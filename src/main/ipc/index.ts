import { ipcMain, BrowserWindow, screen } from 'electron';
import { IPC, PET_WINDOW_HEIGHT, PET_WINDOW_WIDTH } from '../../shared/constants';
import {
  engineCommandSchema,
  hoverSchema,
  settingsPatchSchema,
  windowDeltaSchema,
  windowMoveSchema,
} from '../../shared/schemas';
import type { AppSettings, CatAPI } from '../../shared/types';
import type { SettingsStore } from '../../storage/settings-store';
import { loadManifest } from '../assets';
import { listDisplays } from '../system/displays';
import {
  getPetWindow,
  movePetWindowBy,
  movePetWindowTo,
  persistPetPosition,
} from '../windows/petWindow';
import { createPanelWindow } from '../windows/controlPanel';
import { setAutostart } from '../system/autostart';

type EngineCommandSink = (command: unknown) => void;

/**
 * Registers every IPC handler. Payloads are validated with zod; unknown
 * channels are simply never registered, so the whitelist is enforced by type.
 */
export function registerIpc(settings: SettingsStore, onEngineCommand: EngineCommandSink): void {
  const broadcast = (s: AppSettings) => {
    for (const win of BrowserWindow.getAllWindows()) {
      win.webContents.send(IPC.settingsChanged, s);
    }
  };

  ipcMain.handle(IPC.settingsGet, () => settings.get());

  ipcMain.handle(IPC.settingsSet, (_e, raw) => {
    const patch = settingsPatchSchema.parse(raw);

    if (patch.autostart !== undefined) {
      setAutostart(patch.autostart);
    }
    if (patch.alwaysOnTop !== undefined) {
      getPetWindow()?.setAlwaysOnTop(!!patch.alwaysOnTop, 'screen-saver');
    }

    // resize the pet window when scale changes, keeping its bottom edge fixed
    if (patch.scale !== undefined) {
      const win = getPetWindow();
      if (win) {
        const before = settings.get();
        const [x, y] = win.getPosition();
        const [, oldH] = win.getSize();
        const w = Math.round(PET_WINDOW_WIDTH * patch.scale);
        const h = Math.round(PET_WINDOW_HEIGHT * patch.scale);
        win.setSize(w, h);
        win.setPosition(Math.round(x), Math.round(y + oldH - h));
        void before;
      }
    }

    // null position = snap back to the default corner
    if (patch.windowX === null && patch.windowY === null) {
      const win = getPetWindow();
      if (win) {
        const [w, h] = win.getSize();
        const wa = screen.getPrimaryDisplay().workArea;
        movePetWindowTo(wa.x + wa.width - w - 40, wa.y + wa.height - h - 24);
      }
    }

    const next = settings.set(patch);
    broadcast(next);
    return next;
  });

  ipcMain.handle(IPC.settingsReset, () => {
    const next = settings.reset();
    broadcast(next);
    return next;
  });

  ipcMain.handle(IPC.manifestGet, () => loadManifest());

  ipcMain.handle(IPC.displaysGet, () => listDisplays());

  ipcMain.handle(IPC.windowMoveTo, (_e, raw) => {
    const { x, y } = windowMoveSchema.parse(raw);
    return movePetWindowTo(x, y);
  });

  ipcMain.handle(IPC.windowMoveBy, (_e, raw) => {
    const { dx, dy } = windowDeltaSchema.parse(raw);
    return movePetWindowBy(dx, dy);
  });

  ipcMain.handle(IPC.windowSetIgnoreMouse, (_e, raw) => {
    const { ignore } = { ignore: typeof raw === 'boolean' ? raw : undefined };
    if (typeof ignore !== 'boolean') throw new Error('invalid payload');
    const win = getPetWindow();
    win?.setIgnoreMouseEvents(ignore, { forward: true });
  });

  ipcMain.handle(IPC.windowReportHover, (_e, raw) => {
    const { overCat } = hoverSchema.parse(raw);
    const win = getPetWindow();
    if (!win) return;
    const clickThrough = settings.get().clickThrough;
    if (clickThrough) {
      // allow interaction while hovering the cat, click-through elsewhere
      win.setIgnoreMouseEvents(!overCat, { forward: true });
    }
  });

  ipcMain.handle(IPC.windowOpenPanel, () => {
    createPanelWindow(process.env.VITE_DEV_SERVER_URL);
  });

  ipcMain.handle(IPC.windowHidePet, () => {
    const next = settings.set({ visible: false });
    getPetWindow()?.hide();
    broadcast(next);
  });

  ipcMain.handle(IPC.windowShowPet, () => {
    const next = settings.set({ visible: true });
    getPetWindow()?.showInactive();
    broadcast(next);
  });

  ipcMain.handle(IPC.appQuit, () => {
    const pos = persistPetPosition();
    if (pos) settings.set({ windowX: pos.x, windowY: pos.y });
    BrowserWindow.getAllWindows().forEach((w) => w.close());
  });

  ipcMain.handle(IPC.engineCommand, (_e, raw) => {
    const cmd = engineCommandSchema.parse(raw);
    onEngineCommand(cmd);
    return true;
  });

  ipcMain.handle(IPC.engineStats, () => null);
}

/** Extracted helper so tests can validate the settings patch shape directly. */
export const validateSettingsPatch = settingsPatchSchema.parse;

export type { CatAPI };
