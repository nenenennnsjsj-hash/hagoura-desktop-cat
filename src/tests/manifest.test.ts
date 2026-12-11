import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { manifestSchema } from '../shared/schemas';

const ASSETS = join(__dirname, '..', '..', 'assets', 'cat');

describe('asset manifest', () => {
  const manifest = JSON.parse(readFileSync(join(ASSETS, 'manifest.json'), 'utf8'));

  it('validates against the schema', () => {
    const parsed = manifestSchema.safeParse(manifest);
    expect(parsed.success).toBe(true);
  });

  it('has all 24 animations with 4 frames each', () => {
    const anims = Object.values(manifest.animations) as { name: string; frames: number }[];
    expect(anims.length).toBe(24);
    for (const a of anims) {
      expect(a.frames, `${a.name} frames`).toBe(4);
    }
  });

  it('includes the core locomotion + emotion clips', () => {
    const names = Object.keys(manifest.animations);
    for (const required of [
      'idle', 'walk', 'run', 'sit', 'sleep', 'jump', 'play', 'stretch', 'groom',
      'eat', 'drink', 'petting', 'love', 'surprise', 'angry', 'sad', 'drag', 'fall',
    ]) {
      expect(names, `missing ${required}`).toContain(required);
    }
  });

  it('every sprite strip exists and has positive dimensions', () => {
    const anims = Object.values(manifest.animations) as {
      file: string;
      frameWidth: number;
      frameHeight: number;
      fps: number;
    }[];
    for (const a of anims) {
      const p = join(ASSETS, a.file);
      expect(existsSync(p), `${a.file} missing`).toBe(true);
      expect(a.frameWidth).toBeGreaterThan(0);
      expect(a.frameHeight).toBeGreaterThan(0);
      expect(a.fps).toBeGreaterThan(0);
    }
  });

  it('character identity is documented', () => {
    expect(Object.keys(manifest.character).length).toBeGreaterThan(3);
    expect(manifest.character.fur).toBeTruthy();
  });
});
