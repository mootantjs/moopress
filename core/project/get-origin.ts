/**
 * Finds the origin of an address for the Content Security Policy.
 *
 * @param address - Absolute address, such as of the Fathom script.
 * @returns Scheme, host and port, such as `https://cdn.usefathom.com`.
 */
export function getOrigin(address: string): string {
  let url = new URL(address)
  return url.origin
}
