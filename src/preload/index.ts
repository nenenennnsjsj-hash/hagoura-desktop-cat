import { contextBridge, ipcRenderer } from 'electron';
import { ASSET_PROTOCOL, IPC } from '../shared/constants';
import type { AppSettings, CatAPI } from '../shared/types';

/**
 * Secure bridge exposed to both renderers. Sandbox-compatible: only whitelisted
 * IPC channels, no Node primitives leaked.
 */
const api: CatAPI = {
  getSettings: () => ipcRenderer.invoke(IPC.settingsGet),
  setSetting: (key, value) => ipcRenderer.invoke(IPC.settingsSet, { [key]: value }),
  resetSettings: () => ipcRenderer.invoke(IPC.settingsReset),
  onSettingsChanged: (cb) => {
    const listener = (_e: Electron.IpcRendererEvent, s: AppSettings) => cb(s);
    ipcRenderer.on(IPC.settingsChanged, listener);
    return () => ipcRenderer.removeListener(IPC.settingsChanged, listener);
  },
  getManifest: () => ipcRenderer.invoke(IPC.manifestGet),
  getAssetUrl: (relPath: string) =>
    `${ASSET_PROTOCOL}://app/${relPath.replace(/^\/+/, '').replace(/\\/g, '/')}`,
  getDisplays: () => ipcRenderer.invoke(IPC.displaysGet),
  moveWindowTo: (x, y) => ipcRenderer.invoke(IPC.windowMoveTo, { x, y }),
  moveWindowBy: (dx, dy) => ipcRenderer.invoke(IPC.windowMoveBy, { dx, dy }),
  setIgnoreMouseEvents: (ignore) => ipcRenderer.invoke(IPC.windowSetIgnoreMouse, ignore),
  reportHover: (overCat) => ipcRenderer.invoke(IPC.windowReportHover, { overCat }),
  openPanel: () => ipcRenderer.invoke(IPC.windowOpenPanel),
  hidePet: () => ipcRenderer.invoke(IPC.windowHidePet),
  showPet: () => ipcRenderer.invoke(IPC.windowShowPet),
  quitApp: () => ipcRenderer.invoke(IPC.appQuit),
  onEngineCommand: (cb) => {
    const listener = (_e: Electron.IpcRendererEvent, cmd: { type: string }) => cb(cmd);
    ipcRenderer.on(IPC.engineCommand, listener);
    return () => ipcRenderer.removeListener(IPC.engineCommand, listener);
  },
  sendEngineCommand: (cmd) => ipcRenderer.invoke(IPC.engineCommand, cmd),
  isElectron: true,
  platform: process.platform,
};

contextBridge.exposeInMainWorld('catAPI', api);
