/**
 * What the redirects of a site depend on.
 */
interface RedirectsFileInput {
  /**
   * Hosts that serve the same files as the site, such as the address of the
   * site on Netlify, `plugin-react.netlify.app`.
   */
  redirectedHosts: readonly string[]

  /**
   * Address of the deployed site, ending with a slash, or null.
   */
  site: string | null

  /**
   * Path the site is served under, starting and ending with a slash.
   */
  base: string
}

/**
 * Writes `_redirects` for Netlify with the rules of mootant.org: requests to
 * another host of the same files go to the address of the site, so search
 * engines find one copy, and the guide goes to its first page. The rules match
 * the paths of the Netlify site, which serves the built site at its root. The
 * guide goes to an address under the base, which the browser follows on the
 * host that shows the site.
 *
 * @param input - Hosts, address and base of the site.
 * @returns Text of `_redirects`.
 */
export function getRedirectsFile(input: RedirectsFileInput): string {
  let { site, base } = input
  let lines =
    site === null ?
      []
    : input.redirectedHosts.map(host => `https://${host}/* ${site}:splat 301!`)
  lines.push(`/guide ${base}guide/getting-started 301`)
  return `${lines.join('\n')}\n`
}
