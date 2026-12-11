import Store from 'electron-store';
import { DEFAULT_SETTINGS } from '../shared/constants';
import { settingsPatchSchema, settingsSchema } from '../shared/schemas';
import type { AppSettings } from '../shared/types';

/**
 * Persistent settings backed by electron-store (JSON in the user data dir),
 * validated with zod on every write so corruption can never leak into the app.
 */
export class SettingsStore {
  private readonly store = new Store<AppSettings>({ name: 'settings', defaults: DEFAULT_SETTINGS });

  get(): AppSettings {
    const raw = this.store.store;
    const parsed = settingsSchema.safeParse(raw);
    return parsed.success ? parsed.data : { ...DEFAULT_SETTINGS };
  }

  set(patch: Partial<AppSettings>): AppSettings {
    const parsed = settingsPatchSchema.safeParse(patch);
    if (!parsed.success) {
      throw new Error(`invalid settings patch: ${parsed.error.message}`);
    }
    const next = { ...this.get(), ...parsed.data };
    // full validate before persist
    settingsSchema.parse(next);
    this.store.store = next;
    return next;
  }

  reset(): AppSettings {
    this.store.store = { ...DEFAULT_SETTINGS };
    return this.get();
  }
}
