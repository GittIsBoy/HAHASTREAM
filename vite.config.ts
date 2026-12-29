import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createLocalOverlayMiddleware } from './scripts/overlay-vite-plugin.mjs';

export default defineConfig({
  plugins: [react(), createLocalOverlayMiddleware()],
  clearScreen: false,
  server: {
    host: '127.0.0.1',
    port: 1420,
    strictPort: true,
    watch: {
      ignored: ['**/src-tauri/**'],
    },
  },
  envPrefix: ['VITE_', 'TAURI_ENV_*'],
  build: {
    target: 'es2022',
    sourcemap: false,
  },
});
