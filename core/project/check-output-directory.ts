import { readdirSync } from 'node:fs'
import path from 'node:path'

import { toComparablePath } from './to-canonical-path'

/**
 * Directories of package managers and of Git, which hold nothing but their own
 * files. An output directory must not be, hold or lie in one.
 */
const FOREIGN_DIRECTORIES = new Set(['node_modules', '.git'])

/**
 * Directories of a project as the check of the output directory takes them.
 */
export interface OutputDirectoryProject {
  /**
   * Directory with the mutator pages.
   */
  documentationDirectory: string

  /**
   * Directory with the caches, `.moopress`.
   */
  cacheDirectory: string

  /**
   * Directory with `package.json` of the plugin.
   */
  root: string
}

/**
 * Directory that an output directory must stay apart from.
 */
interface ProtectedDirectory {
  /**
   * Relation that is fine, such as `is inside` for the plugin directory.
   */
  accepted?: Relation

  /**
   * Path of the directory.
   */
  directory: string

  /**
   * Name of the directory in the error.
   */
  name: string
}

/**
 * Where an output directory is, seen from another directory.
 */
type Relation = 'is inside' | 'holds' | 'is'

/**
 * Makes sure a site in the output directory does not mix with other files:
 * those of the project, the caches in `.moopress`, `node_modules` and `.git`.
 * Paths are compared by their real place and in any letter case, so neither a
 * link nor `Docs` hides a directory.
 *
 * @param outputDirectory - Absolute path of the output directory.
 * @param project - Directories of the project.
 * @throws {Error} When the directory is, holds or lies in a directory of the
 *   project or of a tool.
 */
export function checkOutputDirectory(
  outputDirectory: string,
  project: OutputDirectoryProject,
): void {
  let conflict = findConflict(outputDirectory, project)
  if (conflict === null) {
    return
  }
  /* No directory in the plugin is apart from docs that hold `.moopress`. */
  let advice =
    (
      isInside(
        toComparablePath(project.cacheDirectory),
        toComparablePath(project.documentationDirectory),
      )
    ) ?
      'Move the mutator pages to a directory of their own, such as docs.'
    : `Choose a separate directory${suggestDirectory(outputDirectory, project)}.`
  throw new Error(
    `The output directory ${outputDirectory} would hold or replace files of the project: it ${conflict}. ${advice}`,
  )
}

/**
 * Names the default directory as an example for an error that refuses another
 * one.
 *
 * @param refused - Absolute path of the refused output directory.
 * @param project - Directories of the project.
 * @returns End of a sentence with `.moopress/dist`, or an empty string when
 *   that is the refused directory or would be refused too.
 */
export function suggestDirectory(
  refused: string,
  project: OutputDirectoryProject,
): string {
  let directory = path.join(project.cacheDirectory, 'dist')
  let isUsable =
    toComparablePath(directory) !== toComparablePath(refused) &&
    findConflict(directory, project) === null
  return isUsable ? ', such as .moopress/dist' : ''
}

/**
 * Finds `node_modules` or `.git` in a directory. They belong to a project, so
 * no build may empty the directory.
 *
 * @param directory - Path of the directory, which may not exist yet.
 * @returns Name of the first one found, as the disk has it.
 */
export function findForeignDirectory(directory: string): undefined | string {
  let entries: string[]
  try {
    entries = readdirSync(directory)
  } catch {
    /* A directory that does not exist yet holds nothing. */
    return undefined
  }
  return entries.find(entry => FOREIGN_DIRECTORIES.has(entry.toLowerCase()))
}

/**
 * Checks whether a path is a directory or a file inside it.
 *
 * @param child - Path to check.
 * @param parent - Directory.
 * @returns Whether `child` is `parent` or lies inside it.
 */
export function isInside(child: string, parent: string): boolean {
  let relative = path.relative(parent, child)
  return (
    relative !== '..' &&
    !relative.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relative)
  )
}

/**
 * Finds the directory that an output directory gets in the way of.
 *
 * @param outputDirectory - Absolute path of the output directory.
 * @param project - Directories of the project.
 * @returns What the output directory is, such as `is inside node_modules`, or
 *   null when it is apart from every other directory.
 */
function findConflict(
  outputDirectory: string,
  { documentationDirectory, cacheDirectory, root }: OutputDirectoryProject,
): string | null {
  let output = toComparablePath(outputDirectory)
  /* `.moopress` may be a link to a directory in `node_modules`, so only the way
     from there counts for a directory in it. */
  let base =
    isInside(output, toComparablePath(cacheDirectory)) ? cacheDirectory : root
  let directories: ProtectedDirectory[] = [
    { name: 'the plugin directory', accepted: 'is inside', directory: root },
    {
      name: 'the cache directory .moopress',
      directory: cacheDirectory,
      accepted: 'is inside',
    },
    {
      name: 'the directory where Astro builds the site',
      directory: path.join(cacheDirectory, 'dist'),
      accepted: 'is',
    },
    {
      name: 'the directory with the mutator pages',
      directory: documentationDirectory,
    },
    ...[
      path.join(cacheDirectory, '.astro'),
      path.join(cacheDirectory, 'cache'),
      path.join(base, 'node_modules'),
      path.join(base, '.git'),
    ].map(directory => ({ name: path.relative(root, directory), directory })),
  ]
  for (let { directory, accepted, name } of directories) {
    let relation = getRelation(output, toComparablePath(directory))
    if (relation !== null && relation !== accepted) {
      return `${relation} ${name}`
    }
  }
  let parts = path.relative(toComparablePath(base), output).split(path.sep)
  let index = parts.findIndex(part => FOREIGN_DIRECTORIES.has(part))
  if (index !== -1) {
    return `${index === parts.length - 1 ? 'is' : 'is inside'} ${parts[index]!}`
  }
  let foreign = findForeignDirectory(outputDirectory)
  return foreign === undefined ? null : `holds ${foreign}`
}

/**
 * Compares the places of two directories.
 *
 * @param output - Path of the output directory to compare.
 * @param directory - Path of the other directory to compare.
 * @returns Where the output directory is, or null when they are apart.
 */
function getRelation(output: string, directory: string): Relation | null {
  if (output === directory) {
    return 'is'
  }
  if (isInside(output, directory)) {
    return 'is inside'
  }
  return isInside(directory, output) ? 'holds' : null
}
