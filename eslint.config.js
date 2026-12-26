import js from '@eslint/js';
import globals from 'globals';

export default [
  {
    ignores: [
      '.unlighthouse/**',
      '.themecad/**',
      'node_modules/**',
      'dist/**',
      'packages/**/dist/**',
      'lib/**',
      'experiments/**',
      'essays/**',
      'companion/**',
      'glossary/**',
      'analysis/**',
      'quadratics/**',
      'scripts/build-manifest.js',
      'scripts/manifest_editor.js',
      'scripts/manifest_schema.js',
      'scripts/split-manifest.js',
      'split_repo.js',
    ],
  },
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.node,
        tf: 'readonly',
        marked: 'readonly',
        mermaid: 'readonly',
        Chart: 'readonly',
      },
    },
    rules: {
      'no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrors: 'none',
        },
      ],
      'no-useless-escape': 'warn',
    },
  },
  {
    // Files that run only in Node (tests, scripts, etc.)
    files: ['test/**/*.js', '**/*.config.js'],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
  },
];
