import type { Plugin } from 'mootant'

import { catchRemoval } from './mutators/catch-removal'
import { awaitRemoval } from './mutators/await-removal'
import { promiseAll } from './mutators/promise-all'

/**
 * Mutators for asynchronous code.
 */
export let example: Plugin = {
  presets: {
    strict: {
      description: 'Every mutator of the plugin, for code with thorough tests.',
      mutators: { './catch-removal': 'on' },
      extends: ['./recommended'],
    },
    recommended: {
      mutators: { './await-removal': 'on', './promise-all': 'on' },
      description: 'Low-noise mutators for async code.',
    },
  },
  mutators: {
    'await-removal': awaitRemoval,
    'catch-removal': catchRemoval,
    'promise-all': promiseAll,
  },
}
