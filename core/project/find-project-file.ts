import { readdir, stat } from 'node:fs/promises'
import path from 'node:path'

/**
 * Names of the changelog, in lowercase.
 */
export const CHANGELOG_NAMES = ['changelog.md'] as const

/**
 * Names of the contributing guide, in lowercase.
 */
export const CONTRIBUTING_NAMES = ['contributing.md'] as const

/**
 * Names of the license file, in lowercase, in the order npm looks for them.
 */
export const LICENSE_NAMES = [
  'license',
  'license.md',
  'license.txt',
  'licence',
  'licence.md',
  'licence.txt',
] as const

/**
 * Finds a file of a project by its name in any letter case, such as
 * `changelog.md` or `CHANGELOG.md`. A link to a file counts as a file, so a
 * monorepo can link a shared file into the package.
 *
 * @param directory - Directory to look in, such as the project root.
 * @param names - Lowercase names; an earlier name wins over a later one.
 * @returns Absolute path of the file, or null without one.
 */
export async function findProjectFile(
  directory: string,
  names: readonly string[],
): Promise<string | null> {
  let entries = Map.groupBy((await readdir(directory)).toSorted(), entry =>
    entry.toLowerCase(),
  )
  let candidates = names.flatMap(name => entries.get(name) ?? [])
  let files = await Promise.all(
    candidates.map(name => isFile(path.join(directory, name))),
  )
  let found = candidates.find((_, index) => files[index])
  return found === undefined ? null : path.join(directory, found)
}

/**
 * Checks whether a path is a file or a link to a file.
 *
 * @param file - Path to check.
 * @returns Whether the path leads to a file.
 */
async function isFile(file: string): Promise<boolean> {
  try {
    return (await stat(file)).isFile()
  } catch {
    /* A link to nothing is not a file. */
    return false
  }
}
