import { defineConfig } from 'vite';
// relative base: the build runs from any folder or host
export default defineConfig({ base: './', build: { target: 'es2022', chunkSizeWarningLimit: 1500 } });
