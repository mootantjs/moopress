import { lstat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'

import type { OutputDirectoryProject } from './check-output-directory'

import { suggestDirectory } from './check-output-directory'
import { toCanonicalPath } from './to-canonical-path'
import { readOutputRecord } from './record-output'
import { listFiles } from './list-files'
import { hashFile } from './hash-file'

/**
 * Files that the file managers of macOS and Windows leave in a directory that
 * someone opened, which do not make it a directory of someone's files.
 */
const SYSTEM_FILES = new Set(['.DS_Store', 'Thumbs.db'])

/**
 * Most files that the error about files of others names.
 */
const NAMED_FILES = 3

/**
 * Makes sure a build may replace what the output directory holds: nothing, or
 * the files that the last build of Moopress wrote there, unchanged. Only
 * `.moopress/dist` itself, not what a link there leads to, needs no check:
 * Astro builds every site in it.
 *
 * @param outputDirectory - Absolute path of the output directory.
 * @param project - Directories of the project.
 * @returns Files that the build may remove, relative to the directory, with `/`
 *   between the parts.
 * @throws {Error} When the directory is a file or holds files that Moopress did
 *   not write.
 */
export async function checkOutputContents(
  outputDirectory: string,
  project: OutputDirectoryProject,
): Promise<string[]> {
  let example = suggestDirectory(outputDirectory, project)
  let files: string[]
  try {
    files = await listFiles(outputDirectory)
  } catch (error) {
    let { code } = error as NodeJS.ErrnoException
    if (code === 'ENOENT' && !existsSync(outputDirectory)) {
      return []
    }
    if (code === 'ENOTDIR') {
      throw new Error(
        `The output directory ${outputDirectory} is a file. Choose a directory${example}.`,
        { cause: error },
      )
    }
    throw error
  }
  let own = files.filter(file => !SYSTEM_FILES.has(path.posix.basename(file)))
  let buildDirectory = path.join(
    toCanonicalPath(project.cacheDirectory),
    'dist',
  )
  if (own.length === 0 || toCanonicalPath(outputDirectory) === buildDirectory) {
    return files
  }
  let record = await readOutputRecord(project, outputDirectory)
  if (record === null) {
    throw new Error(
      `The output directory ${outputDirectory} is not empty, and Moopress replaces only a directory it built. Remove the directory or choose another one${example}.`,
    )
  }
  let foreign = await findForeignFiles(outputDirectory, own, record)
  if (foreign.length > 0) {
    throw new Error(
      `The output directory ${outputDirectory} holds files that Moopress did not write or that have changed since, such as ${listNames(foreign)}. Moopress replaces only what it wrote. Move these files or choose another directory${example}.`,
    )
  }
  return files
}

/**
 * Finds the files that Moopress did not write or that have changed since. Only
 * a file with a recorded name is read, so a large file of someone else takes no
 * time. An empty file with such a name is what a stopped copy leaves, and it
 * has nothing to lose.
 *
 * @param directory - Absolute path of the output directory.
 * @param files - Files of the directory.
 * @param record - Files that Moopress wrote, as `hashFile` describes them.
 * @returns Files of others, in the given order.
 */
async function findForeignFiles(
  directory: string,
  files: string[],
  record: string[],
): Promise<string[]> {
  let lines = new Set(record)
  let names = new Set(record.map(line => line.slice(line.indexOf(' ') + 2)))
  /* One file at a time: a large site has more files than a process may open. */
  let checks = await Array.fromAsync(files, async file => {
    if (!names.has(file.normalize('NFC'))) {
      return true
    }
    let stats = await lstat(path.join(directory, file))
    return (
      !stats.isFile() ||
      (stats.size > 0 && !lines.has(await hashFile(directory, file)))
    )
  })
  return files.filter((_file, index) => checks[index])
}

/**
 * Names a few files for an error, so a long list does not fill the terminal.
 *
 * @param files - Paths of the files.
 * @returns Such as `index.js, types.d.ts and 2 more`.
 */
function listNames(files: string[]): string {
  let named = files.slice(0, NAMED_FILES)
  let rest = files.length - named.length
  if (rest > 0) {
    return `${named.join(', ')} and ${rest} more`
  }
  if (named.length === 1) {
    return named[0]!
  }
  return `${named.slice(0, -1).join(', ')} and ${named.at(-1)!}`
}
