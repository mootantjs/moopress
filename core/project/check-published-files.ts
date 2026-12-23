import path from 'node:path'

import { toComparablePath } from './to-canonical-path'
import { isInside } from './check-output-directory'

/**
 * Fields of `package.json` that name files of the package.
 */
const FIELDS = [
  'main',
  'module',
  'types',
  'typings',
  'browser',
  'bin',
  'exports',
  'files',
] as const

/**
 * Characters of a glob pattern, which start the part of a path that the check
 * leaves out.
 */
const GLOB_PATTERN = /[!*?[\]{}]/u

/**
 * Path of a file that the package publishes, with the field that names it.
 */
interface PublishedPath {
  /**
   * Field of `package.json`, such as `main`.
   */
  field: (typeof FIELDS)[number]

  /**
   * Path relative to the root, as the field has it.
   */
  path: string
}

/**
 * Makes sure the output directory neither holds nor lies in the files that the
 * package publishes, as `main`, `exports`, `files` and the other fields of
 * `package.json` name them. The package would publish the site with them, and
 * its own build may empty the directory. For a glob, such as `dist/*.js`, the
 * check takes the directory before the first pattern.
 *
 * @param outputDirectory - Absolute path of the output directory.
 * @param root - Directory with `package.json` of the plugin.
 * @param manifest - Parsed `package.json`.
 * @throws {Error} When the directory holds or lies in a published file.
 */
export function checkPublishedFiles(
  outputDirectory: string,
  root: string,
  manifest: Record<string, unknown>,
): void {
  let published = findPublishedPath(outputDirectory, root, manifest)
  if (published === undefined) {
    return
  }
  let usual = path.join(root, '.moopress', 'dist')
  let example =
    findPublishedPath(usual, root, manifest) === undefined ?
      ', such as .moopress/dist'
    : ''
  throw new Error(
    `The output directory ${outputDirectory} would hold or replace ${published.path}, which ${published.field} of package.json names. Choose a separate directory${example}.`,
  )
}

/**
 * Finds a published file that a directory holds or lies in.
 *
 * @param directory - Absolute path of the directory.
 * @param root - Directory with `package.json` of the plugin.
 * @param manifest - Parsed `package.json`.
 * @returns Path of the first such file with its field, if any.
 */
function findPublishedPath(
  directory: string,
  root: string,
  manifest: Record<string, unknown>,
): PublishedPath | undefined {
  let output = toComparablePath(directory)
  let plugin = toComparablePath(root)
  return listPublishedPaths(manifest).find(published => {
    let file = toComparablePath(path.resolve(root, published.path))
    return (
      file !== plugin &&
      isInside(file, plugin) &&
      (isInside(file, output) || isInside(output, file))
    )
  })
}

/**
 * Collects the strings of a field: the field itself, the items of a list and
 * the values of an object, at any depth.
 *
 * @param value - Value of the field.
 * @param withKeys - Whether the keys of objects are paths too, as in `browser`,
 *   where they name the files that the values replace.
 * @returns Strings of the field.
 */
function collectStrings(value: unknown, withKeys: boolean): string[] {
  if (typeof value === 'string') {
    return [value]
  }
  if (typeof value === 'object' && value !== null) {
    return Object.entries(value).flatMap(([key, item]) => [
      ...(withKeys ? [key] : []),
      ...collectStrings(item, withKeys),
    ])
  }
  return []
}

/**
 * Lists the paths that the fields of `package.json` name, up to the first part
 * with a glob pattern.
 *
 * @param manifest - Parsed `package.json`.
 * @returns Paths with their fields.
 */
function listPublishedPaths(
  manifest: Record<string, unknown>,
): PublishedPath[] {
  return FIELDS.flatMap(field =>
    collectStrings(manifest[field], field === 'browser').map(value => ({
      path: cutPattern(value),
      field,
    })),
  )
}

/**
 * Cuts a path before its first part with a glob pattern. In `files`, a slash at
 * the start means the root of the package, not of the disk.
 *
 * @param value - Path or glob, such as `./dist/*.js` or `/dist`.
 * @returns Path without the pattern, such as `dist`, or `.` for the root, also
 *   when the first part is a pattern, as in `!dist`, which publishes nothing.
 */
function cutPattern(value: string): string {
  let parts = value.split(/[/\\]/u)
  let index = parts.findIndex(part => GLOB_PATTERN.test(part))
  return path.join(...(index === -1 ? parts : parts.slice(0, index)))
}
