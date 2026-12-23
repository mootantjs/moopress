import { configDefaults, defineConfig, mergeConfig } from 'vitest/config'

import viteConfig from './vite.config.ts'

export default defineConfig(
  mergeConfig(viteConfig, {
    test: {
      coverage: {
        include: [
          'cli/**',
          'core/**',
          'app/netlify/**',
          'app/utils/**',
          'app/content.config.ts',
        ],
        thresholds: {
          statements: 100,
          functions: 100,
          branches: 100,
          lines: 100,
        },
        provider: 'v8',
      },
      exclude: [...configDefaults.exclude, 'test/fixtures/**', '.moopress/**'],
      testTimeout: 20_000,
    },
  }),
)
