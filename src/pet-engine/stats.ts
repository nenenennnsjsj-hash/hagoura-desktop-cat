import type { PetStateName, PetStats } from '../shared/types';
import { energeticCost } from './behavior';

const clamp01 = (v: number) => Math.min(100, Math.max(0, v));

/**
 * Drift stats over time depending on current state. Pure function — dtMs is
 * scaled to "stat points per hour" so changes feel natural over minutes.
 */
export function driftStats(stats: PetStats, state: PetStateName, dtMs: number): PetStats {
  const hours = dtMs / 3_600_000;
  const cost = energeticCost(state);

  let energy = stats.energy - cost * hours * 22;
  let happiness = stats.happiness;
  let affection = stats.affection;

  // happiness regresses gently toward 60; delight raises it faster
  const happyTarget = state === 'BEING_PETTED' || state === 'LOVED' ? 100 : 60;
  happiness += (happyTarget - happiness) * Math.min(1, hours * 0.9);

  // affection decays very slowly unless loved
  if (state === 'BEING_PETTED' || state === 'LOVED') {
    affection += hours * 26;
    happiness += hours * 18;
    energy += hours * 2;
  } else {
    affection -= hours * 1.6;
  }

  if (state === 'SAD') {
    happiness -= hours * 24;
    affection -= hours * 4;
  }
  if (state === 'EATING' || state === 'DRINKING') {
    happiness += hours * 12;
    energy += hours * 6;
  }

  return {
    energy: clamp01(energy),
    happiness: clamp01(happiness),
    affection: clamp01(affection),
  };
}

/** One-off interaction effects. */
export function applyInteraction(
  stats: PetStats,
  kind: 'pet' | 'feed' | 'play' | 'call' | 'drop',
): PetStats {
  switch (kind) {
    case 'pet':
      return {
        energy: clamp01(stats.energy + 1),
        happiness: clamp01(stats.happiness + 4),
        affection: clamp01(stats.affection + 3),
      };
    case 'feed':
      return {
        energy: clamp01(stats.energy + 18),
        happiness: clamp01(stats.happiness + 8),
        affection: clamp01(stats.affection + 2),
      };
    case 'play':
      return {
        energy: clamp01(stats.energy - 4),
        happiness: clamp01(stats.happiness + 7),
        affection: clamp01(stats.affection + 2),
      };
    case 'call':
      return {
        energy: stats.energy,
        happiness: clamp01(stats.happiness + 2),
        affection: clamp01(stats.affection + 1),
      };
    case 'drop':
      return {
        energy: stats.energy,
        happiness: clamp01(stats.happiness - 5),
        affection: clamp01(stats.affection - 1),
      };
  }
}
