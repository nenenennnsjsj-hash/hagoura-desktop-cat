// Enable PixiJS shader compilation in CSP-restricted contexts (Electron
// sandboxed renderers block eval). Must load before any Application exists.
import 'pixi.js/unsafe-eval';
import { Application, Ticker } from 'pixi.js';
import { AnimationController } from '../../animation/animation-controller';
import { SpriteLibrary } from '../../animation/sprite-loader';
import type { AssetManifest, Point } from '../../shared/types';

export interface SceneCallbacks {
  onFrame?: (dtMs: number) => void;
}

/**
 * The pet scene: a transparent Pixi canvas with the animated cat, plus DOM
 * speech bubbles and floating hearts layered above it.
 */
export class PetScene {
  readonly app = new Application();
  readonly library: SpriteLibrary;
  readonly controller: AnimationController;
  private readonly bubbleEl: HTMLElement;
  private readonly heartsEl: HTMLElement;
  private bubbleTimer: number | null = null;

  private constructor(assetUrl: (rel: string) => string) {
    this.bubbleEl = document.getElementById('bubble')!;
    this.heartsEl = document.getElementById('hearts')!;
    this.library = new SpriteLibrary(assetUrl);
    this.controller = new AnimationController(this.library);
  }

  static async create(
    stageEl: HTMLElement,
    manifest: AssetManifest,
    assetUrl: (rel: string) => string,
    callbacks: SceneCallbacks = {},
  ): Promise<PetScene> {
    const scene = new PetScene(assetUrl);
    await scene.app.init({
      backgroundAlpha: 0,
      resizeTo: stageEl,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
    });
    stageEl.appendChild(scene.app.canvas);
    await scene.library.load(manifest);
    scene.app.stage.addChild(scene.controller.root);
    scene.centerCat();

    scene.app.ticker.add((ticker: Ticker) => {
      const dtMs = ticker.deltaMS;
      scene.controller.update(dtMs);
      callbacks.onFrame?.(dtMs);
    });

    return scene;
  }

  /** Cat anchored bottom-centre of the window, slightly above the edge. */
  centerCat(): void {
    const w = this.app.screen.width;
    const h = this.app.screen.height;
    this.controller.root.position.set(w / 2, h * 0.92);
  }

  play(name: string, opts: { restart?: boolean } = {}): void {
    this.controller.play(name, opts);
    this.centerCat();
  }

  setFlip(horizontal: boolean): void {
    this.controller.setFlip(horizontal);
  }

  showBubble(text: string, durationMs = 3200): void {
    if (!this.bubbleEl) return;
    this.bubbleEl.textContent = text;
    this.bubbleEl.classList.remove('hidden');
    this.bubbleEl.classList.remove('pop');
    void this.bubbleEl.offsetWidth; // restart the pop animation
    this.bubbleEl.classList.add('pop');
    if (this.bubbleTimer) window.clearTimeout(this.bubbleTimer);
    this.bubbleTimer = window.setTimeout(() => {
      this.bubbleEl.classList.add('hidden');
    }, durationMs);
  }

  spawnHearts(count = 4): void {
    if (!this.heartsEl) return;
    for (let i = 0; i < count; i++) {
      const el = document.createElement('div');
      el.className = 'heart-float';
      el.textContent = ['❤', '💕', '♥', '🩷'][i % 4];
      el.style.left = `${38 + Math.random() * 30}%`;
      el.style.top = `${30 + Math.random() * 22}%`;
      el.style.animationDelay = `${i * 0.12}s`;
      this.heartsEl.appendChild(el);
      window.setTimeout(() => el.remove(), 2200);
    }
  }

  /** Hit test: is the point (in css px) over the cat sprite? */
  isOverCat(p: Point): boolean {
    const bounds = this.controller.root.getBounds();
    const pad = 18;
    return (
      p.x >= bounds.x - pad &&
      p.x <= bounds.x + bounds.width + pad &&
      p.y >= bounds.y - pad &&
      p.y <= bounds.y + bounds.height + pad
    );
  }
}
