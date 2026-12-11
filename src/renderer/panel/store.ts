import { create } from 'zustand';
import type { AppSettings, AssetManifest, PetStats } from '../../shared/types';
import { getCatAPI } from '../pet/browser-fallback';

interface PanelStore {
  settings: AppSettings | null;
  manifest: AssetManifest | null;
  stats: PetStats;
  ready: boolean;
  load(): Promise<void>;
  setSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]): Promise<void>;
  reset(): Promise<void>;
  command(type: string): Promise<void>;
}

export const usePanelStore = create<PanelStore>((set) => ({
  settings: null,
  manifest: null,
  stats: { happiness: 75, energy: 80, affection: 60 },
  ready: false,

  async load() {
    const api = getCatAPI();
    const [settings, manifest] = await Promise.all([api.getSettings(), api.getManifest()]);
    api.onSettingsChanged((s) => set({ settings: s }));
    set({ settings, manifest, ready: true });
  },

  async setSetting(key, value) {
    const next = await getCatAPI().setSetting(key, value);
    set({ settings: next });
  },

  async reset() {
    const next = await getCatAPI().resetSettings();
    set({ settings: next });
  },

  async command(type) {
    await getCatAPI().sendEngineCommand({ type });
  },
}));
