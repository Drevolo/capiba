import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // No GitHub Pages o site vive em /capiba/; no desenvolvimento fica em /.
  base: process.env.GITHUB_PAGES ? '/capiba/' : '/',
  plugins: [react()],
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
