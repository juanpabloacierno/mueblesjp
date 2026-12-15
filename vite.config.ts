/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { pwa } from './pwa/plugin.mjs';

// `npm run build` genera la app normal en dist/ (para GitHub Pages u otro hosting), instalable y
// con service worker para usarla sin conexión (ver pwa/).
// `npm run build:single` genera un único index.html autocontenido en dist-single/ (sin
// manifiesto, íconos ni service worker: no copia public/).
export default defineConfig(({ mode }) => {
  const single = mode === 'single';
  return {
    base: './',
    plugins: single ? [react(), viteSingleFile()] : [react(), pwa()],
    publicDir: single ? false : 'public',
    define: {
      __SINGLE_FILE__: JSON.stringify(single),
    },
    build: {
      outDir: single ? 'dist-single' : 'dist',
    },
    test: {
      include: ['src/**/*.test.ts'],
    },
  };
});
