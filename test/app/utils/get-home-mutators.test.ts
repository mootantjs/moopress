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
    expect(
      getHomeMutators({
        mutators: createMutators(NAMES.slice(0, count)),
        preset: null,
        base: '/',
      }),
    ).toStrictEqual({ layout: 'cards' })
  })

  it('shows cards for a plugin without mutators', () => {
    expect(
      getHomeMutators({ mutators: [], preset: null, base: '/' }),
    ).toStrictEqual({ layout: 'cards' })
  })

  it('shows the example of Getting started and every name', () => {
    expect(
      getHomeMutators({
        preset: { mutators: ['reject', 'then'] },
        mutators: createMutators(NAMES),
        base: '/docs/',
      }),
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
