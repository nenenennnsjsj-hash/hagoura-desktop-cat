import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildElectron } from './build.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEV_URL = 'http://localhost:5173';

function run(cmd, args, opts = {}) {
  const child = spawn(cmd, args, { cwd: root, stdio: 'inherit', shell: false, ...opts });
  return child;
}

async function waitForServer(url, timeoutMs = 60000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`dev server did not start at ${url}`);
}

async function main() {
  console.log('[dev] building electron main + preload (once)…');
  await buildElectron();

  console.log('[dev] starting vite…');
  const vite = run('npx', ['vite', '--port', '5173', '--strictPort']);
  await waitForServer(DEV_URL);
  console.log('[dev] vite ready — launching electron');

  const electron = run('npx', ['electron', '.', ...(process.argv.slice(2))], {
    env: { ...process.env, VITE_DEV_SERVER_URL: DEV_URL },
  });

  const cleanup = () => {
    vite.kill('SIGTERM');
    electron.kill('SIGTERM');
    process.exit(0);
  };
  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
  electron.on('exit', (code) => {
    vite.kill('SIGTERM');
    process.exit(code ?? 0);
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
