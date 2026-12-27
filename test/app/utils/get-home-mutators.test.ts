import { describe, expect, it } from 'vitest'

import type { MutatorEntry } from '../../../app/utils/get-site-pages'

import {
  getHomeMutators,
  CARD_LIMIT,
} from '../../../app/utils/get-home-mutators'

/**
 * Pairs mutators of the plugin `example` with the entries of their pages.
 *
 * @param names - Names of the mutators, sorted.
 * @returns Mutators with their pages.
 */
function createMutators(names: string[]): MutatorEntry[] {
  return names.map(name => ({
    entry: {
      data: {
        description: `Removes ${name}. Tests catch it by checking the result.`,
        example: { before: `${name}(user)`, after: 'user' },
        shortDescription: `Removes ${name}.`,
        title: name,
      },
    },
    mutator: { id: `example/${name}`, presets: [], name },
  }))
}

/**
 * Names of five mutators, more than a row of cards.
 */
const NAMES = ['catch', 'finally', 'reject', 'resolve', 'then']

describe('getHomeMutators', () => {
  it.each([1, CARD_LIMIT])('shows %i of a row of mutators as cards', count => {
    let mutators = createMutators(NAMES.slice(0, count))

    expect(
      getHomeMutators({ example: mutators[0], base: '/', mutators }),
    ).toStrictEqual({ layout: 'cards' })
  })

  it('shows cards for a plugin without mutators', () => {
    expect(
      getHomeMutators({ example: undefined, mutators: [], base: '/' }),
    ).toStrictEqual({ layout: 'cards' })
  })

  it('shows the example of the site and every name', () => {
    let mutators = createMutators(NAMES)

    expect(
      getHomeMutators({ example: mutators[2], base: '/docs/', mutators }),
    ).toStrictEqual({
      example: {
        description: 'Removes reject. Tests catch it by checking the result.',
        href: '/docs/mutators/reject',
        before: 'reject(user)',
        id: 'example/reject',
        title: 'reject',
        after: 'user',
      },
      links: NAMES.map(name => ({
        href: `/docs/mutators/${name}`,
        title: name,
      })),
      layout: 'panel',
    })
  })
})
