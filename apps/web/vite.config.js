import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));
const proxy = {
  '/api': `http://127.0.0.1:${process.env.API_PORT ?? '3001'}`,
};

export default defineConfig({
  root,
  cacheDir: 'node_modules/.vite',
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    strictPort: true,
    fs: { allow: [root, fileURLToPath(new URL('../../design', import.meta.url))] },
    proxy,
  },
  preview: {
    host: '127.0.0.1',
    strictPort: true,
    proxy,
  },
});
