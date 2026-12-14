import './style.css';
import { PetEngine } from '../../pet-engine/engine';
import { mulberry32 } from '../../shared/rng';
import type { AppSettings, Point } from '../../shared/types';
import { PetScene } from './scene';
import { CatAudio } from './audio';
import { InputController } from './input';
import { getCatAPI } from './browser-fallback';

async function bootstrap(): Promise<void> {
  const api = getCatAPI();
  const isElectron = api.isElectron;
  if (!isElectron) {
    document.body.classList.add('browser-preview');
    document.title = 'Desktop Cat — browser preview';
  }

  const settings = await api.getSettings();
  const manifest = await api.getManifest();

  // engine works in screen coordinates; in browser mode the page is the world
  const world = isElectron
    ? await api.getDisplays().then((ds) => {
        const d = ds.find((x) => x.isPrimary) ?? ds[0];
        return d.workArea;
      })
    : { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight };

  const engine = new PetEngine(mulberry32(Date.now() & 0xffffffff), world, {
    onBubble: (text) => {
      if (currentSettings.bubblesEnabled) scene.showBubble(text);
    },
    onStateChange: (_from, to) => {
      onStateChanged(to);
    },
    onStats: () => persistStats(),
  });

  let currentSettings: AppSettings = settings;
  engine.setTraits(settings.traits);
  engine.stats = { ...settings.stats };

  // persist drifting stats every 30 s (survives restarts)
  let lastStatsSave = 0;
  let lastWinX = Number.NaN;
  let lastWinY = Number.NaN;
  const persistStats = (force = false): void => {
    const now = Date.now();
    if (force || now - lastStatsSave > 30_000) {
      lastStatsSave = now;
      void api.setSetting('stats', { ...engine.stats }).catch(() => undefined);
    }
  };

  const scene = await PetScene.create(
    document.getElementById('stage')!,
    manifest,
    (rel) => api.getAssetUrl(`cat/${rel}`),
    {
      onFrame: (dtMs) => {
        if (!currentSettings.paused) {
          engine.tick({
            dtMs,
            pointer: pointerScreen,
            pointerOnCat: hoverCat,
            paused: currentSettings.paused,
          });
        }
        // keep the sprite + window in sync with the engine
        const anim = engine.animationName();
        scene.play(anim);
        scene.setFlip(engine.mover.state.facing === -1);
        if (isElectron && !input.isDragging) {
          const p = engine.mover.position;
          const tx = p.x - window.innerWidth / 2;
          const ty = p.y - window.innerHeight * 0.92;
          // skip IPC entirely while the cat is standing still
          if (Number.isNaN(lastWinX) || Math.abs(tx - lastWinX) > 0.5 || Math.abs(ty - lastWinY) > 0.5) {
            lastWinX = tx;
            lastWinY = ty;
            void api.moveWindowTo(tx, ty).catch(() => undefined);
          }
        }
      },
    },
  );

  const audio = new CatAudio();
  audio.setVolume(settings.volume);
  audio.setMuted(!settings.soundEnabled);

  let hoverCat = false;
  let pointerScreen: Point | null = null;

  const input = new InputController({
    scene,
    engine,
    audio,
    api,
    onPettingChange: (petting) => {
      if (petting && currentSettings.soundEnabled) audio.purr(1800);
    },
  });

  window.addEventListener('pointermove', (e) => {
    pointerScreen = isElectron ? { x: e.screenX, y: e.screenY } : { x: e.clientX, y: e.clientY };
    hoverCat = scene.isOverCat({ x: e.clientX, y: e.clientY });
    // window-level hover pass-through handled inside InputController
  });
  window.addEventListener('pointerleave', () => {
    pointerScreen = null;
  });

  function onStateChanged(to: string): void {
    if (!currentSettings.soundEnabled) return;
    if (to === 'BEING_PETTED') audio.purr(1400);
    else if (to === 'SURPRISED') audio.meow(1.1);
    else if (to === 'EATING') audio.crunch(4);
    else if (to === 'LOVED') {
      scene.spawnHearts(6);
      audio.meow(0.95);
    }
  }

  // settings hot-reload from the control panel
  api.onSettingsChanged((s) => {
    currentSettings = s;
    engine.setTraits(s.traits);
    audio.setVolume(s.volume);
    audio.setMuted(!s.soundEnabled);
    scene.controller.setScale(s.scale);
  });

  // commands from the control panel
  api.onEngineCommand((cmd) => {
    switch (cmd.type) {
      case 'call':
        engine.call();
        audio.meow(1.05);
        scene.showBubble('coming!');
        break;
      case 'feed':
        engine.feed();
        audio.crunch(5);
        scene.showBubble('nom nom!');
        break;
      case 'play':
        engine.play();
        audio.chirp();
        scene.showBubble('let\'s play!');
        break;
      case 'pet':
        engine.pet();
        audio.purr(1800);
        scene.spawnHearts(5);
        break;
      case 'sleep':
        engine.sleep();
        scene.showBubble('zZz...');
        break;
      case 'wake':
        engine.wake();
        audio.meow(0.9);
        break;
      case 'reset-stats':
        engine.stats = { happiness: 75, energy: 80, affection: 60 };
        persistStats(true);
        break;
    }
  });

  // smoke tests & debugging hook
  (window as unknown as { __desktopCat: unknown }).__desktopCat = {
    engine,
    scene,
    audio,
    get state() {
      return engine.state;
    },
  };
  (window as unknown as { __desktopCatReady: boolean }).__desktopCatReady = true;

  // first clip + greeting
  scene.play('idle', { restart: true });
  window.setTimeout(() => {
    scene.showBubble(`hi! I'm ${currentSettings.petName}~`);
    if (currentSettings.soundEnabled) audio.meow(1);
  }, 600);

  // flush stats when the window goes away
  window.addEventListener('beforeunload', () => persistStats(true));
}

void bootstrap();
