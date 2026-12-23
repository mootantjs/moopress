import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { realpathSync } from 'node:fs'
import path from 'node:path'

import type { MoopressConfig } from './types'

import { createLoadError } from './create-load-error'
import { findConfigFile } from './find-config-file'
import { validateConfig } from './validate-config'

/**
 * Configuration of a project and the file it came from.
 */
export interface LoadedConfig {
  /**
   * Configuration, empty without a file.
   */
  config: MoopressConfig

  /**
   * Absolute path of the configuration file, or null without one.
   */
  file: string | null
}

/**
 * Number of loads so far. Each load imports the file under a new URL, so a
 * changed file is read again instead of coming from the module cache.
 */
let loads = 0

/**
 * Loads the configuration of a project. Node.js imports the file itself and
 * strips the types of a TypeScript file. The modules that the file imports come
 * from the module cache of the process, even when they have changed.
 *
 * @param root - Project directory.
 * @param file - Configuration file given on the command line.
 * @returns The configuration and its file.
 * @throws {Error} When the file cannot be imported or its export is invalid.
 */
export async function loadConfig(
  root: string,
  file?: string,
): Promise<LoadedConfig> {
  let configFile = findConfigFile(root, file)
  if (configFile === null) {
    return { file: null, config: {} }
  }
  let source = path.relative(root, configFile) || configFile
  /* Node.js keeps a CommonJS module by its path, whatever the URL is. */
  delete createRequire(import.meta.url).cache[realpathSync(configFile)]
  loads += 1
  let module: { default?: unknown }
  try {
    module = (await import(
      /* @vite-ignore */ `${pathToFileURL(configFile).href}?moopress=${loads}`
    )) as { default?: unknown }
  } catch (error) {
    throw createLoadError(error, configFile, source)
  }
  return { config: validateConfig(module.default, source), file: configFile }
}
