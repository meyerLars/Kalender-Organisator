import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'data/private'] },
  {
    files: ['**/*.{ts,tsx,js,mjs}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: {
      ecmaVersion: 2023,
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      // Echte Daten dürfen nie in den Build gelangen (siehe CLAUDE.md, E3).
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/data/private', '**/data/private/**'],
              message:
                'data/private/ enthält echte Daten und darf nicht importiert werden. Echte Daten nur per Import in der Oberfläche laden.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite],
  },
)
