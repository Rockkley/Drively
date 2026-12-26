import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // works on GitHub Pages under any repository name
  build: { chunkSizeWarningLimit: 1500 }
});
