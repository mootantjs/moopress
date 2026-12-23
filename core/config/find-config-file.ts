import { existsSync } from 'node:fs'
import path from 'node:path'

/**
 * File names of the configuration, in the order they are looked for.
 */
export const CONFIG_FILE_NAMES = [
  'moopress.config.ts',
  'moopress.config.mts',
  'moopress.config.js',
  'moopress.config.mjs',
] as const

/**
 * Finds the configuration file of a project.
 *
 * @param root - Project directory.
 * @param file - Path given on the command line, relative to the current
 *   directory; it must exist.
 * @returns Absolute path of the file, or null when the project has none.
 * @throws {Error} When the given file does not exist.
 */
export function findConfigFile(root: string, file?: string): string | null {
  if (file !== undefined) {
    let configFile = path.resolve(file)
    if (!existsSync(configFile)) {
      throw new Error(`Cannot find the configuration file ${file}.`)
    }
    return configFile
  }
  for (let name of CONFIG_FILE_NAMES) {
    let configFile = path.join(root, name)
    if (existsSync(configFile)) {
      return configFile
    }
  }
  return null
}
