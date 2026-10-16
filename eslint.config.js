import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'prototypes', 'docs', 'specs', 'node_modules', 'coverage', '.tools'] },
  // Aplicación y pruebas (navegador / jsdom).
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['src/**/*.{ts,tsx}', 'tests/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'no-console': 'error',
    },
  },
  // Archivos de configuración (Node).
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['*.config.{ts,js}', 'vitest.workspace.ts'],
    languageOptions: { globals: globals.node },
    rules: { 'no-console': 'error' },
  },
);
