import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import boundaries from 'eslint-plugin-boundaries'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', 'coverage']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: { boundaries },
    settings: {
      'boundaries/include': ['src/**/*'],
      'import/resolver': { typescript: { project: './tsconfig.app.json' } },
      'boundaries/elements': [
        { type: 'app', pattern: 'src/app/**' },
        { type: 'features', pattern: 'src/features/*/**', capture: ['featureName'] },
        { type: 'entities', pattern: 'src/entities/*/**' },
        { type: 'shared', pattern: 'src/shared/**' },
      ],
    },
    rules: {
      // Arquitectura por capas (docs/10-arquitectura-frontend.md):
      // app Ã¢â€ â€™ features Ã¢â€ â€™ entities Ã¢â€ â€™ shared. Una feature no importa otra feature.
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          policies: [
            {
              from: { element: { type: 'app' } },
              allow: { to: { element: { type: ['app', 'features', 'entities', 'shared'] } } },
            },
            {
              from: { element: { type: 'features' } },
              allow: {
                to: [
                  { element: { type: 'entities' } },
                  { element: { type: 'shared' } },
                  {
                    element: {
                      type: 'features',
                      captured: { featureName: '{{ from.element.captured.featureName }}' },
                    },
                  },
                ],
              },
            },
            {
              from: { element: { type: 'entities' } },
              allow: { to: { element: { type: ['entities', 'shared'] } } },
            },
            {
              from: { element: { type: 'shared' } },
              allow: { to: { element: { type: 'shared' } } },
            },
          ],
        },
      ],
    },
  },
])