import path from 'node:path'

import type { Server } from '../core/commands/server'

import { readOwnPackage } from '../core/astro/read-own-package'
import { parseArguments, HELP_TEXT } from './parse-arguments'
import { formatError } from '../core/commands/format-error'
import { develop } from '../core/commands/develop'
import { preview } from '../core/commands/preview'
import { build } from '../core/commands/build'

export { ensureExit } from './ensure-exit'

/**
 * Runs the command line interface. Errors are printed to stderr, with the place
 * in a file that Astro gives them, and set the exit code to 1.
 *
 * @param argv - Arguments after the executable and script.
 */
export async function run(
  argv: readonly string[] = process.argv.slice(2),
): Promise<void> {
  try {
    let parsed = parseArguments(argv)
    switch (parsed.command) {
      case 'preview': {
        await waitForStop(await preview(parsed.options))
        break
      }
      case 'version': {
        console.info(readOwnPackage().version)
        break
      }
      case 'build': {
        let result = await build(parsed.options)
        console.info(
          `moopress: built the site in ${path.relative(process.cwd(), result.outDir) || '.'}`,
        )
        break
      }
      case 'help': {
        console.info(HELP_TEXT)
        break
      }
      case 'dev': {
        await waitForStop(await develop(parsed.options))
        break
      }
    }
  } catch (error) {
    console.error(`moopress: ${formatError(error)}`)
    process.exitCode = 1
  }
}

/**
 * Keeps a server running until the process is asked to stop.
 *
 * @param server - Running server.
 * @returns Resolves once the server has stopped.
 */
function waitForStop(server: Server): Promise<void> {
  return new Promise(resolve => {
    /**
     * Stops the server once.
     */
    function stop(): void {
      process.off('SIGINT', stop)
      process.off('SIGTERM', stop)
      void server.stop().catch(resolve).then(resolve)
    }
    process.once('SIGINT', stop)
    process.once('SIGTERM', stop)
  })
}
