import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const r = (p) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  root: r('./client'),
  publicDir: r('./client/static'),
  plugins: [react()],
  resolve: {
    alias: { '@': r('./client/src'), '@shared': r('./shared') },
  },
  build: {
    outDir: r('./public'),
    emptyOutDir: true,
    chunkSizeWarningLimit: 1500,
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3000',
      '/uploads': 'http://localhost:3000',
      '/f/jsoor': 'http://localhost:3000',
    },
  },
});
