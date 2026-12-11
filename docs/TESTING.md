# Testing Guide

## Test layout (`src/tests/`, 71 tests in 10 files)

| File | Tests | What it covers |
| --- | --- | --- |
| `schemas.test.ts` | 8 | zod validation: settings bounds, strict personality traits, pet stats (0–100, strict), engine command shape, settings patches |
| `rng.test.ts` | 8 | deterministic mulberry32 reproducibility + range invariants |
| `manifest.test.ts` | 5 | asset manifest ↔ spritesheet integrity: 24 animations, 4 frames each, fps/loop metadata |
| `state-machine.test.ts` | 10 | legal/illegal transitions, forced resets, duration tracking |
| `behavior.test.ts` | 7 | chooseNext outcomes vs. personality traits + stats (lazy → nap, playful → zoomies …) |
| `movement.test.ts` | 9 | screen-space movement, display clamping, direction/flipping |
| `stats.test.ts` | 9 | stat drift/decay, clamped to 0–100 |
| `interaction.test.ts` | 7 | hover/pet/click-pickup/drag/drop reaction rules |
| `asset-path.test.ts` | 5 | `catfile:` path-traversal guard: `..`, encoded `%2e%2e`, prefix tricks, legitimate paths |
| `performance.test.ts` | 3 | perf budgets: 10k engine ticks < 500 ms, no unbounded state over 50k ticks, state variety over long runs |

## Running tests

```bash
npm test          # vitest run — all 71 tests
npm run typecheck # tsc --noEmit
npm run lint      # eslint
```

## Extended smoke test (headless)

`./desktop-cat --smoke-test` (also `npx electron . --smoke-test`) boots the real
app under Xvfb and verifies the whole pipeline, failing on any renderer console
error (GPU/software-GL headless noise is whitelisted):

```
SMOKE_OK pet-window:ok manifest:ok(24) panel-window:ok preload:ok scene:ok(24anim,idle)
         engine:ok panel-render:ok settings:ok display-clamp:ok console:clean
```

What each check proves:

- `pet-window` / `panel-window` — both BrowserWindows open
- `manifest:ok(24)` — asset manifest declares all 24 animations
- `preload` — contextBridge API is exposed and typed
- `scene:ok(24anim,idle)` — the pet renderer fully boots: Pixi canvas exists,
  **all 24 sprite animations load**, a clip is playing, `window.__desktopCatReady`
- `engine` — behaviour engine ticking (mover alive)
- `panel-render` — React control panel actually mounts (DOM populated)
- `settings` — settings round-trip/persistence works (stats saved & read back)
- `display-clamp` — off-screen coordinates clamp to a real display
- `console:clean` — zero real errors in either renderer console

## Performance measurements (sandbox, 2026-12-10)

| Metric | Measured | Budget |
| --- | --- | --- |
| Engine: 10 000 ticks (≈166 s of simulated life) | **18.3 ms** | < 500 ms |
| Engine: 50 000 ticks memory | no growth (bubbles < 60) | no leaks |
| Cold start (launch → smoke verified booted) | ≈ 6.2 s incl. Electron init in sandbox | typical 1–3 s on desktops |
| Memory (all 8 Electron processes, software WebGL) | ≈ 408 MB RSS | typically 250–350 MB with GPU |

## Security hardening verified by tests

- `catfile:` asset protocol resolves through `resolveAssetPath()`
  (`src/shared/asset-path.ts`) — traversal attempts (`../`, `%2e%2e`,
  prefix tricks) are rejected and unit-tested.
- CSP (`script-src 'self'`, no `unsafe-eval`) — PixiJS runs through the
  `pixi.js/unsafe-eval` entry so no eval is ever needed; `worker-src blob:`
  and `connect-src catfile: data: blob:` are the minimum explicit allowances
  for the texture loader.
- `nodeIntegration: false`, `contextIsolation: true`, `sandbox: true`,
  `webSecurity: true`; the preload bridge is the only IPC surface (typed,
  channel-whitelisted).
- Settings validated through strict zod schemas on every IPC write.

## Known bugs found & fixed by the QA "defense" pass (2026-12)

1. **PixiJS failed to boot in Electron** (CSP blocked `eval`) — the pet window
   was blank in the real app while the browser preview worked. Fixed with
   `import 'pixi.js/unsafe-eval'`; the extended smoke test now boots the
   renderer and would catch any regression.
2. CSP also blocked Pixi's blob-URL workers and `data:` placeholder fetch —
   fixed with explicit `worker-src`/`connect-src` directives.
3. Browser fallback used page-relative asset URLs → 404 on `/pet/` and
   `/panel/` routes; now root-absolute.
4. Engine: random bubble threshold was re-rolled every frame (60 rng calls/s,
   bubble bursts); animation variety counter never incremented; drop → SAD
   could race ahead of later states; dragging the cat snapped the window back;
   scale changes didn't resize the pet window (clipping); ~60 window-move
   IPC/s were sent even while stationary; stats were not persisted.
5. All of the above are covered by new tests or by the extended smoke.

## Release artifacts

Each release ships the full test suite results of the release commit:

- `Desktop Cat-<version>-win-x64.exe` — NSIS installer (built Wine-free via
  `scripts/patch-nsis-portable.mjs`)
- `Desktop Cat-<version>-win-x64.zip` — portable
- `Desktop Cat-<version>-linux-x86_64.AppImage`

Both platforms pass the packaged smoke test above before shipping.
