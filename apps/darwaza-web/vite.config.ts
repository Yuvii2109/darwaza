import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The API's local dev server; DARWAZA_API_URL (set in the shell) points the proxy elsewhere.
const LOCAL_API_URL = 'http://127.0.0.1:8780';

function apiTarget(): string {
  const fromEnv = process.env.DARWAZA_API_URL?.trim();
  return fromEnv !== undefined && fromEnv !== '' ? fromEnv : LOCAL_API_URL;
}

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5180,
    strictPort: true,
    proxy: {
      '/api': { target: apiTarget(), changeOrigin: true },
    },
  },
  build: {
    sourcemap: true,
  },
});
