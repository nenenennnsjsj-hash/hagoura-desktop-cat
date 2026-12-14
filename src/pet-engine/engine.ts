import type { PetStateName, PetStats, Point } from '../shared/types';
import type { Rng } from '../shared/rng';
import { lineFor } from '../shared/messages';
import { StateMachine } from './state-machine';
import { decideNext, type BehaviorContext } from './behavior';
import { driftStats } from './stats';
import { FLOOR_OFFSET, Mover, WALK_SPEED, RUN_SPEED, FOLLOW_SPEED, FALL_SPEED } from './movement';

/** Animation clip used for each engine state (flavours keep repetition low). */
const STATE_ANIMATIONS: Record<PetStateName, readonly string[]> = {
  IDLE: ['idle', 'sit'],
  WALKING: ['walk', 'sneak'],
  RUNNING: ['run'],
  SITTING: ['sit', 'knead'],
  SLEEPING: ['sleep'],
  PLAYING: ['play', 'pounce', 'scratch'],
  GROOMING: ['groom'],
  FOLLOWING_CURSOR: ['walk', 'run'],
  BEING_PETTED: ['petting'],
  SURPRISED: ['surprise'],
  JUMPING: ['jump'],
  STRETCHING: ['stretch'],
  EATING: ['eat'],
  DRINKING: ['drink'],
  SCRATCHING: ['scratch'],
  KNEADING: ['knead'],
  SNEAKING: ['sneak'],
  POUNCING: ['pounce'],
  DRAGGED: ['drag'],
  FALLING: ['fall'],
  LOVED: ['love'],
  SAD: ['sad'],
  WINDOW_GAZING: ['window'],
};

export function animationFor(state: PetStateName, rng: Rng): string {
  const options = STATE_ANIMATIONS[state] ?? ['idle'];
  return options[Math.floor(rng() * options.length)];
}

export interface EngineEvents {
  onStateChange?: (from: PetStateName, to: PetStateName) => void;
  onBubble?: (text: string) => void;
  onStats?: (stats: PetStats) => void;
}

export interface TickInput {
  dtMs: number;
  pointer: Point | null;
  pointerOnCat: boolean;
  paused: boolean;
}

export class PetEngine {
  readonly machine: StateMachine;
  readonly mover: Mover;
  stats: PetStats = { happiness: 75, energy: 80, affection: 60 };
  private readonly rng: Rng;
  private readonly events: EngineEvents;
  private traitsCtx: BehaviorContext;
  private bubbleTimer = 0;
  private nextBubbleIn = 14_000;
  private statsTimer = 0;
  private animFlavour = 0;

  constructor(rng: Rng, bounds: { x: number; y: number; width: number; height: number }, events: EngineEvents = {}) {
    this.rng = rng;
    this.machine = new StateMachine(rng);
    // spawn on the desktop floor line (Shimeji-style), not mid-air at bounds center
    this.mover = new Mover(bounds, { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height - FLOOR_OFFSET });
    this.events = events;
    this.traitsCtx = {
      traits: {
        playfulness: 60,
        curiosity: 55,
        laziness: 45,
        affection: 70,
        independence: 40,
      },
      stats: this.stats,
      pointerNear: false,
      hour: new Date().getHours(),
    };
    this.machine.onChange((from, to) => {
      this.animFlavour = 0;
      this.events.onStateChange?.(from, to);
      this.onEnterState(to);
    });
  }

  setTraits(traits: BehaviorContext['traits']): void {
    this.traitsCtx = { ...this.traitsCtx, traits };
  }

  get state(): PetStateName {
    return this.machine.state;
  }

  /** Deterministic animation pick, stable for the state's duration. */
  animationName(): string {
    const options = STATE_ANIMATIONS[this.machine.state] ?? ['idle'];
    return options[this.animFlavour % options.length];
  }

