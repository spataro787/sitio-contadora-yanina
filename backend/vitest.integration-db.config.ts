import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./tests/setup.ts', './tests/integration/db/setup.ts'],
    include: ['tests/integration/db/**/*.test.ts'],
    fileParallelism: false,
    maxWorkers: 1,
    sequence: {
      concurrent: false,
    },
    clearMocks: true,
    restoreMocks: true,
  },
})
