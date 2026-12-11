import type { PetStateName } from '../shared/types';
import type { Rng } from '../shared/rng';

/**
 * Ambient states form a permissive pool (the behaviour scheduler picks among
 * them); dramatic states are event-driven and mostly return to the pool via
 * IDLE. `force` covers interaction interrupts (drag/pet) from any state.
 */
const AMBIENT: readonly PetStateName[] = [
  'IDLE',
  'WALKING',
  'RUNNING',
  'SITTING',
  'SLEEPING',
  'PLAYING',
  'GROOMING',
  'STRETCHING',
  'EATING',
  'DRINKING',
  'SCRATCHING',
  'KNEADING',
  'SNEAKING',
  'POUNCING',
  'JUMPING',
  'FOLLOWING_CURSOR',
  'WINDOW_GAZING',
];

const DRAMA: readonly PetStateName[] = [
  'BEING_PETTED',
  'SURPRISED',
  'DRAGGED',
  'FALLING',
  'LOVED',
  'SAD',
];

const RETURN_TO_POOL: Record<string, readonly PetStateName[]> = {
  SURPRISED: ['IDLE', 'RUNNING', 'JUMPING'],
  DRAGGED: ['FALLING', 'IDLE'],
  FALLING: ['SAD', 'IDLE'],
  BEING_PETTED: ['LOVED', 'SITTING', 'IDLE'],
  LOVED: ['IDLE', 'SITTING'],
  SAD: ['IDLE', 'SITTING', 'WINDOW_GAZING'],
};

export function isAmbient(state: PetStateName): boolean {
  return AMBIENT.includes(state);
}

export function canTransition(from: PetStateName, to: PetStateName): boolean {
  if (from === to) return true;
  if (DRAMA.includes(from)) {
    return (RETURN_TO_POOL[from] ?? []).includes(to) || to === 'BEING_PETTED' || to === 'DRAGGED';
  }
  // sleep wakes into calm states first
  if (from === 'SLEEPING' && !['IDLE', 'STRETCHING', 'SITTING', 'BEING_PETTED', 'DRAGGED', 'SURPRISED'].includes(to)) {
    return false;
  }
  return true;
}

export interface MachineSnapshot {
  state: PetStateName;
  elapsedMs: number;
  durationMs: number;
}

export class StateMachine {
  private current: PetStateName;
  private elapsed = 0;
  private duration = 0;
  private readonly rng: Rng;
  private readonly listeners = new Set<(from: PetStateName, to: PetStateName) => void>();

  constructor(rng: Rng, initial: PetStateName = 'IDLE') {
    this.rng = rng;
    this.current = initial;
    this.duration = this.rollDuration(initial);
  }

  get state(): PetStateName {
    return this.current;
  }

  get snapshot(): MachineSnapshot {
    return { state: this.current, elapsedMs: this.elapsed, durationMs: this.duration };
  }

  onChange(cb: (from: PetStateName, to: PetStateName) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  /** True when the current state's duration has elapsed. */
  tick(dtMs: number): boolean {
    this.elapsed += dtMs;
    return this.elapsed >= this.duration;
  }

  /** Attempt a scheduler-driven transition. */
  go(to: PetStateName, durationMs?: number): boolean {
    if (!canTransition(this.current, to)) return false;
    return this.force(to, durationMs);
  }

  /** Unconditional transition used by interaction interrupts. */
  force(to: PetStateName, durationMs?: number): boolean {
    const from = this.current;
    this.current = to;
    this.elapsed = 0;
    this.duration = durationMs ?? this.rollDuration(to);
    if (from !== to) {
      for (const cb of this.listeners) cb(from, to);
    }
    return true;
  }

  /** Duration a state naturally lasts before re-deciding. */
  rollDuration(state: PetStateName): number {
    const r = this.rng;
    switch (state) {
      case 'IDLE':
        return 3000 + r() * 6000;
      case 'WALKING':
        return 4000 + r() * 6000;
      case 'RUNNING':
        return 1800 + r() * 2600;
      case 'SITTING':
        return 3500 + r() * 5000;
      case 'SLEEPING':
        return 12000 + r() * 18000;
      case 'PLAYING':
        return 3500 + r() * 4500;
      case 'GROOMING':
        return 3500 + r() * 4000;
      case 'STRETCHING':
        return 2200 + r() * 1500;
      case 'EATING':
      case 'DRINKING':
        return 4500 + r() * 3000;
      case 'SCRATCHING':
        return 2500 + r() * 2500;
      case 'KNEADING':
        return 4000 + r() * 4000;
      case 'SNEAKING':
        return 3500 + r() * 4000;
      case 'POUNCING':
        return 1600 + r() * 1400;
      case 'JUMPING':
        return 1100 + r() * 700;
      case 'FOLLOWING_CURSOR':
        return 5000 + r() * 7000;
      case 'WINDOW_GAZING':
        return 7000 + r() * 9000;
      case 'BEING_PETTED':
        return 2600 + r() * 2600;
      case 'SURPRISED':
        return 900 + r() * 600;
      case 'DRAGGED':
        return 1200 + r() * 2400;
      case 'FALLING':
        return 900;
      case 'LOVED':
        return 1800 + r() * 1600;
      case 'SAD':
        return 4000 + r() * 5000;
      default:
        return 3000;
    }
  }
}
