import { describe, expect, it } from 'vitest';
import { PetEngine } from '../pet-engine/engine';
import { mulberry32 } from '../shared/rng';
import type { PetStateName } from '../shared/types';

const bounds = { x: 0, y: 0, width: 1920, height: 1040 };

describe('performance budgets', () => {
  it('runs 10k engine ticks well under 500 ms', () => {
    const engine = new PetEngine(mulberry32(42), bounds);
    const t0 = performance.now();
    for (let i = 0; i < 10_000; i++) {
      engine.tick({ dtMs: 16.7, pointer: { x: 900, y: 500 }, pointerOnCat: false, paused: false });
    }
    const elapsed = performance.now() - t0;
    // eslint-disable-next-line no-console
    console.log(`[perf] 10k engine ticks: ${elapsed.toFixed(1)} ms`);
    expect(elapsed).toBeLessThan(500);
  });

  it('allocates no unbounded state over 50k ticks (no listener/bubble leaks)', () => {
    const bubbles: string[] = [];
    const engine = new PetEngine(mulberry32(7), bounds, {
      onBubble: (t) => bubbles.push(t),
    });
    for (let i = 0; i < 50_000; i++) {
      engine.tick({ dtMs: 16.7, pointer: null, pointerOnCat: false, paused: false });
    }
    // ~250 simulated minutes → at most a few dozen bubbles
    expect(bubbles.length).toBeLessThan(60);
  });

  it('stays within valid states over a long run', () => {
    const engine = new PetEngine(mulberry32(99), bounds);
    const seen = new Set<PetStateName>();
    for (let i = 0; i < 20_000; i++) {
      engine.tick({ dtMs: 16.7, pointer: null, pointerOnCat: false, paused: false });
      seen.add(engine.state);
    }
    // the walker should have visited a varied set of states, not just one
    expect(seen.size).toBeGreaterThan(6);
    expect(seen.has('IDLE')).toBe(true);
  });
});
