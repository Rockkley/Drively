import globals from 'globals';

export default [
  { ignores: ['dist/**'] },
  {
    files: ['**/*.js'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: globals.browser },
    rules: { 'no-undef': 'error', 'no-redeclare': 'error', 'no-dupe-keys': 'error', 'no-import-assign': 'error', 'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }], 'no-empty': 'error', 'no-duplicate-imports': 'error' }
  }
];
