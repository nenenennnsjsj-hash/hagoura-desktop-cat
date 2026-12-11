# Testing Report

All numbers below are from **actual runs on this machine** (Debian 13, Node
20.20, 2 vCPU / 2 GB, Xvfb virtual display). Nothing is reported that was not
executed.

## 1. Static analysis — PASS

| Check | Command | Result |
| --- | --- | --- |
| TypeScript (strict, whole repo) | `npm run typecheck` | 0 errors |
| ESLint (flat config, TS + react-hooks) | `npm run lint` | 0 problems |

## 2. Unit tests — 62/62 PASS

`npm test` (vitest, node env):

| Suite | Tests | Covers |
| --- | --- | --- |
| `rng.test.ts` | 8 | seeded determinism, ranges, weighted distribution |
| `state-machine.test.ts` | 9 | transitions, SLEEPING gating, drama returns, force interrupts, durations |
| `behavior.test.ts` | 7 | trait weights, energy gating, cursor proximity, night bias, seeded decisions |
| `movement.test.ts` | 8 | target arrival, facing flips, bounds clamping, decay, wander |
| `stats.test.ts` | 9 | drift, clamping, pet/feeding/play/drop effects |
| `schemas.test.ts` | 9 | settings/patch/command schemas, strict unknown-key rejection, IPC whitelist |
| `manifest.test.ts` | 5 | manifest schema, 24 anims × 4 frames, file existence, character identity |
| `interaction.test.ts` | 8 | click / double-click / pet-hold / drag threshold / off-cat press; speech lines |

Three real bugs were caught and fixed by these tests: a `lastClickAt=0`
initialisation flaw in the interaction tracker, mid-gesture press registration
when a drag starts off the cat, and non-strict settings patch validation.

## 3. Electron smoke test — PASS (source *and* packaged)

Harness: `--smoke-test` flag in `src/main/index.ts` boots the real app under
Xvfb, then self-checks and exits 0/1.

```
SMOKE_OK pet-window:ok manifest:ok(24) panel-window:ok preload:ok settings:ok display-clamp:ok
```

Verified in both:

- dev bundle: `xvfb-run -a electron . --smoke-test` → EXIT 0
- **production package**: `./release/linux-unpacked/desktop-cat --smoke-test`
  (asar archive, catfile: protocol, bundled renderer) → EXIT 0

Checks: pet window creation (transparent/frameless/always-on-top/skipTaskbar),
manifest load (24 animations) through the custom protocol, control panel
creation, `contextBridge` presence in the sandboxed renderer, settings
read/write via electron-store, display-boundary clamping (off-screen position
snapped back to the work area).

## 4. Packaging — PASS

| Target | Command | Artifact |
| --- | --- | --- |
| Windows NSIS installer | `npm run dist:win` | `release/Desktop Cat-1.0.0-win-x64.exe` (133 MB) |
| Windows portable | `electron-builder --win zip` | `release/Desktop Cat-1.0.0-win-x64.zip` (168 MB) |
| Linux AppImage | `npm run dist:linux` | `release/Desktop Cat-1.0.0-linux-x86_64.AppImage` (167 MB) |
| macOS dmg | config in `electron-builder.yml` | needs a macOS host → see `.github/workflows/release.yml` |

The Windows NSIS build works **without Wine** via the `UninstallerReader` patch
(`scripts/patch-nsis-portable.mjs`).

## 5. Behaviour observations (live run)

Under Xvfb the app was observed: startup → greeting bubble ("hi! I'm Mochi~")
→ idle animation with sprite crossfades → autonomous wander states with window
following the cat across the virtual display. Click-through and hover
activation exercised through the smoke interactions.

## 6. Environment workarounds required in this container (not on real machines)

- `libgtk-3.so.0` and four small deps installed to a user-space lib dir
  (container has no GTK; `LD_LIBRARY_PATH` used for tests only).
- `~/.config` is a *file* in this sandbox, which makes Chromium CHECK-crash;
  worked around with `XDG_CONFIG_HOME`-style redirects for test runs.
- Chromium sandbox restricted → smoke runs add `--no-sandbox` context only
  where needed by the harness environment.

None of these are needed on a normal desktop — they are documented here for
reproducibility of *this* verification.

## 7. Performance budget

- Renderer bundle 286 KB (pet) / 160 KB (panel) minified
- 96 sprite frames at ≤ 430×440 RGBA — GPU-friendly texture atlas per strip
- Engine tick = pure arithmetic at 60 fps; zero allocations in steady state
