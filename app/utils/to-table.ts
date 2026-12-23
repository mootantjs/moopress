/**
 * Writes a table of Markdown.
 *
 * @param header - Cells of the header row.
 * @param rows - Cells of each row.
 * @returns Markdown of the rows with the header first.
 */
export function toTable(header: string[], rows: string[][]): string {
  return [header, header.map(() => '---'), ...rows]
    .map(cells => `| ${cells.map(cell => toCell(cell)).join(' | ')} |`)
    .join('\n')
}

/**
 * Escapes the pipes of a cell, also in code, as tables of GitHub Flavored
 * Markdown require. A pipe after an even number of backslashes gets one more. A
 * pipe after an odd number is escaped already, and another backslash would end
 * the cell.
 *
 * @param markdown - Inline Markdown of the cell.
 * @returns Markdown that stays in one cell, without spaces around it.
 */
function toCell(markdown: string): string {
  return markdown
    .trim()
    .replaceAll(/(?<!\\)(?<pairs>(?:\\\\)*)\|/gu, '$<pairs>\\|')
}
