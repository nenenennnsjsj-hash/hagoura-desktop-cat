/**
 * Deterministic seeded RNG (mulberry32) — tiny, fast and testable.
 * The pet engine reseeds per session so behaviour is reproducible in tests.
 */
export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Random integer in [min, max] inclusive. */
export function randInt(rng: Rng, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Pick one element. */
export function pick<T>(rng: Rng, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)];
}

export interface WeightedItem<T> {
  value: T;
  weight: number;
}

/** Weighted pick; weights <= 0 are never chosen. */
export function weightedPick<T>(rng: Rng, items: readonly WeightedItem<T>[]): T {
  const total = items.reduce((sum, it) => sum + Math.max(0, it.weight), 0);
  if (total <= 0) return items[0].value;
  let roll = rng() * total;
  for (const it of items) {
    roll -= Math.max(0, it.weight);
    if (roll <= 0) return it.value;
  }
  return items[items.length - 1].value;
}

/** Chance check with probability p in [0,1]. */
export function chance(rng: Rng, p: number): boolean {
  return rng() < p;
}
