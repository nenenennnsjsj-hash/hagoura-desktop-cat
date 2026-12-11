# Skills & Tooling Discovery Report

Per the autonomous-execution rules, the available environment was inspected
before implementation. This report records what exists, what was used, and what
was substituted where a requested capability was unavailable.

## Agent capabilities available (this session)

| Category | Available tooling | Used for |
| --- | --- | --- |
| Autonomous software engineering | Full shell workspace, filesystem, background processes | Everything |
| Terminal / build | bash, Node 20.20, npm 10.8, Git 2.47, Python 3.13, pip | Build, test, packaging |
| Image generation | `generate_image` (multi-model) | Auditioned for character work; superseded by slicing the user's own art (identity preservation rule) |
| Image search / web research | `web_search`, `fetch_page` | Electron/pixi/electron-builder docs verification where needed |
| Image processing | Pillow 13, NumPy 2.3, ImageMagick 7.1 | Asset pipeline (slicing, flood-fill cutouts, QA montages) |
| Debugging | strace (user-space deb), process logs, ldd | Diagnosed sandbox startup crash (root-owned `~/.config`) |
| Desktop app runtime | Electron 33.4 (with Xvfb + user-space GTK libs in the container) | Real app execution + smoke tests |
| Connected apps / MCP | None connected (`list_connector_tools` not applicable) | — |

## Requested skill categories → resolution

| Requested | Status | Resolution |
| --- | --- | --- |
| Autonomous Software Engineering | ✅ native | Agent toolset |
| Full-Stack / Desktop / Electron / React / TypeScript Dev | ✅ native | Implemented directly |
| UI/UX Design | ✅ native | Hand-built pastel design system (Tailwind v4 `@theme`) |
| Character Design | ✅ via user art | Character spec derived from the user's reference sheets (`docs/CHARACTER_SPEC.md`) |
| 2D Character Animation / Sprite Sheets | ✅ native | `tools/asset_pipeline.py` + PixiJS AnimatedSprite + crossfade controller |
| Image Processing / Segmentation / Background Removal | ✅ native | NumPy flood-fill segmentation, feathered alpha, island cleanup |
| Computer Vision | ⚠️ not needed | Template-free geometric CV (projections, connected components) sufficed; no OpenCV required |
| Game Development / PixiJS | ✅ native | PixiJS v8 renderer + state-machine game loop |
| Motion Design | ✅ native | Crossfade blending + particle hearts + bubble transitions |
| Asset Pipeline Engineering | ✅ native | Reproducible Python pipeline + manifest |
| Software Testing / Debugging / Performance | ✅ native | Vitest (62 tests), smoke harness, strace-based diagnosis |
| Desktop Packaging & Distribution | ✅ native | electron-builder (NSIS Wine-free patch, AppImage, dmg config, CI workflow) |

## Notable environment obstacles & solutions

1. **No system GTK3** (Electron would not start) → downloaded the exact missing
   `.deb` closure (5 packages) into user space and ran with `LD_LIBRARY_PATH`.
   *Method:* `apt-get` with redirected state dirs (no root), `dpkg -x`.
2. **Chromium SIGTRAP at startup** → diagnosed via strace + module tracing:
   `~/.config` is a *file* in this sandbox, so Chromium could not create its
   user-data directory. Solved for testing with `XDG_CONFIG_HOME` redirections.
3. **NSIS cross-build needs Wine** (and Wine 10 in user space proved fragile:
   NLS path quirks, missing WoW64 for the 32-bit installer stub) → discovered
   electron-builder's macOS path already extracts the uninstaller with a pure-JS
   `UninstallerReader`; `scripts/patch-nsis-portable.mjs` routes all platforms
   through it. Result: real Windows NSIS installer built **without any Wine**.

## Honesty notes

- No skill registry/MCP marketplace exists in this environment; "skill
  discovery" therefore means capability discovery of the agent toolset and
  system packages, reported above.
- Image *generation* exists, but the identity rule ("never replace my cat with
  a generic stock cat") is best served by slicing the user's own artwork —
  generation was not used for the character itself.
- macOS `.dmg` cannot be produced on a Linux host; configuration + CI workflow
  are provided instead (documented in `docs/INSTALLATION.md`).
