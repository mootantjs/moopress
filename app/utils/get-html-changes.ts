import type { Change } from './apply-changes'

import { escapeHtml } from './escape-html'
import { readTags } from './read-tags'

/**
 * Functions that find the new addresses of links and images.
 */
export interface AddressResolver {
  /**
   * Finds the new address of an image, or null for an image that keeps its
   * address.
   */
  resolveImage(source: string): string | null

  /**
   * Finds the new address of a link, or null for a link that should become its
   * text.
   */
  resolveLink(href: string): string | null
}

/**
 * Image of `srcset` with its size, such as `./logo.png 2x`. The address can
 * have commas inside but not at its ends.
 */
const CANDIDATE_PATTERN = /(?<source>[^\s,](?:\S*[^\s,])?)(?<size>\s[^,]*)?/gu

/**
 * Finds the addresses that raw HTML in Markdown needs in place of its own:
 * `href` of links, `src`, `srcset` and `poster` of images and videos. A link
 * without an address loses its `href`, so it shows as its text. A new value is
 * always on one line, since a line of a quote in Markdown starts with a mark.
 *
 * @param html - Raw HTML.
 * @param resolver - Functions that find the new addresses.
 * @returns Changes of the attributes whose address changes.
 */
export function getHtmlChanges(
  html: string,
  resolver: AddressResolver,
): Change[] {
  return readTags(html).flatMap(({ attributes }) =>
    attributes.flatMap(({ start, value, name, end }) => {
      let address = resolveValue(name, value.trim(), resolver)
      if (address === value.trim()) {
        return []
      }
      if (address === null) {
        let before = html.slice(0, start).trimEnd().length
        return [{ start: before, text: '', end }]
      }
      let line = address.replaceAll(/\s+/gu, ' ')
      return [{ text: `${name}="${escapeHtml(line)}"`, start, end }]
    }),
  )
}

/**
 * Finds the new addresses of the images of `srcset`.
 *
 * @param value - Value of the attribute.
 * @param resolver - Functions that find the new addresses.
 * @returns The value with new addresses. An image without one keeps its own.
 */
export function resolveSourceSet(
  value: string,
  resolver: Pick<AddressResolver, 'resolveImage'>,
): string {
  return value.replaceAll(
    CANDIDATE_PATTERN,
    (_, source: string, size = '') =>
      `${resolver.resolveImage(source) ?? source}${size}`,
  )
}

/**
 * Finds the new value of an attribute.
 *
 * @param name - Name of the attribute in lower case.
 * @param value - Value of the attribute.
 * @param resolver - Functions that find the new addresses.
 * @returns The new value, the value as it is, or null for an attribute that
 *   should go away.
 */
function resolveValue(
  name: string,
  value: string,
  resolver: AddressResolver,
): string | null {
  switch (name) {
    case 'srcset':
      return resolveSourceSet(value, resolver)
    case 'poster':
    case 'src':
      return resolver.resolveImage(value) ?? value
    case 'href':
      return resolver.resolveLink(value)
    default:
      return value
  }
}
