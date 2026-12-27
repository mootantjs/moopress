import type { PresetData } from './get-plugin'

/**
 * What the choice of the example depends on.
 */
interface ExampleOptions {
  /**
   * Preset that the configuration of the pages turns on, or null.
   */
  preset: Pick<PresetData, 'mutators' | 'id'> | null

  /**
   * Name of the mutator from `plugin.featuredMutator`, or null without one.
   */
  featuredMutator: string | null

  /**
   * Name of the configuration file, for errors.
   */
  configFile: string
}

/**
 * Mutator with what the choice of the example needs from its page.
 */
interface ExampleCandidate {
  /**
   * Entry of the page with its example mutant.
   */
  entry: { data: { example: { before: string; after: string } } }

  /**
   * Mutator of the page.
   */
  mutator: { name: string }
}

/**
 * Picks the mutator that the home page and Getting started show as an example.
 * It is one that the preset of the setup turns on, so the example works with
 * the configuration the pages give; without a preset, or when its preset turns
 * none of them on, it may be any mutator. Of these, the configuration names
 * one, since only the author knows which mutator tells the most about the
 * plugin. By default it is the one with the shortest example, which is the
 * easiest to read at a glance.
 *
 * @param mutators - Mutators with their pages, sorted by name.
 * @param options - Preset of the setup and the choice of the author.
 * @returns The mutator of the examples, or undefined for a plugin without
 *   mutators.
 * @throws {Error} When the configuration names a mutator that the plugin does
 *   not have or the preset does not turn on.
 */
export function getExampleMutator<Page extends ExampleCandidate>(
  mutators: readonly Page[],
  { featuredMutator, configFile, preset }: ExampleOptions,
): undefined | Page {
  let enabled = mutators.filter(({ mutator }) =>
    preset?.mutators.includes(mutator.name),
  )
  let candidates = enabled.length > 0 ? enabled : mutators
  if (featuredMutator === null) {
    return candidates.toSorted((a, b) => getLength(a) - getLength(b))[0]
  }
  let featured = candidates.find(
    ({ mutator }) => mutator.name === featuredMutator,
  )
  if (!featured) {
    let source =
      enabled.length > 0 ? `that ${preset!.id} turns on` : 'of the plugin'
    let names = candidates.map(({ mutator }) => mutator.name)
    throw new Error(
      `${configFile}: plugin.featuredMutator must be a mutator ${source}, not ${featuredMutator}.${names.length > 0 ? ` Use one of: ${names.join(', ')}.` : ''}`,
    )
  }
  return featured
}

/**
 * Measures the example of a mutator.
 *
 * @param page - Mutator with its page.
 * @returns Characters of the code before and after the change.
 */
function getLength({ entry }: ExampleCandidate): number {
  let { before, after } = entry.data.example
  return before.trim().length + after.trim().length
}
