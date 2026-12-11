import { BrowserWindow } from 'electron';
import { join } from 'node:path';

let panelWindow: BrowserWindow | null = null;

export function getPanelWindow(): BrowserWindow | null {
  return panelWindow;
}

export function createPanelWindow(devServerUrl?: string): BrowserWindow {
  if (panelWindow && !panelWindow.isDestroyed()) {
    panelWindow.focus();
    return panelWindow;
  }

  panelWindow = new BrowserWindow({
    width: 980,
    height: 680,
    minWidth: 820,
    minHeight: 560,
    title: 'Desktop Cat — Control Panel',
    backgroundColor: '#faf6f0',
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: !!devServerUrl,
    },
  });

  if (devServerUrl) {
    panelWindow.loadURL(`${devServerUrl}/panel/index.html`);
  } else {
    panelWindow.loadFile(join(__dirname, '../renderer/panel/index.html'));
  }

  panelWindow.once('ready-to-show', () => panelWindow?.show());
  panelWindow.on('closed', () => {
    panelWindow = null;
  });
  return panelWindow;
}
