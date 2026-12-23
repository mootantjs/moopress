/**
 * Start of a web address in full: the scheme, two slashes and the host. URL
 * parsers also accept `https:/example.com` and `https:example.com`, but a
 * browser takes them for relative links on a page with the same scheme.
 */
const FULL_PATTERN = /^https?:\/\/[^\s/\\]/iu

/**
 * Checks that a value is a web address in full with one of the given schemes,
 * so a page can link to it as it is.
 *
 * @param value - Address to check.
 * @param protocols - Allowed schemes with a colon: `https:`, `http:` or both.
 * @returns Whether the value is such an address.
 */
export function isUrl(value: string, protocols: readonly string[]): boolean {
  let url = FULL_PATTERN.test(value) ? URL.parse(value) : null
  return url !== null && protocols.includes(url.protocol)
}
