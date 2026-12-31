import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    include: ['tests/**/*.test.js'],
    globalSetup: './tests/global-setup.mjs',
    env: { NODE_ENV: 'test', JWT_SECRET: 'test-secret' }
  }
});
