import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import path from 'node:path'

/**
 * Directory of the repository.
 */
let root = path.resolve(import.meta.dirname, '../..')

/**
 * Lets Node.js follow the imports between the sources, which have no extension.
 * Other files, such as the configuration of a plugin, get no such help.
 */
const HOOKS = `
import { registerHooks } from 'node:module'

registerHooks({
  resolve(specifier, context, nextResolve) {
    let isSource =
      specifier.startsWith('.') &&
      context.parentURL.startsWith('${pathToFileURL(path.join(root, 'core')).href}/')
    return nextResolve(isSource ? specifier + '.ts' : specifier, context)
  },
})
`

/**
 * Runs a script in a new process of Node.js, which loads every file itself, as
 * the installed package does. In a test, Vite loads the files instead, and it
 * accepts more than Node.js, such as `enum` in TypeScript.
 *
 * @param script - ES module that imports the sources by their paths in the
 *   repository, such as `./core/index.ts`.
 * @param argument - Value that the script reads from `process.argv[1]`.
 * @returns What the script printed to stdout.
 */
export function runInNode(script: string, argument: string): string {
  return execFileSync(
    process.execPath,
    [
      `--import=data:text/javascript,${encodeURIComponent(HOOKS)}`,
      '--input-type=module',
      `--eval=${script}`,
      argument,
    ],
    { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', cwd: root },
  ).trimEnd()
}
