import type { SitePage } from './get-site-pages'

import { escapeMarkdown } from './escape-markdown'
import { getPageUrls } from './get-page-urls'
import { toSiteUrl } from './to-site-url'

/**
 * Section of the navigation with the list of its pages.
 */
export interface PageSection {
  /**
   * Title of the section, such as `Guide`.
   */
  title: string

  /**
   * Markdown list with a link to the Markdown version of each page and its
   * description.
   */
  list: string
}

/**
 * Lists the pages of each section of the navigation for agents, as `llms.txt`
 * and the Markdown of the home page of mootant.org list them. The home page is
 * in no section and is left out. Links are absolute when the address of the
 * site is known.
 *
 * @param pages - Pages of the site in the order of the navigation.
 * @param location - Where the site is.
 * @param location.base - Path the site is served under.
 * @param location.site - Address of the deployed site, or null.
 * @returns Sections in the order of the navigation.
 */
export function getPageSections(
  pages: readonly SitePage[],
  { base, site }: { site: string | null; base: string },
): PageSection[] {
  let sections = new Map<string, SitePage[]>()
  for (let page of pages) {
    if (page.section !== null) {
      sections.set(page.section, [...(sections.get(page.section) ?? []), page])
    }
  }
  return [...sections].map(([title, items]) => ({
    list: items
      .map(
        page =>
          `- [${escapeMarkdown(page.title)}](${toSiteUrl(getPageUrls(base, page.path).markdown, site)}): ${escapeMarkdown(page.description)}`,
      )
      .join('\n'),
    title,
  }))
}
