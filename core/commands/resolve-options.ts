import path from 'node:path'

import type { LoadProjectOptions } from '../project/load-project-options'

/**
 * Current directory of the process before a build changed it for its time, or
 * null while no build has changed it.
 */
let previousDirectory: string | null = null

/**
 * Resolves the paths of the options against the current directory when a
 * command starts. A later change of the current directory then does not move
 * the project: for a build that waits for another one, or for a restart of the
 * development server.
 *
 * @param options - Where the project is and what to override.
 * @returns The options with absolute paths.
 */
export function resolveOptions<Options extends LoadProjectOptions>(
  options: Options,
): Options {
  let directory = getWorkingDirectory()
  let resolved = {
    ...options,
    root: path.resolve(directory, options.root ?? '.'),
  }
  if (options.config !== undefined) {
    resolved.config = path.resolve(directory, options.config)
  }
  if (options.outDir !== undefined) {
    resolved.outDir = path.resolve(directory, options.outDir)
  }
  return resolved
}

/**
 * Runs a task from another current directory and comes back after it, also when
 * the task fails. Builds run one after another, so only one task at a time
 * changes the directory.
 *
 * @param directory - Directory to run the task from.
 * @param task - Work that reads the current directory.
 * @returns What the task returns.
 */
export async function runFrom<Result>(
  directory: string,
  task: () => Promise<Result>,
): Promise<Result> {
  let current = process.cwd()
  process.chdir(directory)
  previousDirectory = current
  try {
    return await task()
  } finally {
    process.chdir(current)
    previousDirectory = null
  }
}

/**
 * Finds the current directory as the user set it. A build may change the
 * current directory of the process for its time, and paths of the commands that
 * start then are still relative to the directory from before the build.
 *
 * @returns Absolute path of the directory.
 */
function getWorkingDirectory(): string {
  return previousDirectory ?? process.cwd()
}
