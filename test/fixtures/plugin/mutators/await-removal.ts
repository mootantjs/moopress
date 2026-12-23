import type { Mutator } from 'mootant'

/**
 * Removes `await` before a call.
 */
export let awaitRemoval: Mutator = {
  meta: {
    description: 'Removes await before a call.',
    url: 'https://example.mootant.org/mutators/await-removal',
  },
  create: () => ({}),
}
