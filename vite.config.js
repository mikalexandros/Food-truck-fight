import { defineConfig } from 'vite';

// `base` is relatief, zodat dezelfde build werkt op GitHub Pages én op de Node-server.
export default defineConfig({
  root: 'client',
  base: './',
  build: { outDir: '../dist', emptyOutDir: true, chunkSizeWarningLimit: 1200 },
  server: { port: 5173, fs: { allow: ['..'] } },
});
