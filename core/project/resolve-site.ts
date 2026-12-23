/**
 * Where the address of the site and the path it is served under are set.
 */
interface SiteSources {
  /**
   * `base` from the configuration, if it is set.
   */
  base: undefined | string

  /**
   * `site` from the configuration, if it is set.
   */
  site: undefined | string

  /**
   * `homepage` of `package.json`, or null.
   */
  homepage: string | null

  /**
   * Name of the configuration file, for errors.
   */
  source: string
}

/**
 * Hosts whose addresses are a repository or registry page rather than a site of
 * the plugin, so a `homepage` there is not taken as the site.
 */
const FOREIGN_HOSTS = new Set([
  'www.github.com',
  'www.npmjs.com',
  'www.npmjs.org',
  'bitbucket.org',
  'codeberg.org',
  'github.com',
  'gitlab.com',
  'npmjs.com',
  'npmjs.org',
])

/**
 * Finds the address of the deployed site and the path it is served under.
 *
 * @param sources - Where the address and the path are set.
 * @returns The address with a slash at the end, or null when it is unknown, and
 *   the path, which starts and ends with a slash: `base`, else the path of the
 *   address, else `/`.
 * @throws {Error} When a configured value is wrong, or when the site would be
 *   under a path of `homepage` that no site can have.
 */
export function resolveSite({ homepage, source, base, site }: SiteSources): {
  site: null | URL
  base: string
} {
  let address =
    site === undefined ? readHomepage(homepage) : readSite(site, source)
  if (base !== undefined) {
    return { base: readBase(base, source), site: address }
  }
  let path = address?.pathname ?? '/'
  /* `site` has passed this check, so the path is the one of `homepage`, which
     counts only when nothing else sets it. */
  if (!isServedPath(path)) {
    throw new Error(
      `package.json: homepage must have a path without spaces or non-ASCII letters, such as https://example.com/react/, not ${homepage}. If it is not the address of the site, set site in ${source}.`,
    )
  }
  return { site: address, base: path }
}

/**
 * Reads `site` of the configuration.
 *
 * @param value - Value of the option.
 * @param source - Name of the configuration file, for errors.
 * @returns The address with a slash at the end.
 * @throws {Error} When the value is not an address that a site can have.
 */
function readSite(value: string, source: string): URL {
  let url = URL.parse(value)
  if (url === null) {
    throw new Error(`${source}: site must be an absolute URL, not ${value}.`)
  }
  if (!isSiteAddress(url)) {
    throw new Error(
      `${source}: site must be an HTTP(S) URL without credentials, query or fragment, not ${value}.`,
    )
  }
  if (!isServedPath(url.pathname)) {
    throw new Error(
      `${source}: site must have a path without spaces, non-ASCII letters or double slashes, such as https://example.com/react/, not ${value}.`,
    )
  }
  tidyAddress(url)
  return url
}

/**
 * Reads `base` of the configuration.
 *
 * @param value - Value of the option.
 * @param source - Name of the configuration file, for errors.
 * @returns The path, starting and ending with a slash.
 * @throws {Error} When the value is not a path that a site can have.
 */
function readBase(value: string, source: string): string {
  if (!isServedPath(value)) {
    throw new Error(
      `${source}: base must be a path such as /react/, without spaces, non-ASCII letters or double slashes, not ${value}.`,
    )
  }
  return value.endsWith('/') ? value : `${value}/`
}

/**
 * Takes the address of the site from `homepage` of `package.json` when it looks
 * like a site of the plugin. The field belongs to npm, not to Moopress, so a
 * slip such as two slashes in its path is no error.
 *
 * @param homepage - Value of `homepage`, or null.
 * @returns The address with a slash at the end, or null when there is none to
 *   take.
 */
function readHomepage(homepage: string | null): null | URL {
  let url = URL.parse(homepage ?? '')
  if (url === null || FOREIGN_HOSTS.has(url.hostname) || !isSiteAddress(url)) {
    return null
  }
  tidyAddress(url)
  return url
}

/**
 * Checks that an address can be the address of a site: HTTP(S) and nothing but
 * a host and a path.
 *
 * @param url - Address to check.
 * @returns Whether a site can have the address.
 */
function isSiteAddress(url: URL): boolean {
  return (
    ['https:', 'http:'].includes(url.protocol) &&
    [url.username, url.password, url.search, url.hash].every(part => !part)
  )
}

/**
 * Checks that a site works under a path. Astro does not build a site under a
 * path that an address has to encode, such as one with spaces or non-ASCII
 * letters, or its servers find no page there. With two slashes in a row, the
 * build fails or the links lead to another host.
 *
 * @param path - Path to check.
 * @returns Whether an address keeps the path as it is, with single slashes.
 */
function isServedPath(path: string): boolean {
  let url = URL.parse(path, 'https://example.com')
  return url?.pathname === path && !/%|\/\//u.test(path)
}

/**
 * Ends the path of an address with a slash, joins slashes in a row and removes
 * a `?` or `#` with nothing after it.
 *
 * @param url - Address to change, without a query and a fragment.
 */
function tidyAddress(url: URL): void {
  url.pathname = `${url.pathname}/`.replaceAll(/\/{2,}/gu, '/')
  url.search = ''
  url.hash = ''
}
