import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages project site: https://<user>.github.io/the-last-signal/
const repoBase = '/the-last-signal/';

export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE ?? (process.env.GITHUB_ACTIONS ? repoBase : '/'),
  build: {
    target: 'es2022',
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 2500,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          rapier: ['@dimforge/rapier3d-compat'],
          react: ['react', 'react-dom', 'zustand'],
        },
      },
    },
  },
  server: { host: '0.0.0.0', port: 3000 },
  preview: { host: '0.0.0.0', port: 4173 },
});
