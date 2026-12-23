/**
 * Start of a heading that names a release: a version such as `2.0.0`, `[2.0.0]`
 * or `Version 2.0`, or the word `Unreleased`, after an icon or a bracket, if
 * any.
 */
const VERSION_PATTERN =
  /^[^\p{Letter}\p{Number}]*(?:unreleased\b|(?:version\s+)?v?\d+\.\d)/iu

/**
 * Tells whether a heading names a release. Tools that write changelogs put the
 * versions on different levels: semantic-release starts a new version with `#
 * [2.0.0]`, standard-version writes a patch as `### [1.0.2]`.
 *
 * @param title - Text of the heading.
 * @returns True for a version with any text after it, such as a date, and for
 *   `Unreleased`.
 */
export function isVersion(title: string): boolean {
  return VERSION_PATTERN.test(title)
}
