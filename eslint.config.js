// @ts-check
import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import astro from 'eslint-plugin-astro';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig(
  {
    ignores: ['dist/', '.astro/', 'docs/prototypes/', 'playwright-report/', 'test-results/', '.lighthouseci/'],
  },
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
        extraFileExtensions: ['.astro'],
      },
    },
  },
  astro.configs['flat/recommended'],
  astro.configs['flat/jsx-a11y-strict'],
  {
    files: ['**/*.ts', '**/*.astro'],
    rules: {
      // Explicit return types are the contract a reader (or an agent) relies on without reading the body.
      '@typescript-eslint/explicit-function-return-type': [
        'error',
        { allowExpressions: true, allowTypedFunctionExpressions: true, allowHigherOrderFunctions: true },
      ],
      // A boolean reads as a question: `isReady`, `hasStarted`, `shouldOpen`.
      '@typescript-eslint/naming-convention': [
        'error',
        {
          selector: 'variable',
          types: ['boolean'],
          format: ['PascalCase'],
          prefix: ['is', 'are', 'has', 'can', 'should', 'was', 'did', 'does', 'will'],
        },
      ],
    },
  },
  {
    // The office scene is being reworked on another branch: it follows these two rules once that work lands.
    files: ['src/scene/office/**', 'src/components/office/**'],
    rules: { '@typescript-eslint/explicit-function-return-type': 'off', '@typescript-eslint/naming-convention': 'off' },
  },
  {
    files: ['**/*.astro'],
    languageOptions: {
      // astro-eslint-parser has no project service; it reads the tsconfig instead.
      parserOptions: { parser: tseslint.parser, projectService: false, project: true },
    },
    rules: {
      // The parser types JSX in template expressions as an error type: mapping a list to elements would always fail.
      '@typescript-eslint/no-unsafe-return': 'off',
    },
  },
  {
    files: ['**/*.js'],
    extends: [tseslint.configs.disableTypeChecked],
  },
);
