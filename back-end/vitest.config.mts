import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Values the app expects in .env. Tests never read your real .env.
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'test-only-secret',
      FRONTEND_URL: 'http://localhost:3000',
    },
    // The first run downloads a MongoDB binary (about 90 MB), so allow time.
    hookTimeout: 120_000,
    testTimeout: 20_000,
  },
});
