# 🐱 Desktop Cat

An animated desktop cat companion that lives **on your desktop** — walking around,
napping, playing, reacting to clicks, pets and drags, and chatting in speech
bubbles. Built as a genuine **Electron** application with transparent,
always-on-top, click-through overlay windows.

Your cat is rendered from **your own cat's artwork**: the reference sheets are
sliced into 24 hand-built animations (96 frames) by a reproducible asset
pipeline, so the character keeps its exact markings, outfit and expressions.

## Features

- **True desktop pet** — frameless transparent overlay, always-on-top,
  multi-monitor aware, position persistence, click-through except over the cat
- **Autonomous behaviour engine** — weighted-random state machine
  (idle / walk / run / sit / sleep / play / groom / eat / knead / scratch /
  sneak / pounce / jump / follow-cursor / …) shaped by personality traits
- **Personality & needs** — playfulness, curiosity, laziness, affection,
  independence + drifting happiness / energy / affection stats
- **Interactions** — petting (hold), click, double-click jump, drag & drop with
  falling + sadness, feeding, playing, calling, sleeping
- **24 animations, 96 frames** — transparent, bottom-aligned sprite strips
  generated from your cat's reference art
- **Speech bubbles & hearts** — context-aware cute messages
- **Synthesized audio** — meows, purrs, chirps and crunches via Web Audio
  (no sound files, no cloud services, no subscriptions)
- **Premium control panel** — live preview, stats, personality sliders, sound,
  display, autostart, size, and reset
- **Secure by default** — context isolation, sandboxed renderers, validated IPC
  (zod), strict CSP, custom `catfile:` asset protocol with path-traversal guard

## Quick start

```bash
npm install
npm run build        # bundle main + preload + renderer
npm start            # run the app
```

Development (hot reload):

```bash
npm run dev          # vite dev server → browser preview of the pet + panel
npm run dev:app      # full Electron app against the vite dev server
```

Tests & checks:

```bash
npm test             # 62 unit tests (engine, schemas, manifest, interactions)
npm run typecheck    # tsc --noEmit
npm run lint         # eslint
npm run smoke        # headless Electron smoke test (Linux: needs xvfb-run)
```

Installers:

```bash
npm run dist:win     # Windows NSIS installer + zip  (Wine-free, see docs)
npm run dist:linux   # Linux AppImage
npm run dist         # all configured targets for the host platform
```

## Scripts overview

| Script | Purpose |
| --- | --- |
| `dev` | Vite dev server (browser preview of the exact pet renderer) |
| `dev:app` | Build main/preload once, then run Electron with HMR renderer |
| `build` | Production bundle (esbuild main/preload + vite renderer) |
| `start` | Build + run the desktop app |
| `test` / `test:watch` | Vitest unit suite |
| `typecheck` / `lint` / `format` | Static analysis |
| `smoke` | Launches the real app headless and self-tests startup |
| `assets` | Re-runs the Python sprite pipeline over the reference art |
| `dist`, `dist:win`, `dist:linux` | Packaging |

## Repository layout

```
assets/cat/            character assets (references, frames, spritesheets, manifest, icons)
docs/                  installation, development, testing, dependencies, discovery reports
scripts/               build / dev / packaging helpers
src/shared/            types, constants, zod schemas, seeded rng, speech lines
src/main/              Electron main: windows, tray, IPC, protocol, displays, autostart
src/preload/           secure contextBridge API
src/pet-engine/        state machine, behaviour scheduler, stats, movement, interaction
src/animation/         PixiJS sprite loading + crossfade animation controller
src/renderer/pet/      the desktop pet renderer (PixiJS + Web Audio + input)
src/renderer/panel/    the React control panel (Tailwind + Zustand + Lucide)
src/storage/           electron-store backed settings
src/tests/             vitest suite
tools/asset_pipeline.py  sprite-sheet slicing & cutout pipeline
```

## Documentation

- [Installation guide](docs/INSTALLATION.md)
- [Development & architecture](docs/DEVELOPMENT.md)
- [Testing report](docs/TESTING.md)
- [Dependency manifest](docs/DEPENDENCIES.md)
- [Character identity spec](docs/CHARACTER_SPEC.md)
- [Skills & tooling discovery report](docs/SKILLS_DISCOVERY.md)

Made with ♥ for a very good cat.
