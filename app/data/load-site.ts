import type { CollectionEntry } from 'astro:content'

import { getCollection } from 'astro:content'
import entry from 'virtual:moopress/plugin'
import paths from 'virtual:moopress/paths'
import data from 'virtual:moopress/data'

import type { NavigationSection } from '../utils/get-navigation'
import type { MutatorPage } from '../utils/match-mutator-pages'
import type { PluginData } from '../utils/get-plugin'
import type { Setup } from '../utils/get-setup'

import { matchMutatorPages } from '../utils/match-mutator-pages'
import { getExampleMutator } from '../utils/get-example-mutator'
import { getNavigation } from '../utils/get-navigation'
import { getPlugin } from '../utils/get-plugin'
import { listPages } from '../utils/list-pages'
import { getSetup } from '../utils/get-setup'

/**
 * Everything the pages of the site are built from.
 */
export interface Site {
  /**
   * Mutator that the pages show as an example, or undefined for a plugin
   * without mutators.
   */
  example: MutatorPage<CollectionEntry<'mutators'>> | undefined

  /**
   * Mutators with their pages, sorted by name.
   */
  mutators: MutatorPage<CollectionEntry<'mutators'>>[]

  /**
   * Sections of the navigation.
   */
  navigation: NavigationSection[]

  /**
   * Mutators and presets of the plugin, with its namespace.
   */
  plugin: PluginData

  /**
   * Commands and configuration that set the plugin up in a project.
   */
  setup: Setup
}

/**
 * Reads the plugin and its pages. Errors name what to fix in the plugin, its
 * docs or the configuration.
 *
 * @returns Data of the site.
 */
export async function loadSite(): Promise<Site> {
  let plugin = getPlugin(entry, { ...data.plugin, configFile: data.configFile })
  let mutators = matchMutatorPages(
    plugin.mutators,
    /* Astro would warn about an empty collection for every page of the site. */
    listPages(paths.docs).length > 0 ? await getCollection('mutators') : [],
    data,
  )
  let navigation = getNavigation({
    mutators: mutators.map(page => ({
      title: page.entry.data.title,
      name: page.mutator.name,
    })),
    contributing: data.contributing !== null,
    changelog: data.changelog !== null,
    base: data.base,
  })
  let setup = getSetup(plugin, data.package)
  return {
    example: getExampleMutator(mutators, {
      featuredMutator: data.plugin.featuredMutator,
      configFile: data.configFile,
      preset: setup.preset,
    }),
    navigation,
    mutators,
    plugin,
    setup,
  }
}
