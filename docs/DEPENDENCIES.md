# Dependency Manifest

One tool per responsibility; nothing duplicated. All versions are the current
stable releases resolved by `npm install` (see `package.json` for ranges).

## Runtime dependencies

| Package | Version | Responsibility | Why chosen |
| --- | --- | --- | --- |
| `electron` | ^33.2 | Desktop runtime | Transparent windows, tray, multi-monitor APIs; stable LTS-ish major |
| `pixi.js` | ^8.6 | Sprite rendering | Fast WebGL/canvas sprite playback with `AnimatedSprite`; v8 bundles everything (no `@pixi/sprite-animated` needed) |
| `react` + `react-dom` | ^18.3 | Control panel UI | Standard, stable, pairs with Vite |
| `zustand` | ^5.0 | Renderer state | Minimal, no boilerplate; panel store mirrors IPC settings |
| `zod` | ^3.23 | Schema validation | Every IPC payload + persisted settings is validated at the boundary |
| `electron-store` | ^8.2 | Persistence | Simple JSON settings store in the user-data dir (v8 is CJS → works with the CJS main bundle) |
| `lucide-react` | ^0.46 | Icons | Clean, tree-shakeable icon set for the panel |

## Development / build tooling

| Package | Version | Responsibility |
| --- | --- | --- |
| `typescript` | ^5.6 | Types everywhere (`strict`) |
| `vite` + `@vitejs/plugin-react` | ^6.0 | Multi-page renderer build + HMR dev server |
| `tailwindcss` + `@tailwindcss/vite` | ^4.0 | Panel styling (pastel design system via `@theme`) |
| `esbuild` | ^0.24 | Main + preload bundling (CJS, `electron` external) |
| `electron-builder` | ^25.1 | Windows NSIS/zip, Linux AppImage, macOS dmg config |
| `vitest` | ^2.1 | Unit testing |
| `eslint` + `typescript-eslint` + `prettier` | current | Lint & format |
| `wait-on` | ^8.0 | Dev launcher waits for the vite server |

## Deliberately **not** used (and why)

| Considered | Decision |
| --- | --- |
| `@pixi/react` | Incompatible with PixiJS v8 semantics; the pet needs imperative control anyway → vanilla Pixi inside a React-independent renderer |
| `@pixi/sprite-animated` | Merged into pixi.js v8 core (`AnimatedSprite`) |
| `GSAP` | Frame-based sprite playback + critically-damped steering covers all motion; a tween engine would be a second animation system |
| `Howler.js` | Web Audio API directly is sufficient (all sounds are synthesized); one less audio layer |
| `Rive` / `Lottie` | Character art is raster sprite strips; vector runtime adds nothing |
| `Sharp` / `Jimp` | The asset pipeline is Python (Pillow + NumPy) — better tooling for segmentation/flood-fill; no Node image processing needed at runtime |
| `OpenCV.js` | Overkill; background removal is a flood-fill + feather in ~40 lines of NumPy |
| `shadcn/ui` | Hand-rolled Tailwind components give the exact pastel identity without CLI generation steps |
| `electron-store` v10+ | ESM-only; v8 keeps the main bundle simple CJS |
| SQLite | Settings + stats are small JSON; no query needs |
| `electron-forge` | electron-builder produces NSIS/AppImage/dmg with less configuration; plus our Wine-free NSIS patch hooks cleanly into it |

## System-level tooling used to *build* the character assets

- Python 3.13, Pillow 13, NumPy 2.3 (frame slicing, flood-fill cutouts)
- ImageMagick (available; used for quick QA montage fallbacks)

See `tools/asset_pipeline.py` for the full, reproducible pipeline.
