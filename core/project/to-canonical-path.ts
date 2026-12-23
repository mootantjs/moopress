import { realpathSync } from 'node:fs'
import path from 'node:path'

/**
 * Finds the path the file system uses for a file: the real path of its deepest
 * existing directory, with links followed and the letter case of the disk, and
 * then the rest of the path as given. On a disk that ignores case, `Docs` and
 * `docs` are then the same path.
 *
 * @param file - Path of a file or directory, which may not exist yet.
 * @returns Absolute canonical path.
 */
export function toCanonicalPath(file: string): string {
  let absolute = path.resolve(file)
  try {
    return realpathSync.native(absolute)
  } catch {
    let parent = path.dirname(absolute)
    if (parent === absolute) {
      return absolute
    }
    return path.join(toCanonicalPath(parent), path.basename(absolute))
  }
}

/**
 * Finds the path of a file for a comparison with other paths: the canonical
 * path in NFC and lower case. The disks of macOS and Windows take `Lib` and
 * `lib`, and both ways to write `é`, for one directory, while a directory that
 * does not exist yet has no name on the disk to compare. The result is not a
 * path to open: on a disk that tells letter cases apart, it is another file.
 *
 * @param file - Path of a file or directory, which may not exist yet.
 * @returns Absolute path to compare.
 */
export function toComparablePath(file: string): string {
  return toCanonicalPath(file).normalize('NFC').toLowerCase()
}
