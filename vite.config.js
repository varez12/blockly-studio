import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' agar berjalan lancar baik dari subfolder XAMPP maupun standalone offline.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 1800,
  },
});
