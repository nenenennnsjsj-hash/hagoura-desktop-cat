# Installation Guide

## Requirements

- **Node.js 20 LTS** (or newer) and npm
- Windows 10/11, macOS 12+, or Linux with an X11/Wayland desktop
- For packaging: nothing extra — the Windows NSIS installer builds **without
  Wine** thanks to `scripts/patch-nsis-portable.mjs` (applied automatically by
  `npm run dist:win`)

## Install & run from source

```bash
git clone <this-repo>
cd desktop-cat
npm install
npm run build
npm start
```

The cat appears in the bottom-right of your primary display. Right-click the
tray icon (🐱) for *Control panel*, *Hide/Show*, *Pause/Resume* and *Quit*.

## Build installers

```bash
npm run dist:win     # → release/Desktop Cat-1.0.0-win-x64.exe   (NSIS one-click installer)
                     # → release/Desktop Cat-1.0.0-win-x64.zip   (portable)
npm run dist:linux   # → release/Desktop Cat-1.0.0-linux-x86_64.AppImage
```

macOS (`.dmg`) requires a macOS host or CI runner — the configuration is ready
in `electron-builder.yml` (x64 + arm64). See `.github/workflows/release.yml`
for a turnkey CI build of all three platforms.

### Notes

- The installer is **unsigned** (no certificate configured). Windows SmartScreen
  may warn on first run — “More info → Run anyway”, or sign with your own cert
  (`CSC_LINK` / `CSC_KEY_PASSWORD` env vars are supported by electron-builder).
- `signAndEditExecutable: false` is set for cross-builds (no Wine available to
  stamp icon/version resources into the exe). Building on Windows (or with Wine
  installed) can flip it back to `true` in `electron-builder.yml`.
- Linux AppImage needs `libfuse2` to double-click-run; alternatively
  `./Desktop Cat-1.0.0-linux-x86_64.AppImage --appimage-extract-and-run`.

## First run

1. The cat starts **click-through**: your mouse passes over it to whatever is
   underneath. Hover the cat to interact (its window accepts input only then).
2. **Hold** the mouse button on the cat to pet it. **Click** for a surprised
   reaction. **Double-click** to make it jump. **Drag** it around the desktop —
   drop it from high up and it gets the sads.
3. Open the **control panel** from the tray to rename your cat, tune its
   personality, feed it, call it, adjust sound and size, and enable launch on
   startup.

## Uninstall

Windows: *Settings → Apps → Desktop Cat → Uninstall* (the NSIS uninstaller
removes everything; your settings in `%APPDATA%/desktop-cat` are kept unless you
choose otherwise). Linux: delete the AppImage. macOS: drag to Trash.

## Environment quirks (CI/sandbox only)

The app itself has no special requirements. When running **headless in a
container** (as this project's own CI smoke tests do):

- Electron needs GTK3 runtime libraries (`libgtk-3-0`) and a display (`xvfb`).
- If `~/.config` is not a directory (some sandboxes make it a file), point
  `XDG_CONFIG_HOME`/`XDG_CACHE_HOME`/`XDG_DATA_HOME` to writable locations.
- Chromium's sandbox may need `--no-sandbox` under restricted kernels.

None of this applies to normal desktop machines.
