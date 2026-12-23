import type { KnipConfig } from 'knip'

export default {
  entry: [
    'app/pages/**/*.astro',
    'app/content.config.ts',
    'app/{pages,routes}/**/*.ts',
  ],
  ignore: ['test/fixtures/**'],
} satisfies KnipConfig
