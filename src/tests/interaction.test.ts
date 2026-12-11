import { describe, expect, it } from 'vitest';
import { InteractionTracker } from '../pet-engine/interaction';
import { allLines, lineFor } from '../shared/messages';
import { mulberry32 } from '../shared/rng';

function makeTracker() {
  let t = 0;
  const tracker = new InteractionTracker(() => t);
  return {
    tracker,
    advance(ms: number) {
      t += ms;
    },
  };
}

describe('interaction tracker', () => {
  it('emits click on a short press', () => {
    const { tracker, advance } = makeTracker();
    tracker.sample({ point: { x: 10, y: 10 }, buttonDown: true, onCat: true });
    advance(120);
    const evs = tracker.sample({ point: { x: 11, y: 11 }, buttonDown: false, onCat: true });
    expect(evs.map((e) => e.kind)).toEqual(['click']);
  });

  it('emits double-click on two fast clicks', () => {
    const { tracker, advance } = makeTracker();
    for (let i = 0; i < 2; i++) {
      tracker.sample({ point: { x: 10, y: 10 }, buttonDown: true, onCat: true });
      advance(100);
      tracker.sample({ point: { x: 10, y: 10 }, buttonDown: false, onCat: true });
      advance(120);
    }
    // second release should produce the double-click
    const kinds: string[] = [];
    // re-run capturing all events
    const t2 = makeTracker();
    t2.tracker.sample({ point: { x: 1, y: 1 }, buttonDown: true, onCat: true });
    t2.advance(80);
    for (const e of t2.tracker.sample({ point: { x: 1, y: 1 }, buttonDown: false, onCat: true }))
      kinds.push(e.kind);
    t2.advance(100);
    t2.tracker.sample({ point: { x: 1, y: 1 }, buttonDown: true, onCat: true });
    t2.advance(80);
    for (const e of t2.tracker.sample({ point: { x: 1, y: 1 }, buttonDown: false, onCat: true }))
      kinds.push(e.kind);
    expect(kinds).toContain('double-click');
  });

  it('emits pet-start after holding still', () => {
    const { tracker, advance } = makeTracker();
    tracker.sample({ point: { x: 5, y: 5 }, buttonDown: true, onCat: true });
    advance(400);
    const evs = tracker.sample({ point: { x: 6, y: 6 }, buttonDown: true, onCat: true });
    expect(evs.map((e) => e.kind)).toContain('pet-start');
    expect(tracker.isPetting).toBe(true);
  });

  it('emits drag when moved beyond threshold', () => {
    const { tracker, advance } = makeTracker();
    tracker.sample({ point: { x: 0, y: 0 }, buttonDown: true, onCat: true });
    advance(50);
    const evs = tracker.sample({ point: { x: 40, y: 0 }, buttonDown: true, onCat: true });
    expect(evs.map((e) => e.kind)).toContain('drag-start');
    expect(tracker.isDragging).toBe(true);

    const moves = tracker.sample({ point: { x: 60, y: 10 }, buttonDown: true, onCat: true });
    expect(moves.map((e) => e.kind)).toEqual(['drag-move']);

    const end = tracker.sample({ point: { x: 60, y: 10 }, buttonDown: false, onCat: true });
    expect(end.map((e) => e.kind)).toEqual(['drag-end']);
    expect(tracker.isDragging).toBe(false);
  });

  it('ignores presses that start off the cat', () => {
    const { tracker, advance } = makeTracker();
    tracker.sample({ point: { x: 0, y: 0 }, buttonDown: true, onCat: false });
    advance(100);
    const evs = tracker.sample({ point: { x: 30, y: 30 }, buttonDown: true, onCat: true });
    expect(evs).toEqual([]);
    const end = tracker.sample({ point: { x: 30, y: 30 }, buttonDown: false, onCat: true });
    expect(end).toEqual([]);
  });
});

describe('speech messages', () => {
  it('every state has at least one line', () => {
    const lines = allLines();
    for (const [state, arr] of Object.entries(lines)) {
      expect(arr.length, state).toBeGreaterThan(0);
    }
  });

  it('lineFor returns lines of that state', () => {
    const rng = mulberry32(1);
    const lines = allLines();
    for (let i = 0; i < 20; i++) {
      const l = lineFor('SLEEPING', rng);
      expect(lines.SLEEPING).toContain(l);
    }
  });
});
