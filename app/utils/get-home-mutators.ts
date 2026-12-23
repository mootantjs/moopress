import type { MutatorEntry } from './get-site-pages'
import type { PresetData } from './get-plugin'

import { getExampleMutator } from './get-example-mutator'
import { PAGES } from './get-site-pages'
import { joinUrl } from './join-url'

/**
 * Most mutators that the home page shows as cards: one row of them.
 */
export const CARD_LIMIT = 3

/**
 * What the Mutators section of the home page shows: cards, or a panel with one
 * example and the names of all the mutators.
 */
export type HomeMutators =
  | {
      example: MutatorExample
      links: MutatorLink[]
      layout: 'panel'
    }
  | {
      layout: 'cards'
    }

/**
 * Mutator that the panel shows in full.
 */
interface MutatorExample extends MutatorLink {
  /**
   * Text of its page for search engines and link previews, which the panel
   * shows under the change.
   */
  description: string

  /**
   * Code before the change.
   */
  before: string

  /**
   * Code after the change.
   */
  after: string

  /**
   * Full id, such as `react/children-slot`.
   */
  id: string
}

/**
 * What the section takes from the site.
 */
interface HomeMutatorsInput {
  /**
   * Preset that the configuration of the pages turns on, or null.
   */
  preset: Pick<PresetData, 'mutators'> | null

  /**
   * Mutators with their pages, sorted by name.
   */
  mutators: readonly MutatorEntry[]

  /**
   * Path the site is served under.
   */
  base: string
}

/**
 * Link to the page of a mutator.
 */
interface MutatorLink {
  /**
   * Name of the mutator, the title of its page.
   */
  title: string

  /**
   * Address of its page.
   */
  href: string
}

/**
 * Chooses how the home page shows the mutators. A row of cards shows each
 * mutator with its example. More cards make many rows that are hard to scan, so
 * the page shows one mutator in full instead: its change and the description of
 * its page, the same example as Getting started. The names of all the mutators
 * link to their pages.
 *
 * @param input - Mutators and the setup of the site.
 * @returns The layout of the section and its data.
 */
export function getHomeMutators(input: HomeMutatorsInput): HomeMutators {
  let { mutators, preset, base } = input
  let example = getExampleMutator(mutators, preset)
  if (example === undefined || mutators.length <= CARD_LIMIT) {
    return { layout: 'cards' }
  }
  return {
    example: {
      ...toLink(example, base),
      description: example.entry.data.description,
      before: example.entry.data.example.before,
      after: example.entry.data.example.after,
      id: example.mutator.id,
    },
    links: mutators.map(page => toLink(page, base)),
    layout: 'panel',
  }
}

/**
 * Links a mutator to its page.
 *
 * @param page - Mutator with its page.
 * @param base - Path the site is served under.
 * @returns Name of the mutator and the address of its page.
 */
function toLink({ mutator, entry }: MutatorEntry, base: string): MutatorLink {
  return {
    href: joinUrl(base, `${PAGES.mutators.path}/${mutator.name}`),
    title: entry.data.title,
  }
}
