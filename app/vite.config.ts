import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP_DIR = dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = resolve(APP_DIR, '..');

export default defineConfig({
  root: APP_DIR,
  plugins: [react()],
  resolve: {
    alias: {},
  },
  build: {
    outDir: resolve(PKG_ROOT, 'miniapp/client'),
    emptyOutDir: true,
    sourcemap: false,
    target: 'es2020',
  },
  server: { port: 5199 },
});
