import { build as esbuild } from 'esbuild';
import { build as viteBuild } from 'vite';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Bundles the Electron main process and preload script (CommonJS). */
export async function buildElectron() {
  await esbuild({
    entryPoints: [resolve(root, 'src/main/index.ts')],
    outfile: resolve(root, 'dist/main/index.js'),
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node20',
    external: ['electron'],
    sourcemap: true,
    logLevel: 'info',
  });

  await esbuild({
    entryPoints: [resolve(root, 'src/preload/index.ts')],
    outfile: resolve(root, 'dist/preload/index.js'),
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node20',
    external: ['electron'],
    sourcemap: true,
    logLevel: 'info',
  });
}

async function main() {
  console.log('[build] electron main + preload…');
  await buildElectron();
  console.log('[build] renderer (vite)…');
  await viteBuild({ configFile: resolve(root, 'vite.config.ts') });
  console.log('[build] done ✔');
}

const isDirect = process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (isDirect) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
