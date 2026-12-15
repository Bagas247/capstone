import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'

// eslint-config-next v16 sudah berformat "flat config"; memuatnya lewat FlatCompat (bawaan template lama) membuat ESLint crash.
const eslintConfig = [
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      '@typescript-eslint/ban-ts-comment': 'warn',
      '@typescript-eslint/no-empty-object-type': 'warn',
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          vars: 'all',
          args: 'after-used',
          ignoreRestSiblings: false,
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          destructuredArrayIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^(_|ignore)',
        },
      ],
    },
  },
  {
    // Aturan baru plugin react-hooks v7 = saran optimasi React Compiler (tidak dipakai proyek ini), bukan bug.
    // Polanya sengaja dipakai: Date.now() di server component, setState di effect untuk sinkronisasi nilai/hidrasi.
    rules: {
      'react-hooks/purity': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
  {
    files: ['tailwind.config.mjs'],
    rules: { '@typescript-eslint/no-require-imports': 'off', 'import/no-anonymous-default-export': 'off' },
  },
  {
    ignores: ['.next/', 'node_modules/', 'src/payload-types.ts', 'src/payload-generated-schema.ts', 'backups/', 'bukti-bayar/', 'playwright-report/', 'test-results/'],
  },
]

export default eslintConfig
