import { Assets, Rectangle, Texture } from 'pixi.js';
import type { AnimationInfo, AssetManifest } from '../shared/types';

export interface LoadedAnimation {
  info: AnimationInfo;
  frames: Texture[];
}

/**
 * Loads animation strips (one horizontal row of uniform frames) described by
 * the asset manifest and slices them into Pixi textures.
 */
export class SpriteLibrary {
  private readonly loaded = new Map<string, LoadedAnimation>();
  private manifest: AssetManifest | null = null;

  constructor(private readonly assetUrl: (rel: string) => string) {}

  async load(manifest: AssetManifest): Promise<void> {
    this.manifest = manifest;
    const entries = Object.entries(manifest.animations);
    await Promise.all(entries.map(([name, info]) => this.loadOne(name, info)));
  }

  private async loadOne(name: string, info: AnimationInfo): Promise<void> {
    const url = this.assetUrl(info.file);
    const strip: Texture = await Assets.load(url);
    const frames: Texture[] = [];
    for (let i = 0; i < info.frames; i++) {
      frames.push(
        new Texture({
          source: strip.source,
          frame: new Rectangle(i * info.frameWidth, 0, info.frameWidth, info.frameHeight),
        }),
      );
    }
    this.loaded.set(name, { info, frames });
  }

  get(name: string): LoadedAnimation {
    const anim = this.loaded.get(name);
    if (!anim) {
      const fallback = this.loaded.get('idle');
      if (!fallback) throw new Error('sprite library not loaded');
      return fallback;
    }
    return anim;
  }

  has(name: string): boolean {
    return this.loaded.has(name);
  }

  get names(): string[] {
    return [...this.loaded.keys()];
  }

  get assetManifest(): AssetManifest | null {
    return this.manifest;
  }
}
