import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

const TS = ['**/*.ts', '**/*.tsx'];
const WEB_API_IMPORTS = 'The web app may import only @darwaza/api/constants (no AWS SDK in the browser).';

export default defineConfig(
  { ignores: ['**/node_modules/', '**/dist/', 'coverage/'] },
  { ...js.configs.recommended, files: TS },
  ...tseslint.configs.recommendedTypeChecked.map((config) => ({ ...config, files: TS })),
  {
    files: TS,
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      'no-console': 'error',
      '@typescript-eslint/no-floating-promises': [
        'error',
        { allowForKnownSafeCalls: [{ from: 'package', package: 'node:test', name: ['test', 'it', 'describe', 'suite'] }] },
      ],
      '@typescript-eslint/no-misused-promises': ['error', { checksVoidReturn: { attributes: false } }],
      '@typescript-eslint/no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', ignoreRestSiblings: true }],
      '@typescript-eslint/require-await': 'off',
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      eqeqeq: 'error',
      'no-restricted-syntax': ['error', 'TSEnumDeclaration', 'TSModuleDeclaration', 'TSParameterProperty'],
    },
  },
  {
    files: ['apps/darwaza-api/local/**/*.ts'],
    rules: { 'no-console': 'off' },
  },
  {
    files: ['apps/darwaza-web/src/**/*.ts', 'apps/darwaza-web/src/**/*.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: '@darwaza/api', message: WEB_API_IMPORTS }],
          patterns: [
            { group: ['node:*', '@aws-sdk/*'], message: 'Browser code: no Node or AWS imports.' },
            { group: ['@darwaza/api/*', '!@darwaza/api/constants'], message: WEB_API_IMPORTS },
          ],
        },
      ],
      'no-restricted-globals': ['error', 'process', 'Buffer', 'require', '__dirname', 'global'],
    },
  },
);
