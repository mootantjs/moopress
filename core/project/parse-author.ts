/**
 * Name in the npm form `Name <email> (url)`: the text before `<` or `(`.
 */
const NAME_PATTERN = /^[^(<]*/u

/**
 * Address in the npm form `Name <email> (url)`: the text in parentheses.
 */
const URL_PATTERN = /\((?<url>[^()]*)\)/u

/**
 * Email address in a text, with the brackets around it, if any. A handle, such
 * as `@author`, has nothing before its `@`, so it is not an email address.
 */
const EMAIL_PATTERN = /\s*(?:(?<!\S)|[(<[])[^\s(/<@[]+@[^\s@]+/gu

/**
 * Reads an author in the npm form `Name <email> (url)`, where the email and the
 * address may be left out, as npm reads it. An email address outside `<` and
 * `>` is no part of the name either.
 *
 * @param value - Author, such as `Example Author <author@example.com>
 *   (https://example.com)`.
 * @returns The name and the address, each null when it is missing.
 */
export function parseAuthor(value: string): {
  name: string | null
  url: string | null
} {
  let url = URL_PATTERN.exec(value)?.groups?.['url']?.trim() ?? ''
  return {
    name: getAuthorName(NAME_PATTERN.exec(value)![0]),
    url: url === '' ? null : url,
  }
}

/**
 * Takes the email addresses out of the name of an author, since the site never
 * shows them.
 *
 * @param text - Name, such as `Example Author author@example.com`.
 * @returns The name, such as `Example Author`, or null when nothing is left.
 */
export function getAuthorName(text: string): string | null {
  let name = text.replaceAll(EMAIL_PATTERN, '').trim()
  return name === '' ? null : name
}
