import type { Plugin } from 'vite'

import { createRequire, registerHooks } from 'node:module'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { normalizePath, parseSync } from 'vite'
import path from 'node:path'

/**
 * Part of a text.
 */
interface Span {
  /**
   * Position of the first character.
   */
  start: number

  /**
   * Position after the last character.
   */
  end: number
}

/**
 * Words without which a module neither is CommonJS nor asks for its own place.
 */
const NODE_WORDS =
  /\b(?:__dirname|__filename|exports|import\.meta|module|require)\b/u

/**
 * Text after an `import.meta` that Vite itself replaces, with its member.
 */
const VITE_MEMBER = /^\s*\??\.\s*(?:env|glob|hot)\b/u

/**
 * Path of a script on the disk. The modules that plugins of Vite make up have a
 * null character in their id, and a part of a file has a query.
 */
const SCRIPT = /^[^\0?]+\.[cm]?[jt]s$/u

/**
 * Path of a file in an installed package.
 */
const NODE_MODULES = /[/\\]node_modules[/\\]/u

/**
 * `require` of Node.js, which keeps the modules in the cache of the process.
 */
let load = createRequire(import.meta.url)

/**
 * Files of the plugins that Node.js read for the pages in this process, also
 * those with errors, which it does not keep in its cache.
 */
let loadedFiles = new Set<string>()

/**
 * Number of builds in this process. The names of the server code contain it:
 * Node.js does not run a file with a known name again, although the files of
 * the plugin that the code loads may have changed.
 */
let builds = 0

/**
 * Lets the modules of the plugin run on the site as they run in Mootant: as
 * modules of Node.js. Vite treats each of them as an ES module and puts its
 * code into a file of the build. So a CommonJS module finds no `require` and
 * `module` in development, and in a build a module that reads a file next to
 * itself looks for it in the wrong directory. Installed packages need no help:
 * Node.js loads them itself.
 *
 * @returns Vite plugin that hands CommonJS modules over to Node.js and tells ES
 *   modules their real place.
 */
export function vitePluginLocalModules(): Plugin {
  return {
    transform: {
      handler(code, id) {
        /* A script for the browser never runs in Node.js, and it must not carry
           the paths of this computer to the site. */
        if (this.environment.config.consumer === 'client') {
          return undefined
        }
        let file = path.normalize(id)
        /* Read as CommonJS, which alone may return at the top level. */
        let { module, errors } = parseSync(file, code, {
          sourceType: 'commonjs',
        })
        if (module.hasModuleSyntax) {
          return placeImportMeta(code, module.importMetas, file)
        }
        /* Vite tells the place of a syntax error, which Node.js does not. */
        if (errors.length > 0) {
          return undefined
        }
        let isBuild = this.environment.mode === 'build'
        let exports: object | null = null
        try {
          exports = run(file)
        } catch (error) {
          /* On the server, the page that runs the module shows the error. Until
             then the files have to be watched, or it misses their repair. */
          if (isBuild) {
            throw error
          }
        }
        /* All of them: a module that fails does not tell which ones it uses. */
        for (let name of loadedFiles) {
          this.addWatchFile(normalizePath(name))
        }
        return isBuild ?
            createCommonJsBridge(file)
          : createModuleBridge(file, Object.keys(exports ?? {}))
      },
      filter: {
        id: { exclude: NODE_MODULES, include: SCRIPT },
        code: NODE_WORDS,
      },
    },

    /**
     * Makes Node.js read the modules anew, since one process may build a site
     * or start a server more than once.
     */
    buildStart() {
      builds += 1
      for (let file of loadedFiles) {
        for (let name of listFiles(file)) {
          delete load.cache[name]
        }
      }
    },

    /**
     * Gives the server code of each build names of its own.
     *
     * @returns Text that changes the names, or nothing for the code of the
     *   browser, whose names depend only on the code.
     */
    augmentChunkHash() {
      return this.environment.config.consumer === 'client' ?
          undefined
        : String(builds)
    },

    /**
     * Makes Node.js read a changed file anew.
     *
     * @param id - Path of the file.
     */
    watchChange(id) {
      forget(path.normalize(id))
    },
    name: 'moopress:local-modules',
    enforce: 'pre',
  }
}

