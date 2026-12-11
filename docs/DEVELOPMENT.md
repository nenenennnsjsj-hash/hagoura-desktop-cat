# Development Guide

## Architecture

```
┌────────────────────────────── Electron main ──────────────────────────────┐
│  index.ts (lifecycle, smoke mode)                                         │
│  windows/petWindow.ts ─── transparent, always-on-top, click-through       │
│  windows/controlPanel.ts ─ React settings window                           │
│  ipc/index.ts ──────────── zod-validated, whitelisted channels             │
│  assets.ts ─────────────── catfile: protocol (path-traversal guarded)      │
│  tray.ts · system/displays.ts · system/autostart.ts                        │
│  storage/settings-store.ts ─ electron-store + zod round-trip               │
└───────────────▲──────────────────────────────────────────▲────────────────┘
                │ contextBridge (sandboxed preload)        │
┌───────────────┴──────────────────────────┐ ┌─────────────┴───────────────┐
│ pet renderer (pet/index.html)            │ │ panel renderer (React)      │
│  scene.ts ──────── PixiJS + DOM bubbles  │ │  Zustand ⇄ settings IPC     │
│  animation/ ────── strip loader +        │ │  pages: dashboard,          │
│                   crossfade controller   │ │   personality, settings,    │
│  pet-engine/ ───── state machine,        │ │   about (manifest browser)  │
│                   behaviour, movement,   │ │  CatPreview canvas          │
│                   stats, interaction     │ └─────────────────────────────┘
│  audio.ts ──────── Web Audio synth       │
└──────────────────────────────────────────┘
```

## Key design decisions

**Click-through with hover activation.** The pet window starts with
`setIgnoreMouseEvents(true, { forward: true })`. The renderer still receives
*forwarded* mouse moves, so it detects when the cursor is over the cat and asks
main to flip interactivity on/off. Your desktop stays fully clickable except
directly over the cat.

**Window movement model.** The behaviour engine runs in *screen coordinates*
against the display work area. Every frame, the 420×420 pet window is moved so
that the cat sprite (anchored bottom-centre) lands on the engine position.
Dragging is implemented as an IPC `move-by` stream and pauses window-follow so
the two don't fight.

**Secure pipeline.** Renderers run with `contextIsolation + sandbox`, no Node
integration. The preload exposes a fixed API of `ipcRenderer.invoke` wrappers.
Every main-side handler zod-parses its payload; only whitelisted channels
exist. Assets load through the custom `catfile:` scheme (registered privileged,
fetched via `net.fetch(pathToFileURL(...))`, resolved paths must stay inside
`assets/`). Both pages ship strict CSP meta tags.

**Deterministic behaviour.** The engine uses a seeded mulberry32 RNG
(`shared/rng.ts`). The state machine, scheduler and interaction tracker are pure
TypeScript with no DOM/Electron imports → fully unit-tested.

**Animation blending.** Switching clips crossfades two `AnimatedSprite`s over
160 ms (`AnimationController`), with bottom-centre anchoring so the ground line
never jumps between clips of different sizes.

## Dev workflows

```bash
npm run dev          # browser preview: the exact pet renderer + panel via vite
npm run dev:app      # real Electron windows against the vite HMR server
npm run assets       # re-slice sprite sheets after updating reference art
npm run smoke        # headless end-to-end startup self-test
```

The pet renderer ships a `browser-fallback.ts` shim: when `window.catAPI` is
missing it installs an in-memory API so the identical engine/scene code runs in
a plain tab. That is what `npm run dev` shows — useful for iteration; the
product is the Electron app.

## IPC surface (`shared/constants.ts`)

`settings:get/set/reset`, `settings:changed` (broadcast), `manifest:get`,
`displays:get`, `window:move-to/move-by`, `window:set-ignore-mouse`,
`window:report-hover`, `window:open-panel`, `window:hide-pet`,
`window:show-pet`, `app:quit`, `engine:command`, `engine:stats`.

Adding a channel: extend `IPC`, add a zod schema, register the handler in
`src/main/ipc/index.ts`, expose it in `src/preload/index.ts` and `CatAPI`.

## Asset pipeline

`tools/asset_pipeline.py` (Pillow + NumPy):

1. adaptive row/column segmentation (8 rows × 4 cells per sheet, noise-proof)
2. label-word removal (baseline-aligned glyph detection)
3. flood-fill background removal with feathered alpha
4. island cleanup + bottom-centre uniform canvases
5. sprite strips + `manifest.json` + app icons

Re-run with `npm run assets` after replacing images in `uploads/` (edit the
`SHEETS` table at the top of the script for different filenames/labels).

## Packaging

`scripts/build.mjs` bundles main+preload with esbuild (CJS, `electron`
external) and the renderer with vite (two HTML entries). `electron-builder.yml`
drives the installers. `scripts/patch-nsis-portable.mjs` redirects the NSIS
uninstaller extraction through the pure-JS `UninstallerReader`, so **the
Windows installer cross-builds on Linux/macOS without Wine** (`npm run
dist:win` applies it automatically).
