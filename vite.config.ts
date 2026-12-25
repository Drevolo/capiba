import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // No GitHub Pages o site vive em /capiba/; no desenvolvimento fica em /.
  base: process.env.GITHUB_PAGES ? '/capiba/' : '/',
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: { supabase: ['@supabase/supabase-js'] },
      },
    },
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    // Testes não devem depender de .env.local do desenvolvedor (login indisponível por padrão).
    env: {
      VITE_SUPABASE_URL: '',
      VITE_SUPABASE_ANON_KEY: '',
    },
  },
});
