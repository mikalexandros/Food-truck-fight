import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

// `base` is relatief, zodat dezelfde build werkt op GitHub Pages én op de Node-server.
export default defineConfig({
  root: 'client',
  base: './',
  build: { outDir: '../dist', emptyOutDir: true, chunkSizeWarningLimit: 1200 },
  resolve: { alias: { '@shared': fileURLToPath(new URL('./shared', import.meta.url)) } },
  server: { port: 5173, fs: { allow: ['..'] }, proxy: { '/ws': { target: 'ws://localhost:8787', ws: true } } },
});