  private onEnterState(to: PetStateName): void {
    // movement targets per state
    switch (to) {
      case 'WALKING':
      case 'SNEAKING':
        this.mover.setTarget(this.mover.wanderTarget(this.rng));
        break;
      case 'RUNNING':
      case 'POUNCING':
        this.mover.setTarget(this.mover.wanderTarget(this.rng));
        break;
      case 'FOLLOWING_CURSOR':
        break; // target tracked each tick
      default:
        this.mover.setTarget(null);
    }
  }

  /** Interaction interrupts. */
  pet(): void {
    this.machine.force('BEING_PETTED');
    this.stats = { ...this.stats, happiness: Math.min(100, this.stats.happiness + 4), affection: Math.min(100, this.stats.affection + 3) };
    this.events.onStats?.(this.stats);
  }

  surprise(): void {
    if (this.machine.state !== 'DRAGGED' && this.machine.state !== 'FALLING') {
      this.machine.force('SURPRISED');
    }
  }

  drag(): void {
    this.machine.force('DRAGGED', 1_200_000); // ends when drag ends
    this.mover.setTarget(null);
  }

  drop(fromHeight: number): void {
    this.machine.force('FALLING');
    // gravity: descend to the desktop floor line below the drop spot
    this.mover.setTarget(this.mover.floorPoint(this.mover.position.x));
    if (fromHeight > 260) {
      setTimeout(() => this.machine.force('SAD'), 1400);
    }
  }

  feed(): void {
    this.machine.force('EATING');
  }

  play(): void {
    this.machine.force('PLAYING');
  }

  sleep(): void {
    this.machine.force('SLEEPING');
  }

  wake(): void {
    if (this.machine.state === 'SLEEPING') this.machine.force('STRETCHING');
  }

  call(): void {
    this.machine.force('FOLLOWING_CURSOR', 8000);
    this.events.onBubble?.('coming!');
  }

  /** Main per-frame update. */
  tick(input: TickInput): void {
    const { dtMs, pointer, paused } = input;
    if (paused || dtMs <= 0) return;

    const state = this.machine.state;
    // update context in place — zero per-frame allocations
    this.traitsCtx.stats = this.stats;
    this.traitsCtx.pointerNear = pointer != null;
    this.traitsCtx.hour = new Date().getHours();

    // follow cursor target
    if (state === 'FOLLOWING_CURSOR' && pointer) {
      this.mover.setTarget(pointer);
      this.mover.faceToward(pointer.x);
    }

    // movement per state
    let speed = 0;
    if (state === 'WALKING' || state === 'SNEAKING') speed = WALK_SPEED;
    else if (state === 'RUNNING' || state === 'POUNCING') speed = RUN_SPEED;
    else if (state === 'FOLLOWING_CURSOR') speed = FOLLOW_SPEED;
    else if (state === 'FALLING') speed = FALL_SPEED;
    this.mover.step(dtMs, speed);

    // state duration → next decision
    const done = this.machine.tick(dtMs);
    if (done && state !== 'DRAGGED' && state !== 'BEING_PETTED') {
      const next = decideNext(this.machine, this.traitsCtx, this.rng);
      if (!this.machine.go(next.state, next.durationMs)) {
        this.machine.force('IDLE');
      }
    }

    // stats drift
    this.statsTimer += dtMs;
    if (this.statsTimer >= 1000) {
      this.stats = driftStats(this.stats, this.machine.state, this.statsTimer);
      this.statsTimer = 0;
      this.events.onStats?.(this.stats);
    }

    // occasional bubble (threshold rolled once per gap, not per frame)
    this.bubbleTimer += dtMs;
    if (this.bubbleTimer > this.nextBubbleIn) {
      this.bubbleTimer = 0;
      this.nextBubbleIn = 14_000 + this.rng() * 16_000;
      this.events.onBubble?.(this.bubbleLine());
    }
  }

  private bubbleLine(): string {
    return lineFor(this.machine.state, this.rng);
  }
}
