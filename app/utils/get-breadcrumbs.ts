import type { NavigationSection } from './get-navigation'

/**
 * Step of the trail from the home page to the current page.
 */
export interface Breadcrumb {
  /**
   * Address of the page, missing for the current page.
   */
  href?: string

  /**
   * Title of the page or the group.
   */
  title: string
}

/**
 * Finds the trail to a page in the navigation, as mootant.org shows it: the
 * group, then the page. A group links to its page from the pages of the group,
 * and is the whole trail on that page.
 *
 * @param navigation - Sections of the navigation.
 * @param href - Address of the current page.
 * @returns Steps after the home page; none for a page outside the navigation.
 */
export function getBreadcrumbs(
  navigation: readonly NavigationSection[],
  href: string,
): Breadcrumb[] {
  let section = navigation.find(
    candidate =>
      candidate.href === href ||
      candidate.links.some(link => link.href === href),
  )
  if (!section) {
    return []
  }
  let page = section.links.find(link => link.href === href)
  if (!page) {
    return [{ title: section.title }]
  }
  return [{ title: section.title, href: section.href }, { title: page.title }]
}
