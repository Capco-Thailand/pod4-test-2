import js from '@eslint/js';
import react from 'eslint-plugin-react';
import globals from 'globals';

export default [
  { ignores: ['**/dist/**', 'playwright-report/**', 'test-results/**', 'foundation/**', 'design/**', '_bmad/**', '.agents/**'] },
  js.configs.recommended,
  { languageOptions: { globals: globals.node } },
  {
    files: ['tests/**/*.spec.js'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['apps/web/src/**/*.{js,jsx}'],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { react },
    rules: { 'react/jsx-uses-vars': 'error' },
  },
];
