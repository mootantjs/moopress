import type { Mutator } from 'mootant'

/**
 * Turns `Promise.all` into `Promise.allSettled`.
 */
export let promiseAll: Mutator = {
  meta: {
    description: 'Replaces Promise.all with Promise.allSettled.',
    url: 'https://example.mootant.org/mutators/promise-all',
  },
  create: () => ({}),
}
