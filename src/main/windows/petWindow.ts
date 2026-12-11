import { BrowserWindow, screen } from 'electron';
import { join } from 'node:path';
import { PET_WINDOW_HEIGHT, PET_WINDOW_WIDTH } from '../../shared/constants';
import type { AppSettings, Point } from '../../shared/types';
import { clampToNearestDisplay } from '../system/displays';

let petWindow: BrowserWindow | null = null;

export function getPetWindow(): BrowserWindow | null {
  return petWindow;
}

export function createPetWindow(settings: AppSettings, devServerUrl?: string): BrowserWindow {
  const size = {
    width: Math.round(PET_WINDOW_WIDTH * settings.scale),
    height: Math.round(PET_WINDOW_HEIGHT * settings.scale),
  };

  const primary = screen.getPrimaryDisplay().workArea;
  const fallbackX = primary.x + primary.width - size.width - 40;
  const fallbackY = primary.y + primary.height - size.height - 24;
  const pos = clampToNearestDisplay(
    settings.windowX ?? fallbackX,
    settings.windowY ?? fallbackY,
    size.width,
    size.height,
  );

  petWindow = new BrowserWindow({
    ...size,
    x: Math.round(pos.x),
    y: Math.round(pos.y),
    transparent: true,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: settings.alwaysOnTop,
    focusable: false,
    show: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: !!devServerUrl,
    },
  });

  if (settings.alwaysOnTop) {
    // screen-saver level keeps the cat above normal windows on win/mac/linux
    petWindow.setAlwaysOnTop(true, 'screen-saver');
  }
  petWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  // click-through by default; renderer toggles interactivity on hover
  petWindow.setIgnoreMouseEvents(settings.clickThrough, { forward: true });

  if (devServerUrl) {
    petWindow.loadURL(`${devServerUrl}/pet/index.html`);
  } else {
    petWindow.loadFile(join(__dirname, '../renderer/pet/index.html'));
  }

  petWindow.once('ready-to-show', () => {
    petWindow?.showInactive();
    if (settings.paused) petWindow?.webContents.send('settings:changed', settings);
  });

  petWindow.on('closed', () => {
    petWindow = null;
  });

  return petWindow;
}

export function movePetWindowTo(x: number, y: number): Point {
  if (!petWindow) return { x: 0, y: 0 };
  const [w, h] = petWindow.getSize();
  const pos = clampToNearestDisplay(x, y, w, h);
  petWindow.setPosition(Math.round(pos.x), Math.round(pos.y));
  return pos;
}

export function movePetWindowBy(dx: number, dy: number): Point {
  if (!petWindow) return { x: 0, y: 0 };
  const [x, y] = petWindow.getPosition();
  return movePetWindowTo(x + dx, y + dy);
}

export function persistPetPosition(): { x: number; y: number } | null {
  if (!petWindow) return null;
  const [x, y] = petWindow.getPosition();
  return { x, y };
}
