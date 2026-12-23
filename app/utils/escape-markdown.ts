/**
 * Writes plain text, such as a description from frontmatter, as inline Markdown
 * that reads as the pages show the text. A bracket, `<` or a backslash gets a
 * backslash, so the text can be the label of a link and starts no link, tag or
 * escape of its own. Line breaks and runs of spaces become one space, since a
 * heading, a quote, an item of a list and a row of a table are one line. Code
 * between backticks stays as it is: there a backslash is a character of the
 * code.
 *
 * @param text - Text without Markdown but code between backticks.
 * @returns Markdown of the text on one line.
 */
export function escapeMarkdown(text: string): string {
  return text
    .trim()
    .replaceAll(/\s+/gu, ' ')
    .replaceAll(/`[^`]+`|[<[\\\]]/gu, match =>
      match.startsWith('`') ? match : `\\${match}`,
    )
}
