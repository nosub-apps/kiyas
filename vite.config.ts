import { defineConfig } from 'vitest/config';

// GitHub Pages serves the site under /kiyas/; local dev uses the root.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/kiyas/' : '/',
  build: { outDir: 'dist', emptyOutDir: true },
  test: { include: ['test/**/*.test.ts'], environment: 'node' },
}));
