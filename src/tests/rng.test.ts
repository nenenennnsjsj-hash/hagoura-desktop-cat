import { describe, expect, it } from 'vitest';
import { chance, mulberry32, pick, randInt, weightedPick } from '../shared/rng';

describe('mulberry32 rng', () => {
  it('is deterministic for the same seed', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    for (let i = 0; i < 100; i++) expect(a()).toBe(b());
  });

  it('produces values in [0, 1)', () => {
    const r = mulberry32(7);
    for (let i = 0; i < 1000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('differs across seeds', () => {
    const a = mulberry32(1)();
    const b = mulberry32(2)();
    expect(a).not.toBe(b);
  });

  it('randInt respects bounds', () => {
    const r = mulberry32(9);
    for (let i = 0; i < 500; i++) {
      const v = randInt(r, 3, 8);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(8);
    }
  });

  it('pick returns members', () => {
    const r = mulberry32(5);
    const items = ['a', 'b', 'c'] as const;
    for (let i = 0; i < 100; i++) {
      expect(items).toContain(pick(r, items));
    }
  });

  it('weightedPick respects zero weights', () => {
    const r = mulberry32(11);
    for (let i = 0; i < 200; i++) {
      const v = weightedPick(r, [
        { value: 'never', weight: 0 },
        { value: 'always', weight: 5 },
      ]);
      expect(v).toBe('always');
    }
  });

  it('weightedPick distribution roughly matches weights', () => {
    const r = mulberry32(1234);
    let a = 0;
    for (let i = 0; i < 10000; i++) {
      if (weightedPick(r, [{ value: 'a', weight: 3 }, { value: 'b', weight: 1 }]) === 'a') a++;
    }
    expect(a).toBeGreaterThan(6800);
    expect(a).toBeLessThan(8200);
  });

  it('chance behaves probabilistically', () => {
    const r = mulberry32(3);
    let hits = 0;
    for (let i = 0; i < 1000; i++) if (chance(r, 0.25)) hits++;
    expect(hits).toBeGreaterThan(150);
    expect(hits).toBeLessThan(350);
  });
});
