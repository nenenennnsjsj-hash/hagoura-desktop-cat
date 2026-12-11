import { AnimatedSprite, Container } from 'pixi.js';
import type { SpriteLibrary } from './sprite-loader';

const FADE_MS = 160;

/**
 * Plays named animations on a sprite with a short crossfade ("animation
 * blending") when switching clips. The sprite is bottom-centre anchored so the
 * cat's ground line stays put across clips of different sizes.
 */
export class AnimationController {
  readonly root = new Container();
  private current: AnimatedSprite | null = null;
  private fading: AnimatedSprite | null = null;
  private fadeElapsed = FADE_MS;
  private currentName = '';
  private scale = 1;

  constructor(private readonly library: SpriteLibrary) {
    this.root.sortableChildren = false;
  }

  get animation(): string {
    return this.currentName;
  }

  setScale(s: number): void {
    this.scale = s;
    this.root.scale.set(s);
  }

  /** Play a clip (no-op if already current). */
  play(name: string, opts: { restart?: boolean } = {}): void {
    if (name === this.currentName && !opts.restart && this.current) return;
    const anim = this.library.get(name);

    const sprite = new AnimatedSprite(anim.frames, false);
    sprite.anchor.set(0.5, 1);
    sprite.animationSpeed = anim.info.fps / 60;
    sprite.loop = anim.info.loop;
    sprite.onComplete = () => {
      if (!anim.info.loop) {
        // hold last frame of one-shot clips
        sprite.gotoAndStop(anim.frames.length - 1);
      }
    };

    // crossfade: old sprite fades out above the new one
    if (this.current) {
      this.fading?.destroy();
      this.fading = this.current;
      this.fadeElapsed = 0;
    }

    this.current = sprite;
    this.currentName = name;
    this.root.addChild(sprite);
    sprite.gotoAndPlay(0);
  }

  /** Advance blending; call every frame. */
  update(dtMs: number): void {
    if (this.fading) {
      this.fadeElapsed += dtMs;
      const t = Math.min(1, this.fadeElapsed / FADE_MS);
      this.fading.alpha = 1 - t;
      if (t >= 1) {
        this.fading.destroy();
        this.fading = null;
        if (this.current) this.current.alpha = 1;
      } else if (this.current) {
        this.current.alpha = t;
      }
    }
  }

  setFlip(horizontal: boolean): void {
    this.root.scale.x = (horizontal ? -1 : 1) * this.scale;
    this.root.scale.y = this.scale;
  }

  destroy(): void {
    this.current?.destroy();
    this.fading?.destroy();
    this.root.destroy({ children: true });
  }
}
