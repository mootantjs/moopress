import { readdir } from 'node:fs/promises'
import path from 'node:path'

/**
 * Lists the files of a directory and of the directories in it, as the records
 * of the output directories keep them. A link counts as a file, and the files
 * it points to do not: replacing the directory removes only the link.
 *
 * @param directory - Absolute path of the directory.
 * @returns Paths of the files relative to the directory, with `/` between the
 *   parts on every system, sorted.
 * @throws {Error} When the directory cannot be read, such as `ENOENT` when it
 *   is missing and `ENOTDIR` when it is a file.
 */
export async function listFiles(directory: string): Promise<string[]> {
  let entries = await readdir(directory, { withFileTypes: true })
  let lists = await Promise.all(
    entries.map(async entry => {
      if (!entry.isDirectory()) {
        return [entry.name]
      }
      let files = await listFiles(path.join(directory, entry.name))
      return files.map(file => `${entry.name}/${file}`)
    }),
  )
  return lists.flat().toSorted()
}
