/**
 * Text to put in place of a part of another text.
 */
export interface Change {
  /**
   * Offset of the first character to replace.
   */
  start: number

  /**
   * New text.
   */
  text: string

  /**
   * Offset after the last character to replace.
   */
  end: number
}

/**
 * Replaces parts of a text and keeps the rest of it as it is.
 *
 * @param text - Text to change.
 * @param changes - Changes in any order that do not overlap, with offsets in
 *   the text before all of them.
 * @returns The changed text.
 */
export function applyChanges(text: string, changes: readonly Change[]): string {
  let result = text
  let lastFirst = changes.toSorted(
    (first, second) => second.start - first.start,
  )
  for (let { text: replacement, start, end } of lastFirst) {
    result = `${result.slice(0, start)}${replacement}${result.slice(end)}`
  }
  return result
}
