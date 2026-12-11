import type { Point } from '../shared/types';

export interface PointerSample {
  point: Point;
  buttonDown: boolean;
  onCat: boolean;
}

export type InteractionEvent =
  | { kind: 'click'; point: Point }
  | { kind: 'double-click'; point: Point }
  | { kind: 'pet-start'; point: Point }
  | { kind: 'pet-end'; point: Point }
  | { kind: 'drag-start'; point: Point }
  | { kind: 'drag-move'; point: Point; delta: Point }
  | { kind: 'drag-end'; point: Point; wasDropped: boolean };

const DRAG_THRESHOLD_PX = 8;
const PET_HOLD_MS = 280;

/**
 * Turns raw pointer samples into semantic interaction events. Pure class so
 * the gesture logic is unit-testable without a DOM.
 */
export class InteractionTracker {
  private downAt: Point | null = null;
  private downTime = 0;
  private dragging = false;
  private petting = false;
  private lastPoint: Point | null = null;
  private lastClickAt = Number.NEGATIVE_INFINITY;
  private holdAccum = 0;
  private prevButtonDown = false;

  constructor(private readonly now: () => number = () => Date.now()) {}

  get isDragging(): boolean {
    return this.dragging;
  }

  get isPetting(): boolean {
    return this.petting;
  }

  /** Feed a pointer sample; returns zero or more semantic events. */
  sample(s: PointerSample): InteractionEvent[] {
    const out: InteractionEvent[] = [];
    const { point, buttonDown, onCat } = s;
    // a "press" can only begin on an up→down transition (not mid-gesture)
    const freshPress = buttonDown && !this.prevButtonDown;

    if (freshPress && onCat) {
      // fresh press on the cat
      this.downAt = point;
      this.downTime = this.now();
      this.lastPoint = point;
      this.holdAccum = 0;
    } else if (buttonDown && this.downAt) {
      const dist = Math.hypot(point.x - this.downAt.x, point.y - this.downAt.y);
      if (this.dragging) {
        const delta = {
          x: point.x - (this.lastPoint?.x ?? point.x),
          y: point.y - (this.lastPoint?.y ?? point.y),
        };
        out.push({ kind: 'drag-move', point, delta });
      } else if (dist > DRAG_THRESHOLD_PX) {
        this.dragging = true;
        this.petting = false;
        out.push({ kind: 'drag-start', point: this.downAt });
      } else {
        this.holdAccum = this.now() - this.downTime;
        if (this.holdAccum >= PET_HOLD_MS && !this.petting) {
          this.petting = true;
          out.push({ kind: 'pet-start', point });
        }
      }
      this.lastPoint = point;
    } else if (!buttonDown && this.downAt) {
      // release
      const pressDur = this.now() - this.downTime;
      const dist = Math.hypot(point.x - this.downAt.x, point.y - this.downAt.y);
      if (this.dragging) {
        out.push({ kind: 'drag-end', point, wasDropped: dist > DRAG_THRESHOLD_PX });
      } else if (this.petting) {
        out.push({ kind: 'pet-end', point });
      } else if (pressDur < 400 && dist < DRAG_THRESHOLD_PX && onCat) {
        const sinceLast = this.now() - this.lastClickAt;
        if (sinceLast < 350) {
          out.push({ kind: 'double-click', point });
          this.lastClickAt = 0;
        } else {
          out.push({ kind: 'click', point });
          this.lastClickAt = this.now();
        }
      }
      this.downAt = null;
      this.dragging = false;
      this.petting = false;
      this.lastPoint = null;
    }

    this.prevButtonDown = buttonDown;
    return out;
  }
}
