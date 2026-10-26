import { defineWorkspace } from 'vitest/config';

// Dos entornos separados:
// - unit: sin MSW; los casos que sustituyen `fetch` (client.test.ts) no compiten con un interceptor global.
// - integration: con servidor MSW y fallo ante solicitudes no manejadas.
export default defineWorkspace([
  {
    extends: './vite.config.ts',
    test: {
      name: 'unit',
      include: ['tests/unit/**/*.test.ts', 'tests/unit/**/*.test.tsx'],
      setupFiles: ['tests/setup.unit.ts'],
    },
  },
  {
    extends: './vite.config.ts',
    test: {
      name: 'integration',
      include: ['tests/integration/**/*.test.tsx', 'tests/a11y/**/*.test.tsx'],
      setupFiles: ['tests/setup.integration.ts'],
    },
  },
  {
    extends: './vite.config.ts',
    test: {
      name: 'integration-real',
      environment: 'node',
      include: ['tests/integration-real/**/*.real.test.ts'],
      setupFiles: [],
      testTimeout: 35_000,
    },
  },
]);
