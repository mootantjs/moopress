import { readFileSync } from 'node:fs'
import path from 'node:path'

import { getPackageRoot } from './get-package-root'

/**
 * Fields of `package.json` of Moopress that the commands read.
 */
interface OwnPackage {
  /**
   * Version ranges of the dependencies of Moopress by name.
   */
  dependencies: Record<string, string>

  /**
   * Version of Moopress, such as `1.0.0`.
   */
  version: string
}

/**
 * Reads `package.json` of Moopress itself, not of the plugin.
 *
 * @returns Its dependencies and version.
 */
export function readOwnPackage(): OwnPackage {
  return JSON.parse(
    readFileSync(path.join(getPackageRoot(), 'package.json'), 'utf8'),
  ) as OwnPackage
}
