import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

const nodeSpecs = ['tests/unit/domain/**/*.spec.ts', 'tests/unit/services/**/*.spec.ts'];

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      css: { include: [/src\/styles\.css/] },
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,vue}'],
        exclude: ['src/components/ui/**', 'src/main.ts'],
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
            setupFiles: ['tests/support/jsdom-setup.ts'],
            include: ['tests/unit/**/*.spec.ts'],
            exclude: nodeSpecs,
          },
        },
      ],
    },
  }),
);
