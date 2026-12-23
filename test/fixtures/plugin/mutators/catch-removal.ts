import type { Mutator } from 'mootant'

/**
 * Removes the rejection handler of a promise chain.
 */
export let catchRemoval: Mutator = {
  meta: {
    description: 'Removes the catch handler of a promise chain.',
    url: 'https://example.mootant.org/mutators/catch-removal',
    defaultOptions: { finally: false },
  },
  create: () => ({}),
}
