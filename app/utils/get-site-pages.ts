import type { MutatorPage } from './match-mutator-pages'

/**
 * Page of the site as the files for agents and the social images describe it.
 */
export interface SitePage {
  /**
   * Section of the navigation that lists the page, such as `Guide`, or null for
   * the home page.
   */
  section: string | null

  /**
   * What the page is about, in one or two sentences.
   */
  description: string

  /**
   * Heading of the page, also the text of links to it.
   */
  title: string

  /**
   * Path of the page from the base without slashes at the ends, such as
   * `mutators/await-removal`; empty for the home page.
   */
  path: string
}

/**
 * Mutator with the entry of its page, as `loadSite` pairs them.
 */
export type MutatorEntry = MutatorPage<{
  data: MutatorFrontmatter
  body?: string
}>

/**
 * Frontmatter of a mutator page that the files for agents and the social images
 * show.
 */
interface MutatorFrontmatter {
  /**
   * Example mutant: the code before and after the change. An empty `after`
   * removes the code.
   */
  example: { before: string; after: string }

  /**
   * One sentence for lists of mutators.
   */
  shortDescription: string

  /**
   * Text for search engines and link previews, which the home page also shows
   * for the example mutator.
   */
  description: string

  /**
   * Title of the page, the name of the mutator.
   */
  title: string
}

/**
 * What the list of pages depends on.
 */
interface SitePagesInput {
  /**
   * Mutators with their pages, in the order of the navigation.
   */
  mutators: readonly MutatorEntry[]

  /**
   * Whether the project has a contributing guide.
   */
  contributing: boolean

  /**
   * Text of the home page.
   */
  description: string

  /**
   * Whether the project has a changelog.
   */
  changelog: boolean

  /**
   * Heading of the home page.
   */
  title: string
}

/**
 * Pages every plugin site has, and the community pages it has when the project
 * has their files. `path` is the path from the base without slashes at the
 * ends.
 */
export const PAGES = {
  gettingStarted: {
    /* For a plugin with mutators; see getGuideDescription. */
    description:
      'Install the plugin, turn on its mutators and run mutation testing.',
    path: 'guide/getting-started',
    title: 'Getting started',
  },
  community: {
    /* For a project with both community pages; see getCommunityDescription. */
    description: 'Contribute to the plugin and follow its releases.',
    title: 'Community',
    path: 'community',
  },
  contributing: {
    description:
      'Help improve the plugin: report issues, suggest mutators and contribute code.',
    path: 'community/contributing',
    title: 'Contributing',
  },
  changelog: {
    description:
      'Follow the releases of the plugin: new mutators, bug fixes and breaking changes.',
    path: 'community/changelog',
    title: 'Changelog',
  },
  mutators: {
    description:
      'Every mutator of the plugin with an example of the change it makes.',
    title: 'Mutators',
    path: 'mutators',
  },
} as const

/**
 * First paragraph of the Mutators page. Its Markdown version, the search index,
 * the Mutators section of Getting started and the home page repeat it, so they
 * say what the page says, while `description` of `PAGES` describes the page in
 * lists of pages and link previews.
 */
export const MUTATORS_LEAD =
  'Each mutator makes one kind of change to your code. Its page shows the changes and a test that catches them.'

/**
 * Lists the pages of the site in the order of the navigation: the home page,
 * the guide, the mutators and the community pages the project has. A plugin
 * with presets alone has no page that lists mutators.
 *
 * @param input - Mutator pages and the facts of the home page.
 * @returns Path, title, description and section of each page.
 */
export function getSitePages(input: SitePagesInput): SitePage[] {
  let section = PAGES.community.title
  let community: SitePage[] = []
  if (input.contributing) {
    community.push({ ...PAGES.contributing, section })
  }
  if (input.changelog) {
    community.push({ ...PAGES.changelog, section })
  }
  if (community.length > 0) {
    community.unshift({
      ...PAGES.community,
      description: getCommunityDescription(community.map(page => page.path)),
      section,
    })
  }
  let mutators: SitePage[] = input.mutators.map(({ mutator, entry }) => ({
    path: `${PAGES.mutators.path}/${mutator.name}`,
    description: entry.data.shortDescription,
    section: PAGES.mutators.title,
    title: entry.data.title,
  }))
  let hasMutators = mutators.length > 0
  if (hasMutators) {
    mutators.unshift({ ...PAGES.mutators, section: PAGES.mutators.title })
  }
  return [
    {
      description: input.description,
      title: input.title,
      section: null,
      path: '',
    },
    {
      ...PAGES.gettingStarted,
      description: getGuideDescription(hasMutators),
      section: 'Guide',
    },
    ...mutators,
    ...community,
  ]
}

/**
 * Describes the Community page by the pages it leads to, so a project without a
 * changelog or a contributing guide is not said to have one.
 *
 * @param paths - Paths of the pages of the site, or of the community pages.
 * @returns Description for the page, its lead and its search result.
 */
export function getCommunityDescription(paths: readonly string[]): string {
  if (!paths.includes(PAGES.changelog.path)) {
    return 'Contribute to the plugin.'
  }
  if (!paths.includes(PAGES.contributing.path)) {
    return 'Follow the releases of the plugin.'
  }
  return PAGES.community.description
}

/**
 * Describes Getting started by what the plugin has, so a plugin without
 * mutators, such as one with presets alone, is not said to have them.
 *
 * @param hasMutators - Whether the plugin has a mutator.
 * @returns Description for the page and for the lists of pages.
 */
export function getGuideDescription(hasMutators: boolean): string {
  return hasMutators ?
      PAGES.gettingStarted.description
    : 'Install the plugin, add it to the configuration and run mutation testing.'
}

/**
 * Finds the line that social images and search results show above the title of
 * a page, as mootant.org shows it: the section of the navigation, such as
 * `Guide`. The home page and the page of a section itself, such as Mutators,
 * have none.
 *
 * @param page - Page of the site.
 * @returns Title of the section, or null.
 */
export function getPageLabel(page: SitePage): string | null {
  return page.section === page.title ? null : page.section
}
