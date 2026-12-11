import { describe, expect, it } from 'vitest';
import { applyInteraction, driftStats } from '../pet-engine/stats';

describe('stats drift', () => {
  it('clamps values to 0-100', () => {
    let s = { happiness: 100, energy: 100, affection: 100 };
    s = driftStats(s, 'BEING_PETTED', 3_600_000);
    expect(s.happiness).toBeLessThanOrEqual(100);
    expect(s.energy).toBeLessThanOrEqual(100);
    expect(s.affection).toBeLessThanOrEqual(100);

    let l = { happiness: 0, energy: 0, affection: 0 };
    l = driftStats(l, 'SAD', 3_600_000);
    expect(l.happiness).toBeGreaterThanOrEqual(0);
    expect(l.energy).toBeGreaterThanOrEqual(0);
    expect(l.affection).toBeGreaterThanOrEqual(0);
  });

  it('running drains energy, sleeping restores it', () => {
    const base = { happiness: 80, energy: 80, affection: 60 };
    const afterRun = driftStats(base, 'RUNNING', 600_000);
    const afterSleep = driftStats(base, 'SLEEPING', 600_000);
    expect(afterRun.energy).toBeLessThan(base.energy);
    expect(afterSleep.energy).toBeGreaterThan(base.energy);
  });

  it('petting raises happiness and affection', () => {
    const base = { happiness: 50, energy: 50, affection: 50 };
    const after = driftStats(base, 'BEING_PETTED', 300_000);
    expect(after.happiness).toBeGreaterThan(base.happiness);
    expect(after.affection).toBeGreaterThan(base.affection);
  });

  it('sadness lowers happiness', () => {
    const base = { happiness: 60, energy: 60, affection: 60 };
    const after = driftStats(base, 'SAD', 600_000);
    expect(after.happiness).toBeLessThan(base.happiness);
  });

  it('affection decays slowly when ignored', () => {
    const base = { happiness: 60, energy: 60, affection: 80 };
    const after = driftStats(base, 'IDLE', 3_600_000);
    expect(after.affection).toBeLessThan(base.affection);
    expect(after.affection).toBeGreaterThan(base.affection - 10);
  });
});

describe('interaction effects', () => {
  const base = { happiness: 50, energy: 50, affection: 50 };

  it('feeding restores energy', () => {
    const s = applyInteraction(base, 'feed');
    expect(s.energy).toBeGreaterThan(base.energy + 10);
  });

  it('playing costs energy but lifts happiness', () => {
    const s = applyInteraction(base, 'play');
    expect(s.energy).toBeLessThan(base.energy);
    expect(s.happiness).toBeGreaterThan(base.happiness);
  });

  it('dropping hurts happiness', () => {
    const s = applyInteraction(base, 'drop');
    expect(s.happiness).toBeLessThan(base.happiness);
  });

  it('petting raises affection', () => {
    const s = applyInteraction(base, 'pet');
    expect(s.affection).toBeGreaterThan(base.affection);
  });
});
