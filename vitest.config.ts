import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  test: { include: ['tests/unit/**/*.test.ts'], env: { TZ: 'UTC' } },
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
});
