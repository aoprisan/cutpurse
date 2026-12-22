import { defineConfig } from 'vite';
import { pwa } from './scripts/pwa-plugin.mjs';

export default defineConfig({
  // Relative base so the build works at https://<user>.github.io/cutpurse/
  base: './',
  plugins: [pwa({ swSrc: 'src/sw.js' })],
  build: {
    target: 'es2022',
  },
});
