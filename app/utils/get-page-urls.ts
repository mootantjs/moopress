/**
 * Addresses of the files of one page.
 */
export interface PageUrls {
  /**
   * The Markdown twin of the page for agents, such as
   * `/mutators/await-removal.md`; `/index.md` for the home page.
   */
  markdown: string

  /**
   * The social image of the page, such as
   * `/mutators/await-removal/open-graph.png`; `/open-graph.png` for the home
   * page.
   */
  image: string

  /**
   * The page itself, such as `/mutators/await-removal`; the base for the home
   * page.
   */
  page: string
}

/**
 * Builds the addresses of a page, its Markdown twin and its social image.
 *
 * @param base - Path the site is served under, starting and ending with a
 *   slash.
 * @param page - Path of the page from the root of the site without slashes at
 *   the ends, such as `mutators/await-removal`; empty for the home page.
 * @returns Addresses relative to the host.
 */
export function getPageUrls(base: string, page: string): PageUrls {
  return {
    image: `${base}${page === '' ? '' : `${page}/`}open-graph.png`,
    markdown: `${base}${page === '' ? 'index' : page}.md`,
    page: `${base}${page}`,
  }
}
