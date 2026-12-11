import type { PersonalityTraits, PetStateName, PetStats } from '../shared/types';
import { weightedPick, type Rng, type WeightedItem } from '../shared/rng';
import type { StateMachine } from './state-machine';

export interface BehaviorContext {
  traits: PersonalityTraits;
  stats: PetStats;
  pointerNear: boolean;
  hour: number; // 0-23 local time, biases laziness at night
}

const ENERGETIC: ReadonlySet<PetStateName> = new Set([
  'RUNNING',
  'JUMPING',
  'POUNCING',
  'PLAYING',
  'FOLLOWING_CURSOR',
]);

export function energeticCost(state: PetStateName): number {
  if (ENERGETIC.has(state)) return 1.6;
  if (state === 'WALKING' || state === 'SNEAKING') return 0.8;
  if (state === 'SLEEPING') return -1.2;
  if (state === 'IDLE' || state === 'SITTING' || state === 'WINDOW_GAZING') return -0.5;
  return 0.1;
}

/** Weights for the ambient pool, shaped by personality + stats + context. */
export function ambientWeights(ctx: BehaviorContext): WeightedItem<PetStateName>[] {
  const { traits, stats } = ctx;
  const t = traits;
  const night = ctx.hour >= 22 || ctx.hour < 6;
  const sleepy = stats.energy < 30;
  const lively = stats.energy > 55;
  const happy = stats.happiness;

  return [
    { value: 'IDLE', weight: 26 + t.laziness * 0.12 },
    { value: 'WALKING', weight: 12 + t.curiosity * 0.22 + t.independence * 0.1 },
    { value: 'RUNNING', weight: lively ? 4 + t.playfulness * 0.18 : 0.5 },
    { value: 'SITTING', weight: 12 + t.laziness * 0.18 },
    {
      value: 'SLEEPING',
      weight: (sleepy ? 40 : 3) + t.laziness * 0.22 + (night ? 18 : 0),
    },
    { value: 'PLAYING', weight: lively ? 6 + t.playfulness * 0.3 : 1 },
    { value: 'GROOMING', weight: 9 + t.laziness * 0.1 },
    { value: 'STRETCHING', weight: 8 },
    { value: 'EATING', weight: 5 + (100 - happy) * 0.05 },
    { value: 'DRINKING', weight: 4 },
    { value: 'SCRATCHING', weight: 3 + t.playfulness * 0.1 },
    { value: 'KNEADING', weight: 3 + t.affection * 0.14 },
    { value: 'SNEAKING', weight: 3 + t.curiosity * 0.12 },
    { value: 'POUNCING', weight: lively ? 2 + t.playfulness * 0.16 : 0 },
    { value: 'JUMPING', weight: stats.energy > 45 ? 1 + t.playfulness * 0.1 : 0 },
    {
      value: 'FOLLOWING_CURSOR',
      weight: ctx.pointerNear ? 8 + t.curiosity * 0.2 + t.affection * 0.1 : 0,
    },
    { value: 'WINDOW_GAZING', weight: 3 + t.laziness * 0.12 + (night ? 5 : 0) },
  ];
}

/** Choose the next ambient state and its duration. */
export function decideNext(
  machine: StateMachine,
  ctx: BehaviorContext,
  rng: Rng,
): { state: PetStateName; durationMs: number } {
  const pool = ambientWeights(ctx);
  // avoid repeating the same state three times in a row
  const state = machine.state;
  const filtered = pool.map((it) =>
    it.value === state ? { ...it, weight: it.weight * 0.35 } : it,
  );
  const next = weightedPick(rng, filtered);
  return { state: next, durationMs: machine.rollDuration(next) };
}
