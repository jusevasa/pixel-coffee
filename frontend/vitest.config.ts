import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      include: ['src/**/*.spec.ts'],
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,vue}'],
        exclude: ['src/components/ui/**', 'src/main.ts', 'src/**/*.spec.ts', 'src/test/**'],
        reporter: ['text', ['lcov', { projectRoot: '..' }]],
        thresholds: { lines: 80, functions: 80, branches: 75 },
      },
    },
  }),
);
