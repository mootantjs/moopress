import { PAGES } from './get-site-pages'
import { joinUrl } from './join-url'

/**
 * Group of pages in the sidebar.
 */
export interface NavigationSection {
  /**
   * Pages of the group.
   */
  links: NavigationLink[]

  /**
   * Title of the group.
   */
  title: string

  /**
   * Address of the page of the group: its overview, or the first of its pages.
   */
  href: string
}

/**
 * Link to a page of the site.
 */
export interface NavigationLink {
  /**
   * Title of the page.
   */
  title: string

  /**
   * Address of the page.
   */
  href: string
}

/**
 * What the navigation depends on.
 */
interface NavigationInput {
  /**
   * Mutators by name with the titles of their pages.
   */
  mutators: readonly { title: string; name: string }[]

  /**
   * Whether the site has a contributing guide.
   */
  contributing: boolean

  /**
   * Whether the site has a changelog.
   */
  changelog: boolean

  /**
   * Path the site is served under.
   */
  base: string
}

/**
 * Lists the pages of the site in the order of the sidebar, as mootant.org does:
 * the guide, the mutators by name, then the community pages the project has. A
 * plugin with presets alone has no page of mutators, so it has no such
 * section.
 *
 * @param input - Pages of the site.
 * @returns Sections of the navigation.
 */
export function getNavigation(input: NavigationInput): NavigationSection[] {
  let sections: NavigationSection[] = [
    {
      links: [
        {
          href: joinUrl(input.base, PAGES.gettingStarted.path),
          title: PAGES.gettingStarted.title,
        },
      ],
      href: joinUrl(input.base, PAGES.gettingStarted.path),
      title: 'Guide',
    },
  ]
  if (input.mutators.length > 0) {
    sections.push({
      links: input.mutators
        .toSorted((a, b) => a.name.localeCompare(b.name))
        .map(mutator => ({
          href: joinUrl(input.base, `${PAGES.mutators.path}/${mutator.name}`),
          title: mutator.title,
        })),
      href: joinUrl(input.base, PAGES.mutators.path),
      title: PAGES.mutators.title,
    })
  }
  let community: NavigationLink[] = []
  if (input.contributing) {
    community.push({
      href: joinUrl(input.base, PAGES.contributing.path),
      title: PAGES.contributing.title,
    })
  }
  if (input.changelog) {
    community.push({
      href: joinUrl(input.base, PAGES.changelog.path),
      title: PAGES.changelog.title,
    })
  }
  if (community.length > 0) {
    sections.push({
      href: joinUrl(input.base, PAGES.community.path),
      title: PAGES.community.title,
      links: community,
    })
  }
  return sections
}
