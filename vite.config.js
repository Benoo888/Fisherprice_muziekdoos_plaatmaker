import { defineConfig } from 'vite';

// The whole app runs in the browser; `npm run build` produces a static site in dist/.
export default defineConfig({
  root: 'web',
  base: './',
  build: { outDir: '../dist', emptyOutDir: true, target: 'es2022' },
  worker: { format: 'es' },
});
