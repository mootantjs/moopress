import type { Plugin } from 'vite'

import path from 'node:path'

import type { Project } from '../project/types'

import { createServerPaths, createSiteData } from './create-site-data'
import { getAppDirectory } from './get-package-root'

/**
 * Prefix Vite gives to the ids of virtual modules.
 */
const PREFIX = '\0'

/**
 * Serves the data of the project to the pages as virtual modules:
 * `virtual:moopress/data` (facts the pages show), `virtual:moopress/paths`
 * (local paths for the server side) and `virtual:moopress/plugin` (the exports
 * of the plugin entry, imported through Vite, so the plugin can be TypeScript
 * source and reloads on changes). Exports of an ES module that was compiled to
 * CommonJS are all in the default export, as Node.js imports CommonJS. An error
 * of the plugin gets the name of its entry, since a build shows only the
 * message.
 *
 * @param project - Project whose data the pages show.
 * @returns Plugin that resolves and loads the three modules.
 */
export function vitePluginMoopress(project: Project): Plugin {
  let helper = path.join(getAppDirectory(), 'utils', 'add-entry-name.ts')
  let modules: Record<string, () => string> = {
    'virtual:moopress/plugin': () =>
      [
        `import { addEntryName } from ${toSpecifier(helper)}`,
        `let entry = await import(${toSpecifier(project.pluginEntry)}).catch(error => {`,
        `  throw addEntryName(error, ${JSON.stringify(path.relative(project.root, project.pluginEntry))})`,
        '})',
        'let { default: main } = entry',
        'export default main?.__esModule ? main : entry',
        '',
      ].join('\n'),
    'virtual:moopress/paths': () =>
      `export default ${JSON.stringify(createServerPaths(project))}\n`,
    'virtual:moopress/data': () =>
      `export default ${JSON.stringify(createSiteData(project))}\n`,
  }
  return {
    load(id) {
      if (id.startsWith(PREFIX)) {
        return modules[id.slice(PREFIX.length)]?.()
      }
      return undefined
    },
    resolveId(id) {
      return id in modules ? `${PREFIX}${id}` : undefined
    },
    name: 'moopress:virtual-modules',
  }
}

/**
 * Turns a local path into an import specifier with `/` between segments, as
 * Vite expects on every platform.
 *
 * @param file - Absolute path of the module.
 * @returns Such as `"/home/user/plugin/index.ts"` or `"C:/plugin/index.ts"`.
 */
function toSpecifier(file: string): string {
  return JSON.stringify(file.split(path.sep).join('/'))
}
