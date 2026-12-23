/**
 * Header of the pages that the edge function can answer with Markdown, so that
 * caches keep the HTML and the Markdown apart.
 */
const VARY = 'Vary: Accept'

/**
 * Header of the Markdown versions, which search engines must not list next to
 * the pages.
 */
const NOINDEX = 'X-Robots-Tag: noindex'

/**
 * Header of the icons and the manifest, which change seldom: caches keep them
 * for a day.
 */
const ONE_DAY = 'cache-control: max-age=86400'

/**
 * Host of mootant.org or of a site on its subdomain.
 */
const MOOTANT_HOST = /(?:^|\.)mootant\.org$/u

/**
 * What the headers of a site depend on.
 */
interface HeadersFileInput {
  /**
   * Names of the icons at the root of the site, such as `favicon-dark.svg`.
   */
  icons: readonly string[]

  /**
   * Origin of the Fathom script, such as `https://cdn.usefathom.com`, or null
   * without analytics.
   */
  fathom: string | null

  /**
   * Host of the site, such as `react.mootant.org`, or null when the address of
   * the site is not known.
   */
  host: string | null

  /**
   * Path the site is served under, starting and ending with a slash, which the
   * links of the home page start with.
   */
  base: string
}

/**
 * Writes `_headers` for Netlify with the rules of mootant.org: security headers
 * and the Content Security Policy for every file, links for agents on the home
 * page, `Vary: Accept` on the pages that the edge function can answer with
 * Markdown, `noindex` on the Markdown versions and caching of the scripts, the
 * icons and the manifest. Like mootant.org, the rules of `Vary` name each
 * folder of pages, so scripts and images get no `Vary: Accept`. A `*` in a path
 * of `_headers` also matches `/`, so one rule covers the Markdown of every
 * folder. The rules match the paths of the Netlify site, which serves the built
 * site at its root, also when a proxy of another host shows it under the base.
 * The links that browsers and agents follow start with the base.
 *
 * Unlike mootant.org, the site may show images and videos of any address with
 * HTTPS, since the changelog and the contributing guide of a plugin often show
 * badges, and the files that the site does not copy come from GitHub.
 *
 * @param input - Base, host, Fathom and icons of the site.
 * @returns Text of `_headers`.
 */
export function getHeadersFile(input: HeadersFileInput): string {
  let { fathom, host, base } = input
  let analytics = fathom === null ? '' : ` ${fathom}`
  let rules = [
    rule(
      '/*',
      `Content-Security-Policy: default-src 'self'; script-src 'self'${analytics} 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; connect-src 'self'${analytics}; img-src 'self' data: https:; media-src 'self' https:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none';`,
      `Strict-Transport-Security: ${getTransportSecurity(host)}`,
      'X-Content-Type-Options: nosniff',
      'Referrer-Policy: strict-origin-when-cross-origin',
      'Cross-Origin-Opener-Policy: same-origin',
    ),
    rule(
      '/',
      `Link: <${base}llms.txt>; rel="describedby"; type="text/plain"`,
      `Link: <${base}index.md>; rel="alternate"; type="text/markdown"`,
      `Link: <${base}guide/getting-started>; rel="service-doc"; type="text/html"`,
      VARY,
    ),
    rule('/404', VARY),
    rule('/community', VARY),
    rule('/community/*', VARY),
    rule('/guide/*', VARY),
    rule('/mutators', VARY),
    rule('/mutators/*', VARY),
    rule('/*.md', NOINDEX),
    rule('/_astro/*', 'cache-control: max-age=31536000, immutable'),
    ...input.icons.map(icon => rule(`/${icon}`, ONE_DAY)),
    rule(
      '/manifest.webmanifest',
      'Content-Type: application/manifest+json',
      ONE_DAY,
    ),
  ]
  return `${rules.join('\n\n')}\n`
}

/**
 * Tells browsers for how long they may open a site only over HTTPS: two years.
 * On mootant.org the rule includes every subdomain and the lists of the
 * browsers. The domain of another site may have subdomains without HTTPS that
 * the author of the plugin knows nothing about, and nobody can take the rule
 * back quickly, so there it is only about the site itself.
 *
 * @param host - Host of the site, or null.
 * @returns Value of `Strict-Transport-Security`.
 */
function getTransportSecurity(host: string | null): string {
  let age = 'max-age=63072000'
  return host !== null && MOOTANT_HOST.test(host) ?
      `${age}; includeSubDomains; preload;`
    : age
}

/**
 * Writes one rule of `_headers`.
 *
 * @param path - Path that the rule matches, such as `/mutators/*`.
 * @param headers - Headers of the rule, such as `Vary: Accept`.
 * @returns The path and the indented headers below it.
 */
function rule(path: string, ...headers: string[]): string {
  return [path, ...headers.map(header => `  ${header}`)].join('\n')
}
