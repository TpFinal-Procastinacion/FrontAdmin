import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
  test: {
    environment: './tests/env/jsdom-native-abort.ts',
    // La URL de la API se define antes de importar cualquier módulo que la lea (FR-020).
    env: { VITE_API_BASE_URL: 'http://localhost:8000' },
    css: false,
    // Una ejecución sin pruebas NO es una validación exitosa.
    passWithNoTests: false,
    // Limita la presión de memoria del harness jsdom en equipos de desarrollo.
    maxWorkers: 2,
    minWorkers: 1,
    // Evita que un estado compartido pase de un caso al siguiente.
    clearMocks: true,
    restoreMocks: true,
    unstubGlobals: true,
    unstubEnvs: true,
  },
});
