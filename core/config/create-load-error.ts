import { pathToFileURL, fileURLToPath } from 'node:url'
import { readFileSync, existsSync } from 'node:fs'
import { findPackageJSON } from 'node:module'
import { parseSync } from 'vite'
import path from 'node:path'

import { getErrorMessage } from './get-error-message'

/**
 * Extensions whose files Node.js reads as CommonJS or as ES modules by `type`
 * of `package.json`, with the extension that always means an ES module.
 */
const MODULE_EXTENSIONS = new Map([
  ['.js', '.mjs'],
  ['.ts', '.mts'],
])

/**
 * Import of a file of the plugin that Node.js reads as a script.
 */
const SCRIPT_IMPORT = /^\.{1,2}\/.*\.[cm]?[jt]s$/u

/**
 * Describes for the user why Node.js cannot load a configuration file. The
 * message of Node.js about a syntax error does not tell the place, so the
 * parser of Vite finds it, in the file or in a module that it imports. When
 * they are right but the package makes the file a CommonJS module, the error
 * advises to rename it. TypeScript that Node.js cannot strip, such as an enum,
 * is right for the parser, so the error names the module that has it.
 *
 * @param error - What the import of the file threw.
 * @param file - Absolute path of the file.
 * @param source - Name of the file, for the error.
 * @returns Error with the place of the mistake or the name of a file.
 */
export function createLoadError(
  error: unknown,
  file: string,
  source: string,
): Error {
  let name = source
  if (error instanceof SyntaxError) {
    let errorFile = getErrorFile(error)
    let mistake = findMistake(errorFile) ?? findMistake(file)
    if (mistake !== undefined) {
      return mistake
    }
    let { module } = parseSync(file, readFileSync(file, 'utf8'))
    let extension = path.extname(file)
    let moduleExtension = MODULE_EXTENSIONS.get(extension)
    /* Node.js gives a code to the errors about TypeScript syntax. */
    if (
      moduleExtension !== undefined &&
      module.hasModuleSyntax &&
      !('code' in error) &&
      isInCommonJsPackage(file)
    ) {
      return new Error(
        `Cannot load ${source}: Node.js reads it as CommonJS, since package.json has "type": "commonjs". Rename it to ${path.basename(file, extension)}${moduleExtension} to use import and export.`,
      )
    }
    if (existsSync(errorFile)) {
      let place = path.relative(path.dirname(file), errorFile)
      name = path.join(path.dirname(source), place)
    }
  }
  return new Error(`Cannot load ${name}: ${getErrorMessage(error)}`, {
    cause: error,
  })
}

/**
 * Finds a mistake in the syntax of a module or of the modules that it imports
 * or exports again.
 *
 * @param file - Absolute path of the module.
 * @param checked - Modules that the search has seen.
 * @returns Error with the place of the first mistake, if there is one.
 */
function findMistake(
  file: string,
  checked = new Set<string>(),
): SyntaxError | undefined {
  if (checked.has(file) || !existsSync(file)) {
    return undefined
  }
  checked.add(file)
  let text = readFileSync(file, 'utf8')
  let { errors, module } = parseSync(file, text)
  let mistake = errors.find(
    ({ codeframe, labels }) => codeframe !== null && labels.length > 0,
  )
  if (mistake) {
    return Object.assign(new SyntaxError(mistake.message), {
      loc: { ...findPosition(text, mistake.labels[0]!.start), file },
      frame: trimFrame(mistake.codeframe!),
      hint: mistake.helpMessage,
    })
  }
  let requests = [
    ...module.staticImports,
    ...module.staticExports.flatMap(({ entries }) => entries),
  ].map(({ moduleRequest }) => moduleRequest?.value ?? '')
  for (let request of requests) {
    if (SCRIPT_IMPORT.test(request)) {
      let imported = path.resolve(path.dirname(file), request)
      let found = findMistake(imported, checked)
      if (found !== undefined) {
        return found
      }
    }
  }
  return undefined
}

/**
 * Checks whether Node.js reads a file as CommonJS because of the closest
 * `package.json`. Without `type`, Node.js decides by the syntax of the file.
 *
 * @param file - Absolute path of the file.
 * @returns Whether that `package.json` has `"type": "commonjs"`.
 */
function isInCommonJsPackage(file: string): boolean {
  try {
    let text = readFileSync(findPackageJSON(pathToFileURL(file))!, 'utf8')
    let manifest = JSON.parse(text.replace(/^\u{FEFF}/u, '')) as {
      type?: unknown
    }
    return manifest.type === 'commonjs'
  } catch {
    /* Without any `package.json`, Node.js gives the path of the file itself. */
    return false
  }
}

/**
 * Leaves only the lines of the file and the marks in them of a frame of the
 * parser. Its title repeats the message, and its place counts the columns in
 * bytes.
 *
 * @param codeframe - Frame of the parser.
 * @returns Numbered lines around the mistake.
 */
function trimFrame(codeframe: string): string {
  let lines = codeframe.split('\n')
  let start = lines.findIndex(line => line.includes(',-['))
  let end = lines.findIndex(line => line.trim() === '`----')
  return lines.slice(start + 1, end).join('\n')
}

/**
 * Finds the line and the column of an offset in a text.
 *
 * @param text - Text of the file.
 * @param offset - Number of characters before the place.
 * @returns Line and column, both counted from 1, as editors do.
 */
function findPosition(
  text: string,
  offset: number,
): { column: number; line: number } {
  let lines = text.slice(0, offset).split('\n')
  return { column: lines.at(-1)!.length + 1, line: lines.length }
}

/**
 * Finds the file of a syntax error. The stack starts with it when the file is a
 * CommonJS module or TypeScript, but not for an ES module in JavaScript.
 *
 * @param error - What the import of the configuration threw.
 * @returns Absolute path of the file, or an empty text when it is unknown.
 */
function getErrorFile(error: SyntaxError): string {
  let file = /^(?<file>.+):\d+\n/u.exec(error.stack!)?.groups!['file'] ?? ''
  return file.startsWith('file:') ? fileURLToPath(file) : file
}
