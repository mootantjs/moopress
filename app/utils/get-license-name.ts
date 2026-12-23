/**
 * Words that join the licenses of an expression of several, as in `MIT OR
 * Apache-2.0`.
 */
const SEVERAL_PATTERN = /\s(?:and|or)\s/iu

/**
 * Word that a name of a license may have already, as in `MIT License`.
 */
const LICENSE_PATTERN = /\b(?:licence|license)\b/iu

/**
 * Names the license of the plugin for the line `Released under …` of the
 * footer: `the MIT License` for one license, also with an exception, `the MIT
 * OR Apache-2.0 licenses` for an expression of several, and `the license` for a
 * license that only its file describes. A name that is not an SPDX identifier,
 * such as `MIT License`, does not get the word twice. The parentheses around a
 * whole expression, as in `(MIT OR Apache-2.0)`, are left out unless it has
 * more of them inside.
 *
 * @param expression - SPDX expression from `package.json`, such as `MIT` or
 *   `(MIT OR Apache-2.0)`, or null for `SEE LICENSE IN <file>`.
 * @returns Name of the license, starting with `the`.
 */
export function getLicenseName(expression: string | null): string {
  let text = (expression ?? '')
    .trim()
    .replace(/^\((?<inner>[^()]*)\)$/u, '$<inner>')
    .trim()
  if (text === '') {
    return 'the license'
  }
  if (SEVERAL_PATTERN.test(text)) {
    return `the ${text} licenses`
  }
  return LICENSE_PATTERN.test(text) ? `the ${text}` : `the ${text} License`
}
