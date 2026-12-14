import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

const nodeSpecs = ['src/domain/**/*.spec.ts', 'src/services/**/*.spec.ts'];

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,vue}'],
        exclude: ['src/components/ui/**', 'src/main.ts', 'src/**/*.spec.ts', 'src/test/**'],
        reporter: ['text', ['lcov', { projectRoot: '..' }]],
        thresholds: { lines: 80, functions: 80, branches: 75 },
      },
      projects: [
        {
          extends: true,
          test: { name: 'node', environment: 'node', include: nodeSpecs },
        },
        {
          extends: true,
          test: {
            name: 'jsdom',
            environment: 'jsdom',
            include: ['src/**/*.spec.ts'],
            exclude: nodeSpecs,
          },
        },
      ],
    },
  }),
);
