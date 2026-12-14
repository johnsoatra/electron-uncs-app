import { defineConfig } from 'eslint/config';
import tseslint from '@electron-toolkit/eslint-config-ts';

export default defineConfig(
  { ignores: ['**/node_modules', '**/dist', '**/out'] },
  tseslint.configs.recommended,
  {
    rules: {
      'linebreak-style': ['error', 'unix'],
      semi: ['error', 'always'],
      'no-console': 'warn',
      'prefer-const': 'error',
      'comma-dangle': ['error', 'always-multiline'],
      'object-curly-spacing': ['error', 'always'],
      'array-bracket-spacing': ['error', 'never'],
      'no-multiple-empty-lines': ['error', { max: 1 }],
    },
  },
);
