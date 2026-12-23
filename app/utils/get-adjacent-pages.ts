import type { NavigationSection, NavigationLink } from './get-navigation'

/**
 * Pages before and after the current one in reading order.
 */
export interface AdjacentPages {
  /**
   * The page before the current one, or null on the first page.
   */
  previous: NavigationLink | null

  /**
   * The page after the current one, or null on the last page.
   */
  next: NavigationLink | null
}

/**
 * Finds the previous and next pages in the order of the sidebar, as mootant.org
 * does. The page of a group, such as Mutators, comes before the pages of the
 * group, unless it is one of them, as Getting started is for Guide.
 *
 * @param navigation - Sections of the navigation.
 * @param href - Address of the current page.
 * @returns Neighbors of the page; none for a page outside the navigation.
 */
export function getAdjacentPages(
  navigation: readonly NavigationSection[],
  href: string,
): AdjacentPages {
  let pages = navigation.flatMap(section =>
    section.links.some(link => link.href === section.href) ?
      section.links
    : [{ title: section.title, href: section.href }, ...section.links],
  )
  let index = pages.findIndex(page => page.href === href)
  if (index === -1) {
    return { previous: null, next: null }
  }
  return {
    previous: pages[index - 1] ?? null,
    next: pages[index + 1] ?? null,
  }
}
