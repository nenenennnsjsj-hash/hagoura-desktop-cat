import { DEFAULT_SETTINGS } from '../../shared/constants';
import type { AppSettings, AssetManifest, CatAPI } from '../../shared/types';

/**
 * Minimal in-memory shim so the pet renderer also runs in a plain browser tab
 * (vite preview). The *product* is the Electron app; this exists purely for
 * development/preview of the same renderer code.
 */
export function installBrowserFallback(): CatAPI {
  let settings: AppSettings = { ...DEFAULT_SETTINGS };
  const listeners = new Set<(s: AppSettings) => void>();

  const api: CatAPI = {
    getSettings: async () => settings,
    setSetting: async (key, value) => {
      settings = { ...settings, [key]: value };
      for (const cb of listeners) cb(settings);
      return settings;
    },
    resetSettings: async () => {
      settings = { ...DEFAULT_SETTINGS };
      return settings;
    },
    onSettingsChanged: (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    getManifest: async () => {
      const res = await fetch(new URL('/cat/manifest.json', window.location.origin));
      return (await res.json()) as AssetManifest;
    },
    // root-absolute so pages at any depth (/pet/, /panel/) resolve correctly
    getAssetUrl: (relPath: string) =>
      new URL(`/cat/${relPath.replace(/^\/+/, '')}`, window.location.origin).href,
    getDisplays: async () => [
      {
        id: 1,
        bounds: { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight },
        workArea: { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight },
        scaleFactor: 1,
        isPrimary: true,
      },
    ],
    moveWindowTo: async (x, y) => ({ x, y }),
    moveWindowBy: async (dx, dy) => ({ x: dx, y: dy }),
    setIgnoreMouseEvents: async () => undefined,
    reportHover: async () => undefined,
    openPanel: async () => undefined,
    hidePet: async () => undefined,
    showPet: async () => undefined,
    quitApp: async () => undefined,
    onEngineCommand: () => () => undefined,
    sendEngineCommand: async () => undefined,
    isElectron: false,
    platform: 'browser',
  };

  (window as unknown as { catAPI: CatAPI }).catAPI = api;
  return api;
}

export function getCatAPI(): CatAPI {
  const w = window as unknown as { catAPI?: CatAPI };
  if (w.catAPI) return w.catAPI;
  return installBrowserFallback();
}