/**
 * Gives an ES module an `import.meta` with the place of its source, as Node.js
 * does. The rest of the code stays as it is, so every line keeps its number.
 *
 * @param code - Code of the module.
 * @param spans - Places of `import.meta` in the code.
 * @param file - Absolute path of the module.
 * @returns The new code.
 */
function placeImportMeta(code: string, spans: Span[], file: string): string {
  let url = JSON.stringify(pathToFileURL(file).href)
  let place = [
    `dirname: ${JSON.stringify(path.dirname(file))}`,
    `filename: ${JSON.stringify(file)}`,
    `resolve: name => import.meta.resolve(name.startsWith('.') ? new URL(name, ${url}).href : name)`,
    `url: ${url}`,
  ].join(', ')
  let result = ''
  let position = 0
  for (let { start, end } of spans) {
    if (!VITE_MEMBER.test(code.slice(end))) {
      result += `${code.slice(position, start)}Object.assign({}, import.meta, { ${place} })`
      position = end
    }
  }
  return result + code.slice(position)
}

/**
 * Runs a CommonJS module in Node.js and adds the files that take part to
 * `loadedFiles`. After an error, Node.js forgets the module with the error and
 * those that require it, so the files are noted while it reads them.
 *
 * @param file - Absolute path of the module.
 * @returns What the module exports.
 */
function run(file: string): object | null {
  let hooks = registerHooks({
    load(url, context, nextLoad) {
      if (url.startsWith('file:') && !NODE_MODULES.test(url)) {
        loadedFiles.add(fileURLToPath(url))
      }
      return nextLoad(url, context)
    },
  })
  try {
    return load(file) as object | null
  } finally {
    hooks.deregister()
    /* Node.js does not read again what it has in the cache. */
    for (let name of listFiles(file)) {
      loadedFiles.add(name)
    }
  }
}

/**
 * Writes an ES module that takes its exports from a CommonJS module, for the
 * development server, which runs only ES modules. The default export is the
 * whole `module.exports`, as when Node.js imports a CommonJS module.
 *
 * @param file - Absolute path of the CommonJS module.
 * @param keys - Keys of its `module.exports`.
 * @returns Code of the module.
 */
function createModuleBridge(file: string, keys: string[]): string {
  let names = keys.filter(key => key !== 'default')
  return [
    "import { createRequire } from 'node:module'",
    `let exports = createRequire(import.meta.url)(${JSON.stringify(file)})`,
    'export { exports as default }',
    ...names.map(
      (key, index) =>
        `let export${index} = exports[${JSON.stringify(key)}]; export { export${index} as ${JSON.stringify(key)} }`,
    ),
    '',
  ].join('\n')
}

/**
 * Drops a file and every module that requires it from the cache of Node.js. The
 * other modules stay, so the modules that share one of them still share it.
 *
 * @param file - Absolute path of the file.
 */
function forget(file: string): void {
  delete load.cache[file]
  /* Node.js also keeps the JSON files that ES modules import there, as objects
     without children. */
  let modules = Object.values(load.cache) as Partial<NodeJS.Module>[]
  for (let { children, filename } of modules) {
    if (children?.some(child => child.filename === file)) {
      forget(filename!)
    }
  }
}

/**
 * Lists the files of a loaded CommonJS module and of the modules that it
 * requires, without installed packages.
 *
 * @param file - Absolute path of the module.
 * @param files - Files found so far.
 * @returns Absolute paths of the files.
 */
function listFiles(file: string, files = new Set<string>()): Set<string> {
  let module = load.cache[file]
  if (module !== undefined && !files.has(file) && !NODE_MODULES.test(file)) {
    files.add(file)
    for (let child of module.children) {
      listFiles(child.filename, files)
    }
  }
  return files
}

/**
 * Writes a CommonJS module that takes its exports from another one, for a
 * build, which reads a file such as `index.cjs` only as CommonJS and finds the
 * names of the exports itself.
 *
 * @param file - Absolute path of the CommonJS module.
 * @returns Code of the module.
 */
function createCommonJsBridge(file: string): string {
  let name = JSON.stringify(file)
  return `module.exports = require('node:module').createRequire(${name})(${name})\n`
}
