// Lint rules chosen to catch the mistakes that matter in this code base:
// missing imports, dead variables, and calling the translate function `t` where a local `t` hides it.
import globals from 'globals';

const local = {
  rules: {
    'translate-not-shadowed': {
      meta: { type: 'problem', schema: [], messages: { shadowed: '`t(…)` here is not the i18n function — a local `t` shadows the import.' } },
      create(context) {
        return {
          CallExpression(node) {
            if (node.callee.type !== 'Identifier' || node.callee.name !== 't') return;
            let scope = context.sourceCode.getScope(node), found = null;
            while (scope && !found) { found = scope.set.get('t') || null; scope = scope.upper; }
            if (found && found.scope.type !== 'module') context.report({ node, messageId: 'shadowed' });
          },
        };
      },
    },
  },
};

export default [
  { ignores: ['index.html', 'node_modules/**'] },
  {
    files: ['src/**/*.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: { ...globals.browser } },
    plugins: { local },
    rules: {
      'no-undef': 'error',
      'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none', varsIgnorePattern: '^_' }],
      'no-dupe-keys': 'error',
      'no-dupe-class-members': 'error',
      'no-unreachable': 'warn',
      'no-const-assign': 'error',
      'local/translate-not-shadowed': 'error',
    },
  },
  {
    files: ['*.mjs', 'tools/**/*.mjs', 'test/**/*.mjs', 'eslint.config.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: { ...globals.node, ...globals.browser } },
    rules: { 'no-undef': 'error', 'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }] },
  },
];
