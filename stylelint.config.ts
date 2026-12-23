import type { Config } from 'stylelint'

export default {
  overrides: [
    {
      customSyntax: 'postcss-html',
      files: ['**/*.astro'],
    },
  ],
  ignoreFiles: ['coverage/**/*', 'dist/**/*'],
  extends: '@azat-io/stylelint-config',
} satisfies Config
