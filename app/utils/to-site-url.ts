/**
 * Makes a link of the files for agents absolute when the address of the site is
 * known, so the link works wherever an agent reads the text.
 *
 * @param path - Address from the root of the host, such as
 *   `/react/mutators/effect-dependencies.md`.
 * @param site - Address of the deployed site, or null when it is unknown.
 * @returns The absolute address, or the path when the site is unknown.
 */
export function toSiteUrl(path: string, site: string | null): string {
  if (site === null) {
    return path
  }
  let url = new URL(path, site)
  return url.href
}
