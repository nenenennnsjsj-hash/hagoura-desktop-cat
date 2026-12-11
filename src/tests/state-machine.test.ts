import { describe, expect, it } from 'vitest';
import { StateMachine, canTransition, isAmbient } from '../pet-engine/state-machine';
import { mulberry32 } from '../shared/rng';

describe('state machine', () => {
  it('starts in IDLE by default', () => {
    const m = new StateMachine(mulberry32(1));
    expect(m.state).toBe('IDLE');
  });

  it('transitions between ambient states', () => {
    const m = new StateMachine(mulberry32(2));
    expect(m.go('WALKING')).toBe(true);
    expect(m.state).toBe('WALKING');
    expect(m.go('SITTING')).toBe(true);
  });

  it('blocks SLEEPING → RUNNING but allows SLEEPING → IDLE', () => {
    expect(canTransition('SLEEPING', 'RUNNING')).toBe(false);
    expect(canTransition('SLEEPING', 'IDLE')).toBe(true);
    expect(canTransition('SLEEPING', 'STRETCHING')).toBe(true);
  });

  it('sleep cannot go straight to playing', () => {
    const m = new StateMachine(mulberry32(3), 'SLEEPING');
    expect(m.go('PLAYING')).toBe(false);
    expect(m.state).toBe('SLEEPING');
  });

  it('drama states return only to sensible states', () => {
    expect(canTransition('SURPRISED', 'WALKING')).toBe(false);
    expect(canTransition('SURPRISED', 'IDLE')).toBe(true);
    expect(canTransition('SURPRISED', 'BEING_PETTED')).toBe(true);
  });

  it('force always works (interaction interrupts)', () => {
    const m = new StateMachine(mulberry32(4), 'SLEEPING');
    expect(m.force('DRAGGED')).toBe(true);
    expect(m.state).toBe('DRAGGED');
  });

  it('emits change events', () => {
    const m = new StateMachine(mulberry32(5));
    const seen: string[] = [];
    m.onChange((from, to) => seen.push(`${from}->${to}`));
    m.go('RUNNING');
    m.force('SURPRISED');
    expect(seen).toEqual(['IDLE->RUNNING', 'RUNNING->SURPRISED']);
  });

  it('tick reports duration expiry', () => {
    const m = new StateMachine(mulberry32(6));
    expect(m.tick(50)).toBe(false);
    expect(m.tick(1_000_000)).toBe(true);
  });

  it('durations are sane for every state', () => {
    const m = new StateMachine(mulberry32(7));
    const states = [
      'IDLE', 'WALKING', 'RUNNING', 'SITTING', 'SLEEPING', 'PLAYING', 'GROOMING',
      'STRETCHING', 'EATING', 'DRINKING', 'SCRATCHING', 'KNEADING', 'SNEAKING',
      'POUNCING', 'JUMPING', 'FOLLOWING_CURSOR', 'WINDOW_GAZING', 'BEING_PETTED',
      'SURPRISED', 'DRAGGED', 'FALLING', 'LOVED', 'SAD',
    ] as const;
    for (const s of states) {
      const d = m.rollDuration(s);
      expect(d).toBeGreaterThan(200);
      expect(d).toBeLessThan(60_000);
    }
  });

  it('isAmbient partitions states', () => {
    expect(isAmbient('IDLE')).toBe(true);
    expect(isAmbient('WALKING')).toBe(true);
    expect(isAmbient('DRAGGED')).toBe(false);
    expect(isAmbient('SAD')).toBe(false);
  });
});
