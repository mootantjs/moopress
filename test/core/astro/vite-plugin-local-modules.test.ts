import type { ViteDevServer, InlineConfig, Rolldown } from 'vite'

import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { readFile, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { createServer, build } from 'vite'
import { pathToFileURL } from 'node:url'
import path from 'node:path'

import { vitePluginLocalModules } from '../../../core/astro/vite-plugin-local-modules'
import { vitePluginMoopress } from '../../../core/astro/vite-plugin-moopress'
import { createDirectory } from '../../helpers/create-directory'
import { listFiles } from '../../../core/project/list-files'
import { createProject } from '../../helpers/create-project'
import { writeFiles } from '../../helpers/write-files'

/**
 * Module that the pages read the plugin from.
 */
const PLUGIN_MODULE = 'virtual:moopress/plugin'

/**
 * Exports of a module.
 */
type Exports = Record<string, unknown>

describe('vitePluginLocalModules', () => {
  let root = ''

  beforeEach(async () => {
    root = await createDirectory('modules')
  })

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  describe.each([
    ['a build', runInBuild],
    ['development', runInDevelopment],
  ])('in %s', (_, run) => {
    it('runs a CommonJS module', async () => {
      await writeFiles(root, {
        'index.js': [
          "const { readFileSync, readdirSync } = require('node:fs')",
          "const path = require('node:path')",
          'const mutators = {}',
          "for (const file of readdirSync(path.join(__dirname, 'mutators'))) {",
          "  mutators[path.basename(file, '.js')] = require('./mutators/' + file)",
          '}',
          'module.exports = {',
          "  text: readFileSync(path.join(__dirname, 'text.txt'), 'utf8'),",
          "  name: require('./package.json').name,",
          '  file: path.basename(__filename),',
          '  mutators,',
          '}',
          "if (mutators['timer-delay']) return",
          'module.exports = null',
          '',
        ].join('\n'),
        'mutators/timer-delay.js': "exports.description = 'Changes a delay'\n",
        'package.json': { name: 'mootant-plugin-timers' },
        'text.txt': 'Text',
      })

      let entry = await run(root, 'index.js')

      expect(entry['default']).toStrictEqual({
        mutators: { 'timer-delay': { description: 'Changes a delay' } },
        name: 'mootant-plugin-timers',
        file: 'index.js',
        text: 'Text',
      })
      expect(entry['name']).toBe('mootant-plugin-timers')
    })

    it('runs a CommonJS module that was an ES module', async () => {
      await writeFiles(root, {
        'index.js': [
          '"use strict";',
          'Object.defineProperty(exports, "__esModule", { value: true });',
          'exports.default = exports.timers = void 0;',
          'const plugin_1 = require("./plugin");',
          'exports.timers = plugin_1.plugin;',
          'exports.default = exports.timers;',
          '',
        ].join('\n'),
        'plugin.js': 'exports.plugin = { mutators: {} };\n',
      })

      let entry = await run(root, 'index.js')

      expect({ ...entry }).toStrictEqual({
        default: { mutators: {} },
        timers: { mutators: {} },
      })
    })

    it('runs a CommonJS module in TypeScript', async () => {
      await writeFiles(root, {
        'index.cts': [
          "const { text }: { text: string } = require('./data.json')",
          'module.exports = { text }',
          '',
        ].join('\n'),
        'data.json': { text: 'Text' },
      })

      let entry = await run(root, 'index.cts')

      expect(entry['text']).toBe('Text')
    })

    it('gives an ES module the exports of a CommonJS module', async () => {
      await writeFiles(root, {
        'index.js': [
          "import compiled, { delete as remove, 'kebab-name' as kebab } from './compiled.cjs'",
          "import * as nothing from './nothing.cjs'",
          "import create, { extra } from './create.cjs'",
          'export let values = [compiled.default, remove, kebab]',
          'values.push(nothing.default, create(), extra)',
          '',
        ].join('\n'),
        'compiled.cjs': [
          'Object.defineProperty(exports, "__esModule", { value: true });',
          'exports["kebab-name"] = 1;',
          'exports.default = "compiled";',
          'exports.delete = 2;',
          '',
        ].join('\n'),
        'create.cjs':
          "module.exports = () => 'created'\nmodule.exports.extra = true\n",
        'nothing.cjs': 'module.exports = null\n',
        'package.json': { type: 'module' },
      })

      let entry = await run(root, 'index.js')

      expect(entry['values']).toStrictEqual([
        'compiled',
        2,
        1,
        null,
        'created',
        true,
      ])
    })

    it.each([
      "new URL('./data.json', import.meta.url)",
      "new URL('./data.json', import.meta\n  .url)",
      "path.join(import.meta.dirname, 'data.json')",
      "path.join(import.meta.filename, '../data.json')",
      "new URL(import.meta.resolve('./data.json'))",
      "path.join(place.dirname, 'data.json')",
    ])('lets an ES module read a file next to it: %s', async file => {
      await writeFiles(root, {
        'source/index.ts': [
          "import { readFileSync } from 'node:fs'",
          "import path from 'node:path'",
          'let place: { dirname: string } = import.meta',
          `export let { text } = JSON.parse(readFileSync(${file}, 'utf8'))`,
          "export let rest = ['é → 👋', 'import.meta.url', place.dirname]",
          '',
        ].join('\n'),
        'source/data.json': { text: 'Text' },
      })

      let entry = await run(root, 'source/index.ts')

      expect(entry['text']).toBe('Text')
      expect(entry['rest']).toStrictEqual([
        'é → 👋',
        'import.meta.url',
        path.join(root, 'source'),
      ])
    })

    it('leaves the members of import.meta that belong to Vite', async () => {
      await writeFiles(root, {
        'index.js': [
          "export let pages = Object.keys(import.meta.glob('./pages/*.js'))",
          'export let isHot = Boolean(import.meta.hot?.data)',
          'export let isServer = import.meta.env.SSR',
          '',
        ].join('\n'),
        'pages/one.js': 'export {}\n',
      })

      await expect(run(root, 'index.js')).resolves.toMatchObject({
        pages: ['./pages/one.js'],
        isServer: true,
        isHot: false,
      })
    })

    it('resolves an installed package from an ES module', async () => {
      await writeFiles(root, {
        'index.js': "export let file = import.meta.resolve('helper')\n",
        'node_modules/helper/package.json': { exports: './helper.js' },
        'node_modules/helper/helper.js': 'export {}\n',
      })

      let entry = await run(root, 'index.js')

      expect(entry['file']).toBe(
        pathToFileURL(path.join(root, 'node_modules/helper/helper.js')).href,
      )
    })

    it('reads the modules anew the next time', async () => {
      await writeFiles(root, {
        'index.cjs': "exports.text = require('./text.cjs')\n",
        'text.cjs': "module.exports = 'one'\n",
      })
      let first = await run(root, 'index.cjs')
      await writeFiles(root, { 'text.cjs': "module.exports = 'two'\n" })
      let second = await run(root, 'index.cjs')

      expect([first['text'], second['text']]).toStrictEqual(['one', 'two'])
    })

    it('reads a module anew that a getter requires', async () => {
      await writeFiles(root, {
        'index.cjs':
          "module.exports = { get text() { return require('./text.cjs') } }\n",
        'text.cjs': "module.exports = 'one'\n",
      })
      let first = await run(root, 'index.cjs')

      expect(first['text']).toBe('one')

      await writeFiles(root, { 'text.cjs': "module.exports = 'two'\n" })
      let second = await run(root, 'index.cjs')

      expect(second['text']).toBe('two')
    })

    it('runs a CommonJS module after the repair of another one', async () => {
      await writeFiles(root, {
        'index.cjs': "exports.text = require('./text.cjs').trim()\n",
        'text.cjs': 'module.exports = 1\n',
      })
      await expect(run(root, 'index.cjs')).rejects.toThrow('is not a function')
      await writeFiles(root, { 'text.cjs': "module.exports = 'Text'\n" })

      let entry = await run(root, 'index.cjs')

      expect(entry['text']).toBe('Text')
    })

    it('names the entry that throws an error', async () => {
      await writeFiles(root, { 'index.mjs': "throw new Error('No token')\n" })

      await expect(run(root, 'index.mjs')).rejects.toThrow(
        new Error('Cannot load index.mjs: No token'),
      )
    })

    it('tells the place of a syntax error', async () => {
      await writeFiles(root, { 'index.cjs': 'module.exports = { a: }\n' })

      await expect(run(root, 'index.cjs')).rejects.toThrow(
        /Unexpected token[\s\S]*index\.cjs|index\.cjs[\s\S]*Unexpected token/u,
      )
    })
  })

  describe('while the development server runs', () => {
    let server: ViteDevServer
    let watchedFiles: Set<string>

    afterEach(async () => {
      await server.close()
    })

    /**
     * Starts the server for the plugin and notes the files that it watches.
     *
     * @param entry - Path of the plugin entry in the project.
     */
    async function serve(entry: string): Promise<void> {
      server = await createServer(getSettings(root, entry))
      watchedFiles = new Set()
      vi.spyOn(server.watcher, 'add').mockImplementation(files => {
        for (let file of [files].flat()) {
          watchedFiles.add(file)
        }
        return server.watcher
      })
    }

    /**
     * Changes a file of the project. The server hears of it when it watches the
     * file.
     *
     * @param name - Path of the file in the project.
     * @param content - New text of the file.
     */
    async function change(name: string, content: string): Promise<void> {
      let file = path.join(root, name)
      await writeFiles(root, { [name]: content })
      if (watchedFiles.has(file)) {
        server.watcher.emit('change', file)
      }
    }

    /**
     * Waits until the pages get the given plugin.
     *
     * @param plugin - Expected default export of the entry.
     */
    async function expectPlugin(plugin: Exports): Promise<void> {
      await vi.waitFor(async () => {
        let { default: entry } = await server.ssrLoadModule(PLUGIN_MODULE)
        expect((entry as Exports)['default']).toStrictEqual(plugin)
      })
    }

    /**
     * Waits until the pages get an error instead of the plugin.
     *
     * @param message - Part of the expected message.
     */
    async function expectError(message: string): Promise<void> {
      await vi.waitFor(() =>
        expect(server.ssrLoadModule(PLUGIN_MODULE)).rejects.toThrow(message),
      )
    }

    it('shows changes of CommonJS modules', async () => {
      await writeFiles(root, {
        'index.js': [
          "import './one.cjs'",
          "import './two.cjs'",
          "import registry from './registry.cjs'",
          'export default registry',
          '',
        ].join('\n'),
        'one.cjs': "require('./registry.cjs').one = require('./one.json')\n",
        'two.cjs': "require('./registry.cjs').two = 1\n",
        'registry.cjs': 'module.exports = {}\n',
        'package.json': { type: 'module' },
        'one.json': '1',
      })
      /* Node.js keeps a JSON file that an ES module imports in this form. */
      let { cache } = createRequire(import.meta.url)
      let imported = path.join(root, 'package.json')
      cache[imported] = { loaded: true, exports: {} } as NodeJS.Module

      try {
        await serve('index.js')
        await expectPlugin({ one: 1, two: 1 })

        await change('two.cjs', "require('./registry.cjs').two = 2\n")
        await expectPlugin({ one: 1, two: 2 })

        await change('one.json', '3')
        await expectPlugin({ one: 3, two: 2 })

        await change('registry.cjs', 'module.exports = { new: true }\n')
        await expectPlugin({ new: true, one: 3, two: 2 })
      } finally {
        delete cache[imported]
      }
    })

    it.each([
      ['has a mistake', 'exports.create = null\n', 'is not a function'],
      ['throws an error', "throw new Error('Not ready')\n", 'Not ready'],
      ['has wrong syntax', 'exports.create = {{\n', 'Unexpected token'],
    ])(
      'shows the repair of a required module that %s from the start',
      async (_, content, message) => {
        await writeFiles(root, {
          'index.cjs': "exports.one = require('./create.cjs').create(1)\n",
          'create.cjs': content,
        })
        await serve('index.cjs')
        await expectError(message)

        await change('create.cjs', 'exports.create = value => value\n')

        await expectPlugin({ one: 1 })
      },
    )

    it('keeps watching the modules of an entry with a mistake', async () => {
      await writeFiles(root, {
        'index.cjs': "exports.text = require('./text.cjs').one.trim()\n",
        'text.cjs': "exports.one = 'One'\n",
      })
      await serve('index.cjs')
      await expectPlugin({ text: 'One' })

      /* The entry asks for what the other module gets only later. */
      await change(
        'index.cjs',
        "exports.text = require('./text.cjs').two.trim()\n",
      )
      await expectError('Cannot read properties of undefined')

      await change('text.cjs', "exports.two = 'Two'\n")
      await expectPlugin({ text: 'Two' })
    })

    it('shows changes of a module that ran before the server', async () => {
      await writeFiles(root, {
        'index.cjs': "exports.text = require('./text.cjs')\n",
        'text.cjs': "module.exports = 'One'\n",
      })
      /* As when the configuration imports the same module. */
      createRequire(import.meta.url)(path.join(root, 'text.cjs'))
      await serve('index.cjs')
      await expectPlugin({ text: 'One' })

      await change('text.cjs', "module.exports = 'Two'\n")

      await expectPlugin({ text: 'Two' })
    })

    it('watches only the files of the plugin', async () => {
      await writeFiles(root, {
        'node_modules/helper/index.js': "exports.text = 'One'\n",
        'index.cjs': "module.exports = require('helper')\n",
        'other.cjs': 'exports.other = true\n',
      })
      await serve('index.cjs')
      await expectPlugin({ text: 'One' })
      createRequire(import.meta.url)(path.join(root, 'other.cjs'))

      await change('index.cjs', "exports.text = 'Two'\n")
      await expectPlugin({ text: 'Two' })

      let files = [...watchedFiles].filter(file => file.startsWith(root))
      expect(files).toStrictEqual([path.join(root, 'index.cjs')])
    })
  })

  it('names the file of an error that stops a build', async () => {
    await writeFiles(root, {
      'index.cjs': "exports.text = require('./text.cjs').trim()\n",
      'text.cjs': 'module.exports = 1\n',
    })

    await expect(runInBuild(root, 'index.cjs')).rejects.toThrow(
      /index\.cjs[\s\S]*trim is not a function/u,
    )
  })

  it('leaves the scripts of the browser alone', async () => {
    await writeFiles(root, {
      'page.js': [
        "import('./other.js').then(({ text }) => console.info(text))",
        'console.info(import.meta.url)',
        '',
      ].join('\n'),
      'other.js': "import './other.css'\nexport let text = 'Text'\n",
      'other.css': 'p { color: red }',
    })
    for (let directory of ['site', 'again']) {
      // eslint-disable-next-line no-await-in-loop
      await build({
        ...getSettings(root, 'page.js'),
        build: {
          rolldownOptions: { input: path.join(root, 'page.js') },
          outDir: path.join(root, directory),
        },
      })
    }

    let files = await listFiles(path.join(root, 'site'))
    /* A browser keeps a script by its name, so the same code has the same one. */
    await expect(listFiles(path.join(root, 'again'))).resolves.toStrictEqual(
      files,
    )
    let scripts = await Promise.all(
      files
        .filter(file => file.endsWith('.js'))
        .map(file => readFile(path.join(root, 'site', file), 'utf8')),
    )
    expect(scripts.join('')).toContain('import.meta.url')
    /* Vite adds a script of its own that loads the CSS of the other one. */
    expect(scripts.join('')).toContain('stylesheet')
    expect(scripts.join('')).not.toContain('file:')
  })

  it('takes the sources of scripts outside node_modules', () => {
    let { transform, enforce } = vitePluginLocalModules()
    let { include, exclude } = (
      transform as { filter: { id: Record<'include' | 'exclude', RegExp> } }
    ).filter.id
    let files = [
      '/plugin/index.js',
      '/plugin/index.cjs',
      '/plugin/index.mts',
      '/plugin/index.js?raw',
      '/plugin/Page.astro?astro&type=script&index=0&lang.ts',
      '\0vite/preload-helper.js',
      '/plugin/data.json',
      '/plugin/Page.astro',
      '/plugin/node_modules/mootant/index.js',
      String.raw`C:\plugin\node_modules\mootant\index.js`,
    ]

    expect(
      files.filter(file => include.test(file) && !exclude.test(file)),
    ).toStrictEqual([
      '/plugin/index.js',
      '/plugin/index.cjs',
      '/plugin/index.mts',
    ])
    /* Node.js reads the source itself, so no other plugin may change it. */
    expect(enforce).toBe('pre')
  })
})

/**
 * Bundles the plugin of a test project into another directory and loads it from
 * there.
 *
 * @param root - Directory of the project.
 * @param entry - Path of the plugin entry in the project.
 * @returns What the pages get as the plugin entry.
 */
async function runInBuild(root: string, entry: string): Promise<Exports> {
  let directory = path.join(root, 'site', 'chunks')
  let result = await build({
    ...getSettings(root, entry),
    build: {
      rolldownOptions: {
        output: { entryFileNames: 'page.[hash].mjs' },
        input: PLUGIN_MODULE,
      },
      outDir: directory,
      ssr: true,
    },
  })
  let { output } = result as Rolldown.RolldownOutput
  let page = pathToFileURL(path.join(directory, output[0].fileName))
  let exports = (await import(page.href)) as Exports
  return exports['default'] as Exports
}

/**
 * Settings of Vite for the pages of a test project.
 *
 * @param root - Directory of the project.
 * @param entry - Path of the plugin entry in the project.
 * @returns Settings without the pages and without a server for the browser.
 */
function getSettings(root: string, entry: string): InlineConfig {
  return {
    plugins: [
      vitePluginMoopress(
        createProject({ pluginEntry: path.join(root, entry), root }),
      ),
      vitePluginLocalModules(),
    ],
    server: { middlewareMode: true, watch: null, ws: false },
    /* The root of Astro, so Vite does not watch the plugin by itself. */
    root: path.join(root, '.moopress'),
    logLevel: 'silent',
    configFile: false,
    appType: 'custom',
  }
}

/**
 * Loads the plugin of a test project on the development server.
 *
 * @param root - Directory of the project.
 * @param entry - Path of the plugin entry in the project.
 * @returns What the pages get as the plugin entry.
 */
async function runInDevelopment(root: string, entry: string): Promise<Exports> {
  let server = await createServer(getSettings(root, entry))
  try {
    let exports = await server.ssrLoadModule(PLUGIN_MODULE)
    return exports['default'] as Exports
  } finally {
    await server.close()
  }
}
