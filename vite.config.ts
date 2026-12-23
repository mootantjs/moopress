import type { StringLiteral } from 'oxc-parser'

import { parseSync, Visitor } from 'oxc-parser'
import { rm } from 'node:fs/promises'
import { defineConfig } from 'vite'
import dts from 'vite-plugin-dts'
import path from 'node:path'

/**
 * Declaration file of the only typed entry in `exports` of package.json.
 */
const TYPES_ENTRY = path.join(import.meta.dirname, 'dist', 'core', 'index.d.ts')

/**
 * Extension of a relative specifier in a written declaration file. TypeScript
 * takes the types of the script from the declaration file beside it.
 */
const SCRIPT_EXTENSION = /\.js$/u

/**
 * Find the relative module specifiers of a declaration file: of imports,
 * exports and `import()` types. Parsing finds them, so text in comments does
 * not count.
 *
 * @param filePath - Path of the declaration file.
 * @param content - Content of the declaration file.
 * @returns String literals of the relative specifiers.
 * @throws {Error} When the declaration file does not parse.
 */
function findRelativeSpecifiers(
  filePath: string,
  content: string,
): StringLiteral[] {
  let { program, errors } = parseSync(filePath, content, { lang: 'dts' })
  if (errors.length > 0) {
    throw new Error(`Cannot parse ${filePath}: ${errors[0]!.message}`)
  }
  let sources: StringLiteral[] = []

  /**
   * Collect the specifier of a module declaration or `import()` type.
   *
   * @param node - Node that may have a module specifier.
   * @param node.source - Module specifier of the node, or null.
   */
  function collect(node: { source: StringLiteral | null }): void {
    if (node.source?.value.startsWith('.')) {
      sources.push(node.source)
    }
  }

  let visitor = new Visitor({
    ExportNamedDeclaration: collect,
    ExportAllDeclaration: collect,
    ImportDeclaration: collect,
    TSImportType: collect,
  })
  visitor.visit(program)
  return sources
}

/**
 * Delete the declaration files that the typed entry of the package does not
 * reach through relative specifiers. A consumer never needs them, and some of
 * them import modules of `app` that have no declaration files.
 *
 * @param files - Content of each written declaration file, by its path.
 * @throws {Error} When the entry or a reached file leads to a file that the
 *   build did not write.
 */
async function pruneDeclarations(files: Map<string, string>): Promise<void> {
  let written = new Map(
    [...files].map(([file, content]) => [path.resolve(file), content]),
  )
  let queue = [TYPES_ENTRY]
  let reached = new Set<string>()
  while (queue.length > 0) {
    let file = queue.pop()!
    let content = written.get(file)
    if (content === undefined) {
      throw new Error(`Cannot find ${file} in the build.`)
    }
    if (!reached.has(file)) {
      reached.add(file)
      for (let source of findRelativeSpecifiers(file, content)) {
        let declaration = source.value.replace(SCRIPT_EXTENSION, '.d.ts')
        queue.push(path.resolve(path.dirname(file), declaration))
      }
    }
  }
  await Promise.all(
    [...written.keys()]
      .filter(file => !reached.has(file))
      .map(file => rm(file)),
  )
}

/**
 * Add `.js` to the relative module specifiers of an emitted declaration file,
 * so that consumers with `"moduleResolution": "NodeNext"` can resolve them;
 * TypeScript maps `.js` to the sibling `.d.ts` file.
 *
 * @param filePath - Output path of the declaration file.
 * @param content - Content of the declaration file.
 * @returns Declaration file with explicit extensions on relative specifiers.
 */
function beforeWriteFile(
  filePath: string,
  content: string,
): { content: string } {
  let output = content
  let lastFirst = findRelativeSpecifiers(filePath, content).toSorted(
    (a, b) => b.start - a.start,
  )
  for (let source of lastFirst) {
    if (!source.value.endsWith('.js')) {
      output = `${output.slice(0, source.end - 1)}.js${output.slice(source.end - 1)}`
    }
  }
  return { content: output }
}

/**
 * Bundled modules of `@mootant/design`, which the build moves next to the code
 * that uses them.
 */
const DESIGN_FILES = /^node_modules\/(?:.+\/)?@mootant\/design\//u

/**
 * Check if a module is external. `@mootant/design` ships TypeScript sources,
 * which Node.js does not run from `node_modules`, so its build helpers are
 * bundled.
 *
 * @param id - The module ID.
 * @returns True if the module is external, false otherwise.
 */
function external(id: string): boolean {
  return (
    !id.startsWith('.') &&
    !path.isAbsolute(id) &&
    id !== '@mootant/design' &&
    !id.startsWith('@mootant/design/')
  )
}

/**
 * Vite configuration.
 */
export default defineConfig({
  build: {
    rolldownOptions: {
      output: {
        entryFileNames: ({ name }) =>
          `${name.replace(DESIGN_FILES, 'core/design/')}.js`,
        chunkFileNames: '[name]-[hash].js',
        preserveModules: true,
        exports: 'auto',
      },
      experimental: {
        attachDebugInfo: 'none',
      },
      external,
    },
    lib: {
      entry: ['cli/index.ts', 'core/index.ts'],
      formats: ['es'],
    },
    minify: true,
  },
  plugins: [
    dts({
      afterBuild: pruneDeclarations,
      include: ['cli', 'core'],
      copyDtsFiles: true,
      strictOutput: true,
      beforeWriteFile,
    }),
  ],
})
