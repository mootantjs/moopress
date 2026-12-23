import { readFile, stat } from 'node:fs/promises'

import {
  CONTRIBUTING_NAMES,
  CHANGELOG_NAMES,
  findProjectFile,
} from '../project/find-project-file'

/**
 * Describes the files that a start of the development server reads only once:
 * the given files, and which changelog and contributing guide the project has.
 * The texts of these two do not count, since their pages follow them without a
 * restart.
 *
 * @param root - Project directory.
 * @param files - Absolute paths of the files whose texts count. A file may be
 *   missing.
 * @returns Text to compare with a later one: it differs after a change.
 */
export async function readSnapshot(
  root: string,
  files: readonly string[],
): Promise<string> {
  return JSON.stringify(
    await Promise.allSettled([
      ...files.map(file => describeFile(file)),
      findProjectFile(root, CHANGELOG_NAMES),
      findProjectFile(root, CONTRIBUTING_NAMES),
    ]),
  )
}

/**
 * Describes a file. Its time counts too, so a save without changes makes a
 * difference: an author saves the file again to retry a failed start.
 *
 * @param file - Absolute path of the file.
 * @returns Time of the last save and the text. The time comes first, so a save
 *   between the two reads makes the next description differ.
 */
async function describeFile(file: string): Promise<[number, string]> {
  let { mtimeMs } = await stat(file)
  return [mtimeMs, await readFile(file, 'utf8')]
}
