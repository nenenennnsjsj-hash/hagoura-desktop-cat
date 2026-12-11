import { Tray, Menu, app, nativeImage } from 'electron';
import { join } from 'node:path';
import { getPetWindow, persistPetPosition } from './windows/petWindow';
import { createPanelWindow } from './windows/controlPanel';
import type { SettingsStore } from '../storage/settings-store';

let tray: Tray | null = null;

export function createTray(settings: SettingsStore, onQuit: () => void): Tray {
  const icon = nativeImage.createFromPath(join(app.getAppPath(), 'assets/cat/icons/icon_64.png'));
  tray = new Tray(icon.resize({ width: 20, height: 20 }));
  tray.setToolTip('Desktop Cat');

  const rebuild = () => {
    const s = settings.get();
    const menu = Menu.buildFromTemplate([
      {
        label: s.visible ? 'Hide cat' : 'Show cat',
        click: () => {
          const win = getPetWindow();
          if (!win) return;
          const next = settings.set({ visible: !s.visible });
          if (next.visible) win.showInactive();
          else win.hide();
        },
      },
      {
        label: s.paused ? 'Resume' : 'Pause',
        click: () => {
          settings.set({ paused: !s.paused });
          rebuild();
        },
      },
      { type: 'separator' },
      {
        label: 'Control panel…',
        click: () => createPanelWindow(process.env.VITE_DEV_SERVER_URL),
      },
      { type: 'separator' },
      {
        label: 'Quit',
        click: () => {
          const pos = persistPetPosition();
          if (pos) settings.set({ windowX: pos.x, windowY: pos.y });
          onQuit();
        },
      },
    ]);
    tray?.setContextMenu(menu);
  };

  rebuild();
  tray.on('double-click', () => createPanelWindow(process.env.VITE_DEV_SERVER_URL));
  return tray;
}

export function destroyTray(): void {
  tray?.destroy();
  tray = null;
}
