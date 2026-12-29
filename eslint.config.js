import js from '@eslint/js'
import pluginVue from 'eslint-plugin-vue'
import globals from 'globals'
import prettier from 'eslint-config-prettier'

export default [
  { ignores: ['dist/**', 'node_modules/**', 'public/**'] },
  js.configs.recommended,
  ...pluginVue.configs['flat/recommended'],
  prettier,
  {
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      'vue/multi-word-component-names': 'off',
    },
  },
  {
    files: ['src/**/*.{js,vue}'],
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    files: ['server/**/*.js', 'api/**/*.js', 'scripts/**/*.mjs', 'tests/**/*.mjs', '.claude/hooks/**/*.mjs', 'vite.config.js', 'eslint.config.js'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    files: ['src/ui/**/*.vue'],
    rules: { 'vue/require-default-prop': 'off' },
  },
  ...importBoundaries(),
]

function importBoundaries() {
  const restrict = (files, patterns) => ({ files, rules: { 'no-restricted-imports': ['error', { patterns }] } })
  const platform = 'server/platform is domain-agnostic: import only from server/platform and packages.'
  return [
    restrict(['src/**/*.{js,vue}'], [
      { regex: '^(\\.\\./)+server/', message: 'The SPA talks to the API over HTTP (src/lib/api.js); move shared rules to shared/.' },
    ]),
    restrict(['shared/**/*.js'], [
      { regex: '^\\.\\./', message: 'shared/ runs in the browser and in Node: import only from shared/.' },
      { regex: '^[^.]', message: 'shared/ holds pure rules without dependencies.' },
    ]),
    restrict(['server/platform/*.js'], [{ regex: '^\\.\\./', message: platform }]),
    restrict(['server/platform/*/**/*.js'], [{ regex: '^\\.\\./\\.\\./', message: platform }]),
    {
      ...restrict(['server/*/**/*.js'], [
        { regex: '^(?!\\./data\\.js$).*/data\\.js$', message: "A module's data access is private: depend on it through injected functions." },
      ]),
      ignores: ['server/platform/**'],
    },
  ]
}
