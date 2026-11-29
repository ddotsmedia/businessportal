import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    exclude: [
      '**/e2e/**',
      '**/node_modules/**',
      '**/.next/**',
    ],
    env: {
      DATABASE_URL: process.env.DATABASE_URL ?? 'postgresql://portal:portal@localhost:5433/portal',
    },
  },
});
