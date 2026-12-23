import { readFile, rmdir, mkdir, open, rm } from 'node:fs/promises'
import { writeFileSync } from 'node:fs'
import path from 'node:path'

import { listFiles } from '../project/list-files'

/**
 * Replaces files of a directory with the files of another one. Only the given
 * files are removed, with the directories that they leave empty, and no file is
 * written over, so a file that someone adds in the meantime stays. The
 * directory itself stays too, so a server or a link that points to it keeps
 * working.
 *
 * @param source - Directory with the new files.
 * @param target - Directory to fill; created when it is missing.
 * @param files - Files of the target to remove, relative to it, with `/`
 *   between the parts.
 * @throws {Error} When a file cannot be removed or written, such as `EEXIST`
 *   for a new file whose place is taken.
 */
export async function replaceDirectory(
  source: string,
  target: string,
  files: string[],
): Promise<void> {
  await mkdir(target, { recursive: true })
  /* One after another, here and below, so nothing changes after a failure. */
  await Array.fromAsync(files, file =>
    rm(path.join(target, file), { force: true }),
  )
  let directories = [...new Set(files.flatMap(file => listParents(file)))]
  /* The deepest first: a directory is empty once those in it are gone. */
  await Array.fromAsync(
    directories.toSorted((first, second) => second.length - first.length),
    directory => removeEmptyDirectory(path.join(target, directory)),
  )
  /* `cp` does not serve here: it writes over files, or skips them in silence,
     or refuses a directory that exists. */
  await Array.fromAsync(await listFiles(source), file =>
    addFile(path.join(source, file), path.join(target, file)),
  )
}

/**
 * Copies a file to a place that is free. When the copy fails, it leaves an
 * empty file, which the next build may remove. A part of a file would look like
 * a file of someone else, so the content is written at once: `writeFile` of a
 * promise writes 512 KB at a time, and a build may be stopped in between.
 *
 * @param source - Path of the file.
 * @param destination - Path of the copy.
 * @throws {Error} When the place is taken or the content cannot be written.
 */
async function addFile(source: string, destination: string): Promise<void> {
  let content = await readFile(source)
  await mkdir(path.dirname(destination), { recursive: true })
  let file = await open(destination, 'wx')
  try {
    writeFileSync(file.fd, content)
  } catch (error) {
    await file.truncate()
    throw error
  } finally {
    await file.close()
  }
}

/**
 * Removes a directory unless it holds something.
 *
 * @param directory - Path of the directory.
 */
async function removeEmptyDirectory(directory: string): Promise<void> {
  try {
    await rmdir(directory)
  } catch {
    /* Files of others stay, and so does their directory. */
  }
}

/**
 * Lists the directories that hold a file, up to the start of its path.
 *
 * @param file - Relative path, such as `a/b/page.html`.
 * @returns Paths of the directories, such as `a/b` and `a`.
 */
function listParents(file: string): string[] {
  let parent = path.posix.dirname(file)
  return parent === '.' ? [] : [parent, ...listParents(parent)]
}
