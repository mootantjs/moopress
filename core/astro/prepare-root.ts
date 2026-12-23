import { writeFile, readFile, mkdir } from 'node:fs/promises'
import path from 'node:path'

import { linkDependencies } from './link-dependencies'

/**
 * `package.json` of `.moopress`: no dependencies, and ES modules, as everything
 * Astro writes there.
 */
const MANIFEST = `{\n  "type": "module",\n  "private": true\n}\n`

/**
 * Prepares `.moopress`, the root of Astro, for a command: links the
 * dependencies of Moopress and gives it a `package.json` of its own. Astro
 * reads the closest `package.json` to its root to find packages of components
 * among the dependencies. Without this file it would read the one of the
 * plugin, whose dependencies are not those of the site, and stop on a byte
 * order mark at its start, which Node.js and npm skip.
 *
 * The file is written only when it differs, so a command never empties it while
 * another one reads it.
 *
 * @param cacheDirectory - Absolute path of `.moopress`.
 */
export async function prepareRoot(cacheDirectory: string): Promise<void> {
  await linkDependencies(cacheDirectory)
  let file = path.join(cacheDirectory, 'package.json')
  let current: string | null
  try {
    current = await readFile(file, 'utf8')
  } catch {
    current = null
  }
  if (current !== MANIFEST) {
    await mkdir(cacheDirectory, { recursive: true })
    await writeFile(file, MANIFEST)
  }
}
