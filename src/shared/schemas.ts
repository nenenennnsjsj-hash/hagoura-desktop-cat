import { z } from 'zod';

export const traitsSchema = z.object({
  playfulness: z.number().min(0).max(100),
  curiosity: z.number().min(0).max(100),
  laziness: z.number().min(0).max(100),
  affection: z.number().min(0).max(100),
  independence: z.number().min(0).max(100),
}).strict();

export const petStatsSchema = z.object({
  happiness: z.number().min(0).max(100),
  energy: z.number().min(0).max(100),
  affection: z.number().min(0).max(100),
}).strict();

export const settingsSchema = z.object({
  petName: z.string().min(1).max(32),
  soundEnabled: z.boolean(),
  volume: z.number().min(0).max(1),
  bubblesEnabled: z.boolean(),
  clickThrough: z.boolean(),
  paused: z.boolean(),
  visible: z.boolean(),
  autostart: z.boolean(),
  alwaysOnTop: z.boolean(),
  scale: z.number().min(0.5).max(2),
  traits: traitsSchema,
  stats: petStatsSchema,
  windowX: z.number().nullable(),
  windowY: z.number().nullable(),
});

export const settingsPatchSchema = settingsSchema.partial().strict();

export const animationInfoSchema = z.object({
  name: z.string(),
  file: z.string(),
  frames: z.number().int().positive(),
  frameWidth: z.number().int().positive(),
  frameHeight: z.number().int().positive(),
  fps: z.number().positive(),
  loop: z.boolean(),
});

export const manifestSchema = z.object({
  version: z.number().int(),
  generated: z.string(),
  character: z.record(z.string()),
  animations: z.record(animationInfoSchema),
});

export const windowMoveSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
});

export const windowDeltaSchema = z.object({
  dx: z.number().finite(),
  dy: z.number().finite(),
});

export const hoverSchema = z.object({
  overCat: z.boolean(),
});

export const engineCommandSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('call') }),
  z.object({ type: z.literal('feed') }),
  z.object({ type: z.literal('play') }),
  z.object({ type: z.literal('pet') }),
  z.object({ type: z.literal('sleep') }),
  z.object({ type: z.literal('wake') }),
  z.object({ type: z.literal('reset-stats') }),
]);
