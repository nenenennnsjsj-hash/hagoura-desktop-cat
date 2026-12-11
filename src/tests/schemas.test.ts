import { describe, expect, it } from 'vitest';
import {
  engineCommandSchema,
  settingsPatchSchema,
  settingsSchema,
  petStatsSchema,
} from '../shared/schemas';
import { DEFAULT_SETTINGS, IPC_CHANNEL_LIST } from '../shared/constants';

describe('settings schema', () => {
  it('accepts defaults', () => {
    expect(settingsSchema.safeParse(DEFAULT_SETTINGS).success).toBe(true);
  });

  it('rejects out-of-range values', () => {
    expect(settingsSchema.safeParse({ ...DEFAULT_SETTINGS, volume: 2 }).success).toBe(false);
    expect(settingsSchema.safeParse({ ...DEFAULT_SETTINGS, scale: 0.1 }).success).toBe(false);
    expect(
      settingsSchema.safeParse({ ...DEFAULT_SETTINGS, traits: { ...DEFAULT_SETTINGS.traits, playfulness: 200 } })
        .success,
    ).toBe(false);
  });

  it('rejects an empty name', () => {
    expect(settingsSchema.safeParse({ ...DEFAULT_SETTINGS, petName: '' }).success).toBe(false);
  });

  it('validates pet stats bounds strictly', () => {
    expect(petStatsSchema.safeParse({ happiness: 50, energy: 0, affection: 100 }).success).toBe(
      true,
    );
    expect(petStatsSchema.safeParse({ happiness: 101, energy: 50, affection: 50 }).success).toBe(
      false,
    );
    expect(petStatsSchema.safeParse({ happiness: -1, energy: 50, affection: 50 }).success).toBe(
      false,
    );
    expect(petStatsSchema.safeParse({ happiness: 50, energy: 50 }).success).toBe(false);
    expect(
      petStatsSchema.safeParse({ happiness: 50, energy: 50, affection: 50, extra: 1 }).success,
    ).toBe(false);
    expect(settingsSchema.safeParse({ ...DEFAULT_SETTINGS, stats: { happiness: 500, energy: 50, affection: 50 } }).success).toBe(false);
  });

  it('partial patches validate', () => {
    expect(settingsPatchSchema.safeParse({ volume: 0.3 }).success).toBe(true);
    expect(settingsPatchSchema.safeParse({ volume: 5 }).success).toBe(false);
    expect(settingsPatchSchema.safeParse({ nonsense: 1 }).success).toBe(false);
  });
});

describe('engine command schema', () => {
  it('accepts known commands', () => {
    for (const type of ['call', 'feed', 'play', 'pet', 'sleep', 'wake', 'reset-stats']) {
      expect(engineCommandSchema.safeParse({ type }).success).toBe(true);
    }
  });

  it('rejects unknown commands', () => {
    expect(engineCommandSchema.safeParse({ type: 'explode' }).success).toBe(false);
    expect(engineCommandSchema.safeParse({}).success).toBe(false);
  });
});

describe('ipc whitelist', () => {
  it('contains the core channels exactly once', () => {
    const set = new Set(IPC_CHANNEL_LIST);
    expect(set.size).toBe(IPC_CHANNEL_LIST.length);
    expect(set.has('settings:get')).toBe(true);
    expect(set.has('window:move-by')).toBe(true);
    expect(set.has('engine:command')).toBe(true);
  });
});
