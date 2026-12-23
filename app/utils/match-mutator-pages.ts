import type { MutatorData } from './get-plugin'

/**
 * Mutator with its page.
 */
export interface MutatorPage<Entry> {
  /**
   * Data of the mutator from the plugin.
   */
  mutator: MutatorData

  /**
   * Entry of its Markdown page.
   */
  entry: Entry
}

/**
 * Where the pages are, for errors.
 */
interface PagesPlace {
  /**
   * Name of the configuration file.
   */
  configFile: string

  /**
   * Directory with the pages relative to the project.
   */
  docs: string
}

/**
 * Pairs every mutator with its page in the docs directory. The name of the file
 * is the exact name of the mutator, since the links to the file on GitHub are
 * made from it. For a page whose name differs only in letter case or in the
 * characters between the words, the error tells the expected name.
 *
 * @param mutators - Mutators of the plugin.
 * @param entries - Pages, whose id is the file name without `.md`.
 * @param place - Where the pages are, for errors.
 * @returns Mutators with their pages, in the order of the mutators.
 * @throws {Error} When a mutator has no page, a page has no mutator or a page
 *   has another spelling than its mutator.
 */
export function matchMutatorPages<Entry extends { id: string }>(
  mutators: readonly MutatorData[],
  entries: readonly Entry[],
  { docs: directory, configFile }: PagesPlace,
): MutatorPage<Entry>[] {
  let pages = new Map(entries.map(entry => [entry.id, entry]))
  let names = mutators.map(mutator => mutator.name)
  let missing = names.filter(name => !pages.has(name))
  let stray = [...pages.keys()].filter(id => !names.includes(id))
  let spellings = new Map(missing.map(name => [toLetters(name), name]))
  let renames = stray.flatMap(id => {
    let name = spellings.get(toLetters(id))
    return name === undefined ?
        []
      : [`${directory}/${id}.md to ${directory}/${name}.md`]
  })
  if (renames.length > 0) {
    throw new Error(
      `Rename ${renames.join(', ')}: a page must have the exact name of its mutator.`,
    )
  }
  if (stray.length > 0) {
    let known = names.length > 0 ? ` Its mutators: ${names.join(', ')}.` : ''
    throw new Error(
      `${stray.map(id => `${directory}/${id}.md`).join(', ')} ${stray.length === 1 ? 'describes' : 'describe'} no mutator of the plugin.${known} Build the plugin again if the mutator is new.`,
    )
  }
  if (missing.length > 0) {
    let advice =
      entries.length === 0 ?
        ` For pages in another directory, set docs in ${configFile}.`
      : ''
    throw new Error(
      `Write a page for each mutator: ${missing.map(name => `${directory}/${name}.md`).join(', ')}.${advice}`,
    )
  }
  return mutators.map(mutator => ({
    entry: pages.get(mutator.name)!,
    mutator,
  }))
}

/**
 * Reduces a name to its letters and digits, so `Timer-Delay`, `timer_delay` and
 * `TimerDelay` count as other spellings of `timer-delay`.
 *
 * @param name - Name of a mutator or of a page.
 * @returns Lowercase letters and digits of the name.
 */
function toLetters(name: string): string {
  return name.toLowerCase().replaceAll(/[^\p{L}\p{N}]/gu, '')
}
