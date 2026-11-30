// Shared flat config. Packages import this and add their own rules (apps/web adds Next.js).
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import local from './scripts/eslint-plugin-local.mjs';

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/.next/**',
      '**/dist/**',
      '**/coverage/**',
      '**/*.d.ts',
      '**/public/sw.js',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    plugins: { local },
    rules: {
      'local/no-raw-colour': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  { files: ['packages/core/src/**/*.ts'], rules: { 'local/no-wall-clock': 'error' } },
  // The colour tooling's own tests need literal colours (same exception as scripts/check-hex.mjs).
  { files: ['packages/ui/test/contrast.test.ts'], rules: { 'local/no-raw-colour': 'off' } },
  {
    files: ['**/*.mjs', '**/*.cjs'],
    languageOptions: { globals: { console: 'readonly', process: 'readonly', URL: 'readonly' } },
  },
);
