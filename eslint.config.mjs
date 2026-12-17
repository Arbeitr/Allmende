import { dirname } from 'path'
import { fileURLToPath } from 'url'
import { FlatCompat } from '@eslint/eslintrc'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const compat = new FlatCompat({
  baseDirectory: __dirname,
})

const eslintConfig = [
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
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
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/lib/access/roles.ts', 'src/payload-types.ts', 'src/migrations/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          // yunohost_setup is a state check, not a privilege level
          selector:
            "BinaryExpression[operator=/^[!=]==$/][left.property.name='role'][right.type='Literal'][right.value!='yunohost_setup']",
          message:
            'Use isSuperAdmin / isSubAdminOrAbove / isCreatorOrAbove from @/lib/access/roles instead of comparing roles by hand.',
        },
        {
          selector:
            "CallExpression[callee.property.name='includes'][arguments.0.property.name='role']",
          message:
            'Use isSuperAdmin / isSubAdminOrAbove / isCreatorOrAbove from @/lib/access/roles instead of comparing roles by hand.',
        },
      ],
    },
  },
  {
    // Server code logs through @/lib/logger (structured, redacted); client code is exempt
    files: [
      'src/app/api/**/*.ts',
      'src/collections/**/*.ts',
      'src/globals/**/*.ts',
      'src/lib/**/*.ts',
    ],
    ignores: [
      'src/lib/offline/**',
      'src/lib/canvas/**',
      'src/lib/hooks/**',
      'src/lib/canvas-*.ts',
      'src/lib/auth-client.ts',
      'src/lib/env.ts',
    ],
    rules: { 'no-console': 'error' },
  },
  {
    ignores: ['.next/'],
  },
]

export default eslintConfig
