import path from 'node:path'

/**
 * Tells the author of the plugin about a part of a Markdown file that the site
 * cannot show as the author meant it. The page stays readable, so the command
 * goes on.
 *
 * @param file - Absolute path of the file, or undefined for Markdown without a
 *   file.
 * @param problem - What is wrong and how to fix it, as a sentence.
 */
export function warnAbout(file: undefined | string, problem: string): void {
  let place = file === undefined ? '' : `${path.relative('.', file)}: `
  console.warn(`moopress: ${place}${problem}`)
}
