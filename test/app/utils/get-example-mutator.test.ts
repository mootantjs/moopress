import { describe, expect, it } from 'vitest'

import { getExampleMutator } from '../../../app/utils/get-example-mutator'

/**
 * Mutators of a plugin, sorted by name.
 */
const MUTATORS = [
  { mutator: { name: 'await-removal' } },
  { mutator: { name: 'catch-removal' } },
  { mutator: { name: 'promise-all' } },
]

describe('getExampleMutator', () => {
  it('picks the first mutator that the preset turns on', () => {
    expect(
      getExampleMutator(MUTATORS, {
        mutators: ['catch-removal', 'promise-all'],
      }),
    ).toBe(MUTATORS[1])
  })

  it('picks the first mutator without a preset', () => {
    expect(getExampleMutator(MUTATORS, null)).toBe(MUTATORS[0])
  })

  it('picks the first mutator when the preset turns none on', () => {
    expect(getExampleMutator(MUTATORS, { mutators: [] })).toBe(MUTATORS[0])
  })

  it('has no example without mutators', () => {
    expect(getExampleMutator([], null)).toBeUndefined()
  })
})
