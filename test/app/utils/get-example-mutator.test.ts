import { describe, expect, it } from 'vitest'

import { getExampleMutator } from '../../../app/utils/get-example-mutator'

/**
 * Data of a mutator that the choice of the example reads.
 */
type Page = Parameters<typeof getExampleMutator>[0][number]

/**
 * Pairs a mutator with a page that has only an example.
 *
 * @param name - Name of the mutator.
 * @param before - Code before the change.
 * @param after - Code after the change.
 * @returns Mutator with its page.
 */
function createPage(name: string, before: string, after: string): Page {
  return { entry: { data: { example: { before, after } } }, mutator: { name } }
}

/**
 * Mutators of a plugin, sorted by name.
 */
const MUTATORS = [
  createPage('all-settled', 'Promise.all(tasks)', 'Promise.allSettled(tasks)'),
  createPage('await-removal', 'await save()', 'save()'),
  createPage('catch-removal', 'save().catch(log)', 'save()'),
  createPage('then-removal', 'a.then(b)', 'a'),
  createPage('timer-delay', '\n  a.then(b)\n', 'b\n'),
]

/**
 * Settings of a site without a preset and without a choice of the author.
 */
const OPTIONS = {
  configFile: 'moopress.config.ts',
  featuredMutator: null,
  preset: null,
}

describe('getExampleMutator', () => {
  it('picks the shortest example of the mutators that the preset turns on', () => {
    expect(
      getExampleMutator(MUTATORS, {
        ...OPTIONS,
        preset: {
          mutators: ['all-settled', 'await-removal', 'catch-removal'],
          id: 'example/recommended',
        },
      }),
    ).toBe(MUTATORS[1])
  })

  it('picks the first of the shortest examples without a preset', () => {
    expect(getExampleMutator(MUTATORS, OPTIONS)).toBe(MUTATORS[3])
  })

  it('picks from all the mutators when the preset turns none on', () => {
    let preset = { id: 'example/empty', mutators: [] }

    expect(getExampleMutator(MUTATORS, { ...OPTIONS, preset })).toBe(
      MUTATORS[3],
    )
    expect(
      getExampleMutator(MUTATORS, {
        ...OPTIONS,
        featuredMutator: 'all-settled',
        preset,
      }),
    ).toBe(MUTATORS[0])
  })

  it('picks the mutator that the configuration names', () => {
    expect(
      getExampleMutator(MUTATORS, {
        ...OPTIONS,
        preset: {
          mutators: ['all-settled', 'await-removal'],
          id: 'example/recommended',
        },
        featuredMutator: 'all-settled',
      }),
    ).toBe(MUTATORS[0])
  })

  it('has no example without mutators', () => {
    expect(getExampleMutator([], OPTIONS)).toBeUndefined()
  })

  it('rejects a mutator that the preset does not turn on', () => {
    expect(() =>
      getExampleMutator(MUTATORS, {
        ...OPTIONS,
        preset: {
          mutators: ['all-settled', 'await-removal'],
          id: 'example/recommended',
        },
        featuredMutator: 'timer-delay',
      }),
    ).toThrow(
      'moopress.config.ts: plugin.featuredMutator must be a mutator that example/recommended turns on, not timer-delay. Use one of: all-settled, await-removal.',
    )
  })

  it('rejects a mutator that the plugin does not have', () => {
    expect(() =>
      getExampleMutator(MUTATORS.slice(0, 2), {
        ...OPTIONS,
        featuredMutator: 'example/await-removal',
      }),
    ).toThrow(
      'moopress.config.ts: plugin.featuredMutator must be a mutator of the plugin, not example/await-removal. Use one of: all-settled, await-removal.',
    )
    expect(() =>
      getExampleMutator([], { ...OPTIONS, featuredMutator: 'await-removal' }),
    ).toThrow(
      /^moopress\.config\.ts: plugin\.featuredMutator must be a mutator of the plugin, not await-removal\.$/u,
    )
  })
})
