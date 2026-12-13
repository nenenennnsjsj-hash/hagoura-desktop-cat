import { describe, expect, it } from 'vitest';
import { Mover, clampToBounds } from '../pet-engine/movement';
import { mulberry32 } from '../shared/rng';

const bounds = { x: 0, y: 0, width: 1000, height: 800 };

describe('mover', () => {
  it('starts centred', () => {
    const m = new Mover(bounds);
    expect(m.position.x).toBe(500);
    expect(m.position.y).toBe(400);
  });

  it('moves toward a target and arrives', () => {
    const m = new Mover(bounds);
    m.setTarget({ x: 700, y: 400 });
    for (let i = 0; i < 240; i++) m.step(16, 100);
    expect(m.position.x).toBeGreaterThan(680);
    expect(m.position.x).toBeLessThan(720);
  });

  it('faces the movement direction', () => {
    const m = new Mover(bounds);
    m.setTarget({ x: 100, y: 400 });
    for (let i = 0; i < 20; i++) m.step(16, 100);
    expect(m.state.facing).toBe(-1);
    m.setTarget({ x: 900, y: 400 });
    for (let i = 0; i < 20; i++) m.step(16, 100);
    expect(m.state.facing).toBe(1);
  });

  it('never leaves the bounds', () => {
    const m = new Mover(bounds);
    m.setTarget({ x: -500, y: -500 });
    for (let i = 0; i < 300; i++) m.step(16, 200);
    expect(m.position.x).toBeGreaterThanOrEqual(30);
    expect(m.position.y).toBeGreaterThanOrEqual(30);
    expect(m.position.x).toBeLessThanOrEqual(bounds.width - 30);
    expect(m.position.y).toBeLessThanOrEqual(bounds.height - 30);
  });

  it('stops without a target', () => {
    const m = new Mover(bounds);
    m.setTarget({ x: 600, y: 400 });
    for (let i = 0; i < 30; i++) m.step(16, 100);
    const moving = Math.abs(m.state.vx) + Math.abs(m.state.vy);
    m.setTarget(null);
    for (let i = 0; i < 120; i++) m.step(16, 0);
    const stopped = Math.abs(m.state.vx) + Math.abs(m.state.vy);
    expect(stopped).toBeLessThan(moving);
    expect(stopped).toBeLessThan(1);
  });

  it('wanderTarget stays inside bounds', () => {
    const m = new Mover(bounds);
    const rng = mulberry32(8);
    for (let i = 0; i < 100; i++) {
      const t = m.wanderTarget(rng);
      expect(t.x).toBeGreaterThanOrEqual(24);
      expect(t.x).toBeLessThanOrEqual(bounds.width - 24);
      expect(t.y).toBeGreaterThanOrEqual(24);
      expect(t.y).toBeLessThanOrEqual(bounds.height - 24);
    }
  });

  it('wanderTarget hugs the desktop floor line (on the desktop, not mid-air)', () => {
    const m = new Mover(bounds);
    const rng = mulberry32(42);
    for (let i = 0; i < 100; i++) {
      const t = m.wanderTarget(rng);
      // near the bottom edge: the taskbar / desktop edge stroll band
      expect(t.y).toBeGreaterThan(bounds.height - 80);
      expect(t.y).toBeLessThanOrEqual(bounds.height - 42);
      expect(t.x).toBeGreaterThan(20);
      expect(t.x).toBeLessThan(bounds.width - 20);
    }
  });

  it('floorPoint lands on the floor line and clamps x', () => {
    const m = new Mover(bounds);
    expect(m.floorPoint(500)).toEqual({ x: 500, y: bounds.height - 42 });
    expect(m.floorPoint(-10).y).toBe(bounds.height - 42);
    expect(m.floorPoint(-10).x).toBe(30);
    expect(m.floorPoint(99999).x).toBe(bounds.width - 30);
  });

  it('moveTo clamps and clears velocity', () => {
    const m = new Mover(bounds);
    m.moveTo({ x: -100, y: 5000 });
    expect(m.position.x).toBe(30);
    expect(m.position.y).toBe(bounds.height - 30);
    expect(m.state.vx).toBe(0);
    expect(m.state.target).toBeNull();
  });
});

describe('clampToBounds', () => {
  const area = { x: 100, y: 50, width: 500, height: 400 };
  it('keeps a point inside', () => {
    expect(clampToBounds(200, 100, 80, 80, area)).toEqual({ x: 200, y: 100 });
  });
  it('clamps overflow on all sides', () => {
    expect(clampToBounds(-50, -50, 80, 80, area)).toEqual({ x: 100, y: 50 });
    expect(clampToBounds(1000, 1000, 80, 80, area)).toEqual({ x: 520, y: 370 });
  });
});
