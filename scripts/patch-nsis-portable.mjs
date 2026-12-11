/**
 * Makes electron-builder's NSIS target portable (no Wine required on Linux).
 *
 * electron-builder extracts the NSIS uninstaller by running the generated
 * installer under Wine — except on macOS, where it uses the pure-JS
 * `UninstallerReader` instead. This patch routes every platform through the
 * JS reader, so NSIS installers can be cross-built on any OS without Wine.
 *
 * The patch is idempotent and version-guarded; it is applied by `npm run
 * dist:win` (see package.json). Building on Windows/macOS with Wine present
 * works with or without the patch.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const target = resolve(root, 'node_modules/app-builder-lib/out/targets/nsis/NsisTarget.js');

if (!existsSync(target)) {
  console.error('[patch-nsis] app-builder-lib not found — run npm install first');
  process.exit(1);
}

const src = readFileSync(target, 'utf8');
const NEEDLE = 'await (0, wine_1.execWine)(installerPath, null, [], { env: { __COMPAT_LAYER: "RunAsInvoker" } });';
const REPLACEMENT = 'await nsisUtil_1.UninstallerReader.exec(installerPath, uninstallerPath);';

if (!src.includes(NEEDLE)) {
  console.log('[patch-nsis] already applied (or electron-builder version differs) ✔');
  process.exit(0);
}

writeFileSync(target, src.replace(NEEDLE, REPLACEMENT));
console.log('[patch-nsis] patched NsisTarget.js to use the Wine-free UninstallerReader ✔');
