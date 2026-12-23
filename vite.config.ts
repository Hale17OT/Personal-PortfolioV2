import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  publicDir: 'cavern-public',
  plugins: [vue()],
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
  build: {
    manifest: 'cavern-warm.json',
    target: 'es2020',
    sourcemap: false,
  },
});
