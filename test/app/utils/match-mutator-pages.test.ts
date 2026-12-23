import { describe, expect, it } from 'vitest'

import type { MutatorData } from '../../../app/utils/get-plugin'

import { matchMutatorPages } from '../../../app/utils/match-mutator-pages'

/**
 * Describes a mutator of the `example` plugin.
 *
 * @param name - Mutator name inside the plugin, such as `await-removal`.
 * @returns Mutator as `getPlugin` reads it.
 */
function createMutator(name: string): MutatorData {
  return { id: `example/${name}`, presets: [], name }
}

/**
 * Where the pages are.
 */
const PLACE = { configFile: 'moopress.config.ts', docs: 'docs' }

/**
 * Mutators of the plugin, sorted by name.
 */
let mutators = ['await-removal', 'catch-removal', 'promise-all'].map(name =>
  createMutator(name),
)

describe('matchMutatorPages', () => {
  it('pairs each mutator with its page in the order of the mutators', () => {
    let entries = [
      { title: 'promise-all', id: 'promise-all' },
      { title: 'await-removal', id: 'await-removal' },
      { title: 'catch-removal', id: 'catch-removal' },
    ]

    expect(matchMutatorPages(mutators, entries, PLACE)).toStrictEqual([
      { mutator: mutators[0], entry: entries[1] },
      { mutator: mutators[1], entry: entries[2] },
      { mutator: mutators[2], entry: entries[0] },
    ])
  })

  it('returns nothing for a plugin without mutators and pages', () => {
    expect(matchMutatorPages([], [], PLACE)).toStrictEqual([])
  })

  it('names a page without a mutator', () => {
    expect(() =>
      matchMutatorPages(
        mutators,
        [
          { id: 'await-removal' },
          { id: 'catch-removal' },
          { id: 'promise-all' },
          { id: 'promise-race' },
        ],
        PLACE,
      ),
    ).toThrow(
      'docs/promise-race.md describes no mutator of the plugin. Its mutators: await-removal, catch-removal, promise-all. Build the plugin again if the mutator is new.',
    )
  })

  it('names a page of a plugin without mutators', () => {
    expect(() =>
      matchMutatorPages([], [{ id: 'promise-race' }], PLACE),
    ).toThrow(
      'docs/promise-race.md describes no mutator of the plugin. Build the plugin again if the mutator is new.',
    )
  })

  it.each(['Await-Removal', 'await_removal', 'AwaitRemoval', 'await removal'])(
    'tells the exact name of the page %s.md',
    id => {
      expect(() =>
        matchMutatorPages(
          mutators,
          [{ id }, { id: 'catch-removal' }, { id: 'overview' }],
          PLACE,
        ),
      ).toThrow(
        `Rename docs/${id}.md to docs/await-removal.md: a page must have the exact name of its mutator.`,
      )
    },
  )

  it('tells the exact names of several pages', () => {
    expect(() =>
      matchMutatorPages(
        mutators,
        [{ id: 'Promise-All' }, { id: 'catch_removal' }],
        PLACE,
      ),
    ).toThrow(
      'Rename docs/Promise-All.md to docs/promise-all.md, docs/catch_removal.md to docs/catch-removal.md: a page must have the exact name of its mutator.',
    )
  })

  it('does not rename a page to one that exists', () => {
    expect(() =>
      matchMutatorPages(
        [createMutator('await-removal')],
        [{ id: 'await-removal' }, { id: 'Await-Removal' }],
        PLACE,
      ),
    ).toThrow(
      'docs/Await-Removal.md describes no mutator of the plugin. Its mutators: await-removal.',
    )
  })

  it('names every page without a mutator before the missing pages', () => {
    expect(() =>
      matchMutatorPages(mutators, [{ id: 'overview' }, { id: 'await' }], {
        ...PLACE,
        docs: 'pages/mutators',
      }),
    ).toThrow(
      'pages/mutators/overview.md, pages/mutators/await.md describe no mutator of the plugin. Its mutators: await-removal, catch-removal, promise-all. Build the plugin again if the mutator is new.',
    )
  })

  it('names the pages that are missing', () => {
    expect(() =>
      matchMutatorPages(mutators, [{ id: 'catch-removal' }], PLACE),
    ).toThrow(
      'Write a page for each mutator: docs/await-removal.md, docs/promise-all.md.',
    )
    expect(() =>
      matchMutatorPages(
        mutators,
        [{ id: 'catch-removal' }, { id: 'promise-all' }],
        PLACE,
      ),
    ).toThrow(/^Write a page for each mutator: docs\/await-removal\.md\.$/u)
  })

  it('tells how to name another directory when it has no pages', () => {
    expect(() =>
      matchMutatorPages([createMutator('await-removal')], [], PLACE),
    ).toThrow(
      'Write a page for each mutator: docs/await-removal.md. For pages in another directory, set docs in moopress.config.ts.',
    )
  })
})
