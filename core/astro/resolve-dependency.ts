import { findPackageJSON } from 'node:module'
import { realpathSync } from 'node:fs'
import path from 'node:path'

/**
 * Finds the directory of a dependency of Moopress, following links to the real
 * location, as Vite does.
 *
 * @param name - Package name.
 * @returns Absolute real path of the package directory.
 * @throws {Error} When the package is not installed.
 */
export function resolveDependency(name: string): string {
  let file: undefined | string
  try {
    file = findPackageJSON(name, import.meta.url)
  } catch {
    /* Node.js throws when the package is not installed. */
  }
  if (file === undefined) {
    throw new Error(`Cannot find ${name}. Reinstall moopress.`)
  }
  return realpathSync(path.dirname(file))
}
