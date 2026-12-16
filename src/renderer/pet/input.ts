import type { Point } from '../../shared/types';
import { InteractionTracker, type InteractionEvent } from '../../pet-engine/interaction';
import type { PetEngine } from '../../pet-engine/engine';
import type { PetScene } from './scene';
import type { CatAudio } from './audio';
import type { CatAPI } from '../../shared/types';

export interface InputDeps {
  scene: PetScene;
  engine: PetEngine;
  audio: CatAudio;
  api: CatAPI;
  onPettingChange?: (petting: boolean) => void;
}

/**
 * Wires DOM pointer events to the interaction tracker, engine reactions and
 * (in Electron) window dragging + hover-based click-through control.
 */
export class InputController {
  private readonly tracker = new InteractionTracker();
  private dragging = false;
  private dragStartScreen: Point | null = null;
  private hoverState = false;
  private pendingDelta: Point = { x: 0, y: 0 };
  private flushScheduled = false;

  get isDragging(): boolean {
    return this.dragging;
  }

  /** Coalesce drag movement to one window move per animation frame. */
  private flushDrag(): void {
    if (this.flushScheduled) return;
    this.flushScheduled = true;
    requestAnimationFrame(() => {
      this.flushScheduled = false;
      const d = this.pendingDelta;
      if (d.x !== 0 || d.y !== 0) {
        void this.deps.api.moveWindowBy(d.x, d.y).catch(() => undefined);
        d.x = 0;
        d.y = 0;
      }
    });
  }

  constructor(private readonly deps: InputDeps) {
    window.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onUp);
    window.addEventListener('dblclick', this.onDblClick);
    window.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private point(e: PointerEvent): Point {
    return { x: e.clientX, y: e.clientY };
  }

  private pressed = false;
  private hoverTimer: ReturnType<typeof setTimeout> = setTimeout(() => undefined, 0);

  private onDown = (e: PointerEvent): void => {
    const p = this.point(e);
    const onCat = this.deps.scene.isOverCat(p);
    this.pressed = true;
    this.tracker.sample({ point: p, buttonDown: true, onCat });
  };

  private onMove = (e: PointerEvent): void => {
    const p = this.point(e);
    const onCat = this.deps.scene.isOverCat(p);

    // hover reporting → click-through toggling
    if (onCat !== this.hoverState) {
      this.hoverState = onCat;
      clearTimeout(this.hoverTimer);
      this.hoverTimer = setTimeout(() => {
        void this.deps.api.reportHover(this.hoverState);
      }, 120);
    }

    const events = this.tracker.sample({ point: p, buttonDown: this.pressed || e.buttons > 0, onCat });
    for (const ev of events) this.dispatch(ev, p);
  };

  private onUp = (e: PointerEvent): void => {
    const p = this.point(e);
    this.pressed = false;
    const events = this.tracker.sample({
      point: p,
      buttonDown: false,
      onCat: this.deps.scene.isOverCat(p),
    });
    for (const ev of events) this.dispatch(ev, p);
    document.body.classList.remove('dragging');
  };

  private onDblClick = (e: MouseEvent): void => {
    const p = { x: e.clientX, y: e.clientY };
    if (!this.deps.scene.isOverCat(p)) return;
    this.deps.engine.machine.force('JUMPING');
    this.deps.audio.chirp();
    this.deps.scene.showBubble('boing!');
  };

  private dispatch(ev: InteractionEvent, _p: Point): void {
    const { scene, engine, audio, api } = this.deps;
    switch (ev.kind) {
      case 'click':
        engine.surprise();
        audio.meow(1 + Math.random() * 0.15);
        scene.showBubble('mrrp!');
        break;
      case 'double-click':
        engine.machine.force('JUMPING');
        audio.chirp();
        break;
      case 'pet-start':
        engine.pet();
        audio.purr(1600);
        scene.spawnHearts(5);
        scene.showBubble('purrrr~');
        this.deps.onPettingChange?.(true);
        break;
      case 'pet-end':
        this.deps.onPettingChange?.(false);
        break;
      case 'drag-start':
        this.dragging = true;
        this.dragStartScreen = ev.point;
        engine.drag();
        document.body.classList.add('dragging');
        scene.showBubble('wheee— put me down!');
        break;
      case 'drag-move':
        if (this.dragging) {
          // keep the engine position in sync so the window never snaps back
          // to its pre-drag location when window-follow resumes
          const pos = engine.mover.position;
          engine.mover.moveTo({ x: pos.x + ev.delta.x, y: pos.y + ev.delta.y });
          this.pendingDelta.x += ev.delta.x;
          this.pendingDelta.y += ev.delta.y;
          this.flushDrag();
        }
        break;
      case 'drag-end':
        if (this.dragging && this.dragStartScreen) {
          // flush any residual movement immediately
          if (this.pendingDelta.x !== 0 || this.pendingDelta.y !== 0) {
            void api.moveWindowBy(this.pendingDelta.x, this.pendingDelta.y).catch(() => undefined);
            this.pendingDelta = { x: 0, y: 0 };
          }
          const dropDist = Math.hypot(
            ev.point.x - this.dragStartScreen.x,
            ev.point.y - this.dragStartScreen.y,
          );
          engine.drop(dropDist);
          if (dropDist > 260) {
            audio.meow(0.8);
            scene.showBubble('ooof!');
          }
        }
        this.dragging = false;
        this.dragStartScreen = null;
        break;
    }
  }
}
