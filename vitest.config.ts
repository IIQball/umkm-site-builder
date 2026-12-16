import { defineConfig } from 'vitest/config';
import path from 'path';
import { svelte, vitePreprocess } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  plugins: [svelte({ preprocess: [vitePreprocess()], compilerOptions: { dev: true } }) as any],
  test: {
    globals: true,
    environment: 'node',
    env: {
      DATABASE_URL: 'postgresql://mock:mock@localhost:5432/mock',
    },
    // .astro/ holds dev-server worktree copies of the repo; vitest would run their test files too
    exclude: ['**/node_modules/**', '**/dist/**', '.astro/**'],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@components': path.resolve(__dirname, './src/components'),
      '@lib': path.resolve(__dirname, './src/lib'),
      '@services': path.resolve(__dirname, './src/services'),
      '@types': path.resolve(__dirname, './src/types'),
      '@db': path.resolve(__dirname, './src/db'),
    },
  },
});

