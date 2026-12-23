import { describe, expect, it } from 'vitest'
import path from 'node:path'

import {
  createServerPaths,
  createSiteData,
} from '../../../core/astro/create-site-data'
import { vitePluginMoopress } from '../../../core/astro/vite-plugin-moopress'
import { createProject, PROJECT_ROOT } from '../../helpers/create-project'

/**
 * Plugin of a test project.
 */
let plugin = vitePluginMoopress(createProject())

/**
 * Calls a hook of the plugin as Vite does.
 *
 * @param hook - `resolveId` or `load` of the plugin.
 * @param id - Module id.
 * @returns What the hook returns.
 */
function callHook(hook: 'resolveId' | 'load', id: string): undefined | string {
  let handler = plugin[hook] as (this: unknown, id: string) => string
  return handler.call({}, id)
}

describe('vitePluginMoopress', () => {
  it('has a name', () => {
    expect(plugin.name).toBe('moopress:virtual-modules')
  })

  it.each([
    'virtual:moopress/plugin',
    'virtual:moopress/paths',
    'virtual:moopress/data',
  ])('resolves %s to a virtual module', id => {
    expect(callHook('resolveId', id)).toBe(`\0${id}`)
  })

  it.each(['virtual:moopress/other', 'astro:content', './index.ts'])(
    'leaves %s to other plugins',
    id => {
      expect(callHook('resolveId', id)).toBeUndefined()
      expect(callHook('load', id)).toBeUndefined()
    },
  )

  it('leaves unknown virtual modules to other plugins', () => {
    expect(callHook('load', '\0virtual:other')).toBeUndefined()
  })

  it('exports the data of the site', () => {
    let code = callHook('load', '\0virtual:moopress/data')

    expect(code).toBe(
      `export default ${JSON.stringify(createSiteData(createProject()))}\n`,
    )
  })

  it('exports the local paths', () => {
    let code = callHook('load', '\0virtual:moopress/paths')

    expect(code).toBe(
      `export default ${JSON.stringify(createServerPaths(createProject()))}\n`,
    )
  })

  it('imports the plugin entry', () => {
    let code = callHook('load', '\0virtual:moopress/plugin')
    let [helper, entry] = [
      path.resolve('app/utils/add-entry-name.ts'),
      path.join(PROJECT_ROOT, 'index.ts'),
    ].map(file => JSON.stringify(file.split(path.sep).join('/')))

    expect(code).toBe(
      [
        `import { addEntryName } from ${helper}`,
        `let entry = await import(${entry}).catch(error => {`,
        '  throw addEntryName(error, "index.ts")',
        '})',
        'let { default: main } = entry',
        'export default main?.__esModule ? main : entry',
        '',
      ].join('\n'),
    )
  })
})
