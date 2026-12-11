import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';

/**
 * Multi-page renderer build:
 *  - pet/index.html   → the transparent desktop pet overlay (PixiJS)
 *  - panel/index.html → the React control panel
 */
export default defineConfig({
  plugins: [react(), tailwindcss()],
  root: 'src/renderer',
  base: './',
  // dev preview serves the cat assets at /cat/** (never copied into builds —
  // production Electron reads them through the catfile: protocol instead)
  publicDir: resolve(__dirname, 'assets'),
  build: {
    outDir: resolve(__dirname, 'dist/renderer'),
    emptyOutDir: true,
    copyPublicDir: false,
    target: 'chrome128',
    rollupOptions: {
      input: {
        pet: resolve(__dirname, 'src/renderer/pet/index.html'),
        panel: resolve(__dirname, 'src/renderer/panel/index.html'),
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    host: '0.0.0.0',
    allowedHosts: true,
    fs: { allow: [resolve(__dirname)] },
  },
  clearScreen: false,
});
