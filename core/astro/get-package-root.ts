import { existsSync } from 'node:fs'
import path from 'node:path'

/**
 * Directory of the Moopress package, cached after the first lookup.
 */
let packageRoot: undefined | string

/**
 * Finds the directory of the Moopress package: the nearest one with a
 * `package.json` above this module. It works from the sources and from `dist`.
 *
 * @returns Absolute path of the package directory.
 */
export function getPackageRoot(): string {
  if (packageRoot === undefined) {
    let directory = import.meta.dirname
    while (!existsSync(path.join(directory, 'package.json'))) {
      directory = path.dirname(directory)
    }
    packageRoot = directory
  }
  return packageRoot
}

/**
 * Finds the Astro app of the package, shipped as source.
 *
 * @returns Absolute path of the `app` directory.
 */
export function getAppDirectory(): string {
  return path.join(getPackageRoot(), 'app')
}
