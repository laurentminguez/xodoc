import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

// Tests import the packages by name but run against src/ directly,
// so the suite works on a fresh clone without a prior build.
export default defineConfig({
  resolve: {
    alias: {
      '@xodoc/core': fileURLToPath(new URL('./packages/core/src/index.ts', import.meta.url)),
      '@xodoc/render': fileURLToPath(new URL('./packages/render/src/index.ts', import.meta.url)),
      '@xodoc/mcp': fileURLToPath(new URL('./packages/mcp/src/index.ts', import.meta.url)),
    },
  },
  test: {
    include: ['packages/*/test/**/*.test.ts'],
  },
});
