import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist/', '.temp/', '.claude/'] },
  js.configs.recommended,
  {
    languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: { ...globals.browser, ...globals.node } },
    rules: { 'no-empty': ['error', { allowEmptyCatch: true }] },
  },
];
