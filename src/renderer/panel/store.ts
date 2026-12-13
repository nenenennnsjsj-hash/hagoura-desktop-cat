import { create } from 'zustand';
import type { AppSettings, AssetManifest, PetStats } from '../../shared/types';
import { getCatAPI } from '../pet/browser-fallback';
import type { Lang } from './i18n';

const LANG_KEY = 'dc-lang';

function readLang(): Lang {
  try {
    return localStorage.getItem(LANG_KEY) === 'en' ? 'en' : 'ar';
  } catch {
    return 'ar';
  }
}

interface PanelStore {
  settings: AppSettings | null;
  manifest: AssetManifest | null;
  stats: PetStats;
  ready: boolean;
  lang: Lang;
  load(): Promise<void>;
  setSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]): Promise<void>;
  reset(): Promise<void>;
  command(type: string): Promise<void>;
  setLang(lang: Lang): void;
}

export const usePanelStore = create<PanelStore>((set) => ({
  settings: null,
  manifest: null,
  stats: { happiness: 75, energy: 80, affection: 60 },
  ready: false,
  lang: readLang(),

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

  setLang(lang) {
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      /* private mode */
    }
    set({ lang });
  },
}));
