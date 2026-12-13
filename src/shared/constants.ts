import type { AppSettings } from './types';

/** IPC channel whitelist. Every channel used anywhere must appear here. */
export const IPC = {
  settingsGet: 'settings:get',
  settingsSet: 'settings:set',
  settingsReset: 'settings:reset',
  settingsChanged: 'settings:changed',
  manifestGet: 'manifest:get',
  displaysGet: 'displays:get',
  windowMoveTo: 'window:move-to',
  windowMoveBy: 'window:move-by',
  windowSetIgnoreMouse: 'window:set-ignore-mouse',
  windowReportHover: 'window:report-hover',
  windowOpenPanel: 'window:open-panel',
  windowHidePet: 'window:hide-pet',
  windowShowPet: 'window:show-pet',
  appQuit: 'app:quit',
  engineCommand: 'engine:command',
  engineStats: 'engine:stats',
} as const;

export type IpcChannel = (typeof IPC)[keyof typeof IPC];

export const IPC_CHANNEL_LIST: readonly string[] = Object.values(IPC);

/** Custom protocol used to serve asset files to the renderer securely. */
export const ASSET_PROTOCOL = 'catfile';

export const PET_WINDOW_WIDTH = 420;
export const PET_WINDOW_HEIGHT = 420;

export const DEFAULT_SETTINGS: AppSettings = {
  petName: 'هجورة',
  soundEnabled: true,
  volume: 0.5,
  bubblesEnabled: true,
  clickThrough: true,
  paused: false,
  visible: true,
  autostart: false,
  alwaysOnTop: true,
  scale: 1,
  traits: {
    playfulness: 60,
    curiosity: 55,
    laziness: 45,
    affection: 70,
    independence: 40,
  },
  stats: {
    happiness: 75,
    energy: 80,
    affection: 60,
  },
  windowX: null,
  windowY: null,
};

export const TICK_MS = 1000 / 60;
