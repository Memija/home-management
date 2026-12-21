import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['e2e/**/*.e2e.spec.mjs'],
    fileParallelism: false,
    sequence: {
      concurrent: false,
    },
    testTimeout: 30_000,
    hookTimeout: 60_000,
    globalSetup: ['./e2e/setup/global-setup.mjs'],
    reporters: ['default'],
  },
});
