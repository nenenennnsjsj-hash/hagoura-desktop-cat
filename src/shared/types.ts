/** Shared type definitions used across main, preload and renderer. */

export type PetStateName =
  | 'IDLE'
  | 'WALKING'
  | 'RUNNING'
  | 'SITTING'
  | 'SLEEPING'
  | 'PLAYING'
  | 'GROOMING'
  | 'FOLLOWING_CURSOR'
  | 'BEING_PETTED'
  | 'SURPRISED'
  | 'JUMPING'
  | 'STRETCHING'
  | 'EATING'
  | 'DRINKING'
  | 'SCRATCHING'
  | 'KNEADING'
  | 'SNEAKING'
  | 'POUNCING'
  | 'DRAGGED'
  | 'FALLING'
  | 'LOVED'
  | 'SAD'
  | 'WINDOW_GAZING';

export interface PersonalityTraits {
  /** 0-100 how eagerly the cat plays */
  playfulness: number;
  /** 0-100 how much it explores and follows the cursor */
  curiosity: number;
  /** 0-100 how often it sleeps / sits still */
  laziness: number;
  /** 0-100 how much it enjoys being petted */
  affection: number;
  /** 0-100 how often it wanders off on its own */
  independence: number;
}

export interface PetStats {
  happiness: number;
  energy: number;
  affection: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DisplayInfo {
  id: number;
  bounds: Bounds;
  workArea: Bounds;
  scaleFactor: number;
  isPrimary: boolean;
}

export interface AppSettings {
  petName: string;
  soundEnabled: boolean;
  volume: number;
  bubblesEnabled: boolean;
  clickThrough: boolean;
  paused: boolean;
  visible: boolean;
  autostart: boolean;
  alwaysOnTop: boolean;
  scale: number;
  traits: PersonalityTraits;
  stats: PetStats;
  windowX: number | null;
  windowY: number | null;
}

export interface AnimationInfo {
  name: string;
  file: string;
  frames: number;
  frameWidth: number;
  frameHeight: number;
  fps: number;
  loop: boolean;
}

export interface AssetManifest {
  version: number;
  generated: string;
  character: Record<string, string>;
  animations: Record<string, AnimationInfo>;
}

/** API exposed to renderers through the preload bridge. */
export interface CatAPI {
  getSettings(): Promise<AppSettings>;
  setSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]): Promise<AppSettings>;
  resetSettings(): Promise<AppSettings>;
  onSettingsChanged(cb: (s: AppSettings) => void): () => void;
  getManifest(): Promise<AssetManifest>;
  getAssetUrl(relPath: string): string;
  getDisplays(): Promise<DisplayInfo[]>;
  moveWindowTo(x: number, y: number): Promise<Point>;
  moveWindowBy(dx: number, dy: number): Promise<Point>;
  setIgnoreMouseEvents(ignore: boolean): Promise<void>;
  reportHover(overCat: boolean): Promise<void>;
  openPanel(): Promise<void>;
  hidePet(): Promise<void>;
  showPet(): Promise<void>;
  quitApp(): Promise<void>;
  onEngineCommand(cb: (cmd: { type: string }) => void): () => void;
  sendEngineCommand(cmd: { type: string }): Promise<void>;
  isElectron: boolean;
  platform: string;
}
