import { readFile, rmdir, rm } from 'node:fs/promises'
import path from 'node:path'

import { EDGE_FUNCTION, GENERATOR } from './write-netlify-files'

/**
 * Removes the edge function that an earlier build for Netlify wrote into the
 * project, and the directories that it leaves empty. A file without the name of
 * Moopress in its generator belongs to somebody else and stays.
 *
 * @param root - Absolute path of the project.
 */
export async function removeEdgeFunction(root: string): Promise<void> {
  let file = path.join(root, EDGE_FUNCTION)
  let code: string
  try {
    code = await readFile(file, 'utf8')
  } catch {
    return
  }
  if (code.includes(`"generator": "${GENERATOR}`)) {
    await rm(file)
    await removeEmptyParents(root, EDGE_FUNCTION)
  }
}

/**
 * Removes the directories that hold a file, from the deepest up to the first
 * one that holds something else.
 *
 * @param root - Absolute path of the directory that stays.
 * @param file - Path of the file from it.
 */
async function removeEmptyParents(root: string, file: string): Promise<void> {
  let directory = path.dirname(file)
  if (directory === '.') {
    return
  }
  try {
    await rmdir(path.join(root, directory))
  } catch {
    /* Files of others stay, and so do their directories. */
    return
  }
  await removeEmptyParents(root, directory)
}
