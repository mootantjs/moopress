import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import path from 'node:path'

/**
 * Where the module of the plugin is set.
 */
interface EntrySources {
  /**
   * Parsed `package.json`.
   */
  manifest: Record<string, unknown>

  /**
   * `plugin.entry` from the configuration, if it is set.
   */
  entry: undefined | string

  /**
   * Name of the configuration file, for errors.
   */
  source: string

  /**
   * Project directory.
   */
  root: string
}

/**
 * Conditions of `exports` that apply when Node.js imports the plugin. The site
 * shows how to import it, so it has to read the same module. Only bundlers
 * apply `module`.
 */
const CONDITIONS = new Set(['default', 'import', 'node'])

/**
 * Finds the module that exports the plugin.
 *
 * @param sources - Where the module is set.
 * @returns Absolute path of the module.
 * @throws {Error} When the module does not exist.
 */
export function resolveEntry({
  manifest,
  source,
  entry,
  root,
}: EntrySources): string {
  if (entry !== undefined) {
    let file = path.resolve(root, entry)
    if (!existsSync(file)) {
      throw new Error(
        `Cannot find the plugin entry ${entry} from plugin.entry of ${source}.`,
      )
    }
    return file
  }
  let exported = getExportsTarget(manifest['exports'])
  let target = exported ?? getMain(manifest)
  let file =
    exported === null ? resolveMain(root, target) : path.resolve(root, target)
  if (!existsSync(file)) {
    throw new Error(
      `Cannot find the plugin entry ${target} from package.json. Build the plugin first, or set plugin.entry in ${source} to its source, such as ./index.ts.`,
    )
  }
  return file
}

/**
 * Picks the target of an `exports` value for the conditions above.
 *
 * @param value - Value of `exports` or of one of its conditions.
 * @returns Relative path of the target, or null when nothing matches.
 */
function pickTarget(value: unknown): string | null {
  if (typeof value === 'string') {
    return value
  }
  if (Array.isArray(value)) {
    for (let item of value) {
      let target = pickTarget(item)
      if (target !== null) {
        return target
      }
    }
    return null
  }
  if (typeof value === 'object' && value !== null) {
    for (let [condition, target] of Object.entries(value)) {
      if (CONDITIONS.has(condition)) {
        let picked = pickTarget(target)
        if (picked !== null) {
          return picked
        }
      }
    }
  }
  return null
}

/**
 * Finds the main entry of a package in its `exports`.
 *
 * @param exports - Value of the field.
 * @returns Relative path of the entry, or null when the field has none.
 */
function getExportsTarget(exports: unknown): string | null {
  let hasSubpaths =
    typeof exports === 'object' &&
    exports !== null &&
    Object.keys(exports).some(key => key.startsWith('.'))
  return pickTarget(
    hasSubpaths ? (exports as Record<string, unknown>)['.'] : exports,
  )
}

/**
 * Finds the entry of a package without `exports` in `main`, as Node.js does, or
 * in `module` when the package has no `main`.
 *
 * @param manifest - Parsed `package.json`.
 * @returns Relative path of the entry, `index.js` by default.
 */
function getMain(manifest: Record<string, unknown>): string {
  for (let key of ['main', 'module']) {
    let value = manifest[key]
    if (typeof value === 'string' && value !== '') {
      return value
    }
  }
  return 'index.js'
}

/**
 * Finds the file of `main` or `module` as Node.js finds it. Unlike a target of
 * `exports`, such a path may leave out the extension or name a directory with
 * `index.js`.
 *
 * @param root - Project directory.
 * @param target - Relative path from the field.
 * @returns Absolute path of the file, which may be gone, since Node.js
 *   remembers what it has found; the path as it is when Node.js finds nothing.
 */
function resolveMain(root: string, target: string): string {
  let file = path.resolve(root, target)
  try {
    return createRequire(path.join(root, 'package.json')).resolve(file)
  } catch {
    return file
  }
}
