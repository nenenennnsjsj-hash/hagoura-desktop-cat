import type { Bounds, Point } from '../shared/types';

export interface MoverState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  target: Point | null;
}

export const WALK_SPEED = 46; // px/s
export const RUN_SPEED = 132;
export const FOLLOW_SPEED = 88;
export const FALL_SPEED = 420; // px/s while descending to the floor line
export const ARRIVE_EPSILON = 6;
/** Y offset of the desktop "floor line" above the bottom edge of the bounds. */
export const FLOOR_OFFSET = 42;

/**
 * 2-D movement with soft acceleration toward a target, wall bouncing and
 * facing flips. Pure class — no DOM/IPC — so it is fully unit-testable.
 */
export class Mover {
  readonly bounds: Bounds;
  readonly state: MoverState;

  constructor(bounds: Bounds, start?: Point) {
    this.bounds = bounds;
    this.state = {
      x: start?.x ?? bounds.x + bounds.width / 2,
      y: start?.y ?? bounds.y + bounds.height / 2,
      vx: 0,
      vy: 0,
      facing: 1,
      target: null,
    };
  }

  get position(): Point {
    return { x: this.state.x, y: this.state.y };
  }

  setTarget(p: Point | null): void {
    this.state.target = p;
  }

  /**
   * Pick a random wander target inside bounds. The cat lives ON the desktop
   * surface (Shimeji-style): targets hug the floor line - the taskbar /
   * desktop edge - across the full width, instead of floating mid-air.
   * Dragging and cursor-following can still take the pet anywhere.
   */
  wanderTarget(rand: () => number): Point {
    const b = this.bounds;
    const y = b.y + b.height - FLOOR_OFFSET - rand() * 14;
    return {
      x: b.x + 24 + rand() * (b.width - 48),
      y: Math.min(b.y + b.height - 24, Math.max(b.y + 24, y)),
    };
  }

  /** Floor line point below (or near) the given x - used when falling. */
  floorPoint(x: number): Point {
    const b = this.bounds;
    return {
      x: Math.min(b.x + b.width - 30, Math.max(b.x + 30, x)),
      y: b.y + b.height - FLOOR_OFFSET,
    };
  }

  setFacing(dir: 1 | -1): void {
    this.state.facing = dir;
  }

  faceToward(x: number): void {
    if (Math.abs(x - this.state.x) > 2) {
      this.state.facing = x > this.state.x ? 1 : -1;
    }
  }

  /**
   * Advance movement.
   * @param speed max speed in px/s (0 stops the cat where it is)
   */
  step(dtMs: number, speed: number): void {
    const s = this.state;
    const dt = Math.min(dtMs, 100) / 1000;
    const b = this.bounds;

    if (s.target && speed > 0) {
      const dx = s.target.x - s.x;
      const dy = s.target.y - s.y;
      const dist = Math.hypot(dx, dy);
      const step = speed * dt;
      // arrive exactly: snap within one step so the cat never coasts INTO the floor line
      if (dist < ARRIVE_EPSILON || dist <= step) {
        s.x = s.target.x;
        s.y = s.target.y;
        s.target = null;
        s.vx = 0;
        s.vy = 0;
      } else {
        const desiredVx = (dx / dist) * speed;
        const desiredVy = (dy / dist) * speed;
        // soft steering
        s.vx += (desiredVx - s.vx) * Math.min(1, dt * 5);
        s.vy += (desiredVy - s.vy) * Math.min(1, dt * 5);
        this.faceToward(s.target.x);
      }
    } else {
      s.vx *= Math.max(0, 1 - dt * 4);
      s.vy *= Math.max(0, 1 - dt * 4);
    }

    s.x += s.vx * dt;
    s.y += s.vy * dt;

    // wall bounce: clamp and kill inward velocity
    const minX = b.x + 30;
    const maxX = b.x + b.width - 30;
    const minY = b.y + 30;
    const maxY = b.y + b.height - 30;
    if (s.x < minX) {
      s.x = minX;
      s.vx = Math.abs(s.vx) * 0.4;
      s.target = null;
    } else if (s.x > maxX) {
      s.x = maxX;
      s.vx = -Math.abs(s.vx) * 0.4;
      s.target = null;
    }
    if (s.y < minY) {
      s.y = minY;
      s.vy = Math.abs(s.vy) * 0.4;
      s.target = null;
    } else if (s.y > maxY) {
      s.y = maxY;
      s.vy = -Math.abs(s.vy) * 0.4;
      s.target = null;
    }
  }

  /** Teleport (used when the user drags the pet). */
  moveTo(p: Point): void {
    const b = this.bounds;
    this.state.x = Math.min(b.x + b.width - 30, Math.max(b.x + 30, p.x));
    this.state.y = Math.min(b.y + b.height - 30, Math.max(b.y + 30, p.y));
    this.state.vx = 0;
    this.state.vy = 0;
    this.state.target = null;
  }
}

/** Clamp a desired window position into a display work area. */
export function clampToBounds(x: number, y: number, w: number, h: number, b: Bounds): Point {
  return {
    x: Math.min(b.x + b.width - w, Math.max(b.x, x)),
    y: Math.min(b.y + b.height - h, Math.max(b.y, y)),
  };
}
