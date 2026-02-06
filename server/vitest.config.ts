import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: [
      'src/**/*.{test,spec}.ts',
      'src/__tests__/integration/**/*.test.ts',
    ],
    testTimeout: 30000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['src/**/*.ts'],
      exclude: [
        'src/**/*.{test,spec}.ts',
        'src/__tests__/**/*',
        'src/index.ts',
        'src/types/**/*',
        'src/test/**/*',
      ],
    },
    setupFiles: ['./src/test/setup.ts'],
  },
})
