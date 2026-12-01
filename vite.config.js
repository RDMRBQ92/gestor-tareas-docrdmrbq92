import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' para que el build funcione dentro de Electron (file://)
export default defineConfig({
  plugins: [react()],
  base: './',
});
