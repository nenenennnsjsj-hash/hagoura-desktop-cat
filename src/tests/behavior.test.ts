import { describe, expect, it } from 'vitest';
import { ambientWeights, decideNext, energeticCost } from '../pet-engine/behavior';
import { StateMachine } from '../pet-engine/state-machine';
import { mulberry32 } from '../shared/rng';
import type { BehaviorContext } from '../pet-engine/behavior';

const baseCtx = (over: Partial<BehaviorContext> = {}): BehaviorContext => ({
  traits: {
    playfulness: 60,
    curiosity: 55,
    laziness: 45,
    affection: 70,
    independence: 40,
  },
  stats: { happiness: 75, energy: 80, affection: 60 },
  pointerNear: false,
  hour: 12,
  ...over,
});

describe('behaviour scheduler', () => {
  it('playful cats get more play/pounce weight', () => {
    const playful = ambientWeights(baseCtx({ traits: { playfulness: 100, curiosity: 50, laziness: 10, affection: 50, independence: 50 } }));
    const lazy = ambientWeights(baseCtx({ traits: { playfulness: 5, curiosity: 50, laziness: 90, affection: 50, independence: 50 } }));
    const w = (ws: typeof playful, v: string) => ws.find((x) => x.value === v)?.weight ?? 0;
    expect(w(playful, 'PLAYING')).toBeGreaterThan(w(lazy, 'PLAYING'));
    expect(w(lazy, 'SITTING')).toBeGreaterThan(w(playful, 'SITTING'));
    expect(w(lazy, 'SLEEPING')).toBeGreaterThan(w(playful, 'SLEEPING'));
  });

  it('low energy removes energetic states and boosts sleep', () => {
    const tired = ambientWeights(baseCtx({ stats: { happiness: 60, energy: 10, affection: 50 } }));
    const w = (v: string) => tired.find((x) => x.value === v)?.weight ?? 0;
    expect(w('RUNNING')).toBeLessThan(1);
    expect(w('POUNCING')).toBe(0);
    expect(w('SLEEPING')).toBeGreaterThan(30);
  });

  it('cursor proximity unlocks FOLLOWING_CURSOR', () => {
    const near = ambientWeights(baseCtx({ pointerNear: true }));
    const far = ambientWeights(baseCtx({ pointerNear: false }));
    expect(near.find((x) => x.value === 'FOLLOWING_CURSOR')!.weight).toBeGreaterThan(0);
    expect(far.find((x) => x.value === 'FOLLOWING_CURSOR')!.weight).toBe(0);
  });

  it('night boosts sleep and window gazing', () => {
    const night = ambientWeights(baseCtx({ hour: 23 }));
    const day = ambientWeights(baseCtx({ hour: 12 }));
    const w = (ws: typeof night, v: string) => ws.find((x) => x.value === v)?.weight ?? 0;
    expect(w(night, 'SLEEPING')).toBeGreaterThan(w(day, 'SLEEPING'));
    expect(w(night, 'WINDOW_GAZING')).toBeGreaterThan(w(day, 'WINDOW_GAZING'));
  });

  it('decideNext is deterministic with a seeded rng', () => {
    const mk = () => new StateMachine(mulberry32(77));
    const a = decideNext(mk(), baseCtx(), mulberry32(5));
    const b = decideNext(mk(), baseCtx(), mulberry32(5));
    expect(a).toEqual(b);
  });

  it('decideNext returns plausible states and durations', () => {
    const rng = mulberry32(99);
    const m = new StateMachine(rng);
    for (let i = 0; i < 50; i++) {
      const d = decideNext(m, baseCtx(), rng);
      expect(d.durationMs).toBeGreaterThan(200);
      expect(typeof d.state).toBe('string');
    }
  });

  it('energeticCost separates active from restful states', () => {
    expect(energeticCost('RUNNING')).toBeGreaterThan(0);
    expect(energeticCost('SLEEPING')).toBeLessThan(0);
    expect(energeticCost('IDLE')).toBeLessThan(0);
    expect(energeticCost('EATING')).toBeGreaterThan(0);
  });
});
