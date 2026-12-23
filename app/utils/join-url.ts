/**
 * Builds a link inside the site.
 *
 * @param base - Path the site is served under, ending with a slash.
 * @param path - Path of the page from the root of the site without a slash at
 *   the start, such as `mutators/await-removal`; empty for the home page.
 * @returns The link, such as `/react/mutators/await-removal`.
 */
export function joinUrl(base: string, path: string): string {
  return `${base}${path}`
}
