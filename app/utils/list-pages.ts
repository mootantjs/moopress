import { readdirSync, existsSync } from 'node:fs'

/**
 * Lists the files of the mutator pages. A plugin with presets alone may have no
 * docs directory, since Git does not keep an empty one.
 *
 * @param directory - Absolute path of the docs directory.
 * @returns Names of its Markdown files; none without the directory.
 */
export function listPages(directory: string): string[] {
  return existsSync(directory) ?
      readdirSync(directory).filter(name => name.endsWith('.md'))
    : []
}
