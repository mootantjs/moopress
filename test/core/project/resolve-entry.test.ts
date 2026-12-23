import { beforeEach, afterEach, describe, expect, it } from 'vitest'
import { rm } from 'node:fs/promises'
import path from 'node:path'

import { resolveEntry } from '../../../core/project/resolve-entry'
import { createDirectory } from '../../helpers/create-directory'
import { writeFiles } from '../../helpers/write-files'

describe('resolveEntry', () => {
  let directory = ''

  /**
   * Finds the entry of a plugin in the test directory.
   *
   * @param manifest - Parsed `package.json`.
   * @param entry - `plugin.entry` from the configuration.
   * @returns Absolute path of the module.
   */
  function resolve(manifest: Record<string, unknown>, entry?: string): string {
    return resolveEntry({
      source: 'moopress.config.mjs',
      root: directory,
      manifest,
      entry,
    })
  }

  beforeEach(async () => {
    directory = await createDirectory('entry')
    await writeFiles(directory, {
      'dist/index.js': '',
      'src/index.ts': '',
      'index.js': '',
    })
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  it('takes plugin.entry from the configuration', () => {
    expect(resolve({ exports: './dist/index.js' }, './src/index.ts')).toBe(
      path.join(directory, 'src', 'index.ts'),
    )
  })

  it('rejects plugin.entry that does not exist', () => {
    expect(() => resolve({}, './index.ts')).toThrow(
      'Cannot find the plugin entry ./index.ts from plugin.entry of moopress.config.mjs.',
    )
  })

  it.each([
    { manifest: { exports: './dist/index.js' }, given: 'exports as a string' },
    {
      manifest: {
        exports: {
          '.': { types: './dist/index.d.ts', import: './dist/index.js' },
          './package.json': './package.json',
        },
      },
      given: 'the import condition of .',
    },
    {
      manifest: {
        exports: {
          '.': {
            node: { types: './dist/index.d.ts', default: './dist/index.js' },
            require: './index.cjs',
          },
        },
      },
      given: 'nested conditions',
    },
    {
      manifest: {
        exports: { import: './dist/index.js', require: './index.cjs' },
      },
      given: 'conditions without subpaths',
    },
    {
      manifest: {
        exports: { module: './dist/index.esm.js', default: './dist/index.js' },
      },
      given: 'default after module, which only bundlers know',
    },
    {
      manifest: {
        exports: {
          '.': {
            node: { require: './index.cjs' },
            default: './dist/index.js',
          },
        },
      },
      given: 'the next condition when one has no target',
    },
    {
      manifest: {
        exports: { '.': [{ require: './index.cjs' }, './dist/index.js'] },
      },
      given: 'the first match of a list',
    },
    {
      manifest: { module: './dist/index.js', exports: { '.': null } },
      given: 'module when exports has no match',
    },
    {
      manifest: { main: './dist/index.js', module: './index.js' },
      given: 'main before module',
    },
    {
      manifest: { module: './dist/index.js', main: '' },
      given: 'module after an empty main',
    },
    {
      manifest: {
        exports: [{ require: './index.cjs' }],
        main: 'dist/index.js',
      },
      given: 'main when no item of a list matches',
    },
    {
      manifest: {
        exports: { './rules': './index.js' },
        main: './dist/index.js',
      },
      given: 'main when exports has other subpaths only',
    },
    {
      manifest: { main: './dist/index.js', exports: null },
      given: 'main when exports is null',
    },
    { given: 'main without an extension', manifest: { main: './dist/index' } },
    { given: 'main with a directory', manifest: { main: 'dist' } },
    {
      given: 'module without an extension',
      manifest: { module: 'dist/index' },
    },
  ])('finds the entry from $given', ({ manifest }) => {
    expect(resolve(manifest)).toBe(path.join(directory, 'dist', 'index.js'))
  })

  it('falls back to index.js', () => {
    expect(resolve({ main: 1 })).toBe(path.join(directory, 'index.js'))
  })

  it('leaves a directory without index.js to Vite', () => {
    expect(resolve({ main: './src' })).toBe(path.join(directory, 'src'))
  })

  it.each([
    { manifest: { exports: './lib/index.js' }, entry: './lib/index.js' },
    { manifest: { exports: './dist/index' }, entry: './dist/index' },
    { manifest: { main: './lib/index' }, entry: './lib/index' },
  ])(
    'asks to build the plugin when Node.js finds no $entry of $manifest',
    ({ manifest, entry }) => {
      expect(() => resolve(manifest)).toThrow(
        `Cannot find the plugin entry ${entry} from package.json. Build the plugin first, or set plugin.entry in moopress.config.mjs to its source, such as ./index.ts.`,
      )
    },
  )

  it('names index.js when package.json has no entry', async () => {
    await rm(path.join(directory, 'index.js'))

    expect(() => resolve({})).toThrow(
      'Cannot find the plugin entry index.js from package.json.',
    )
  })

  it('sees that an entry is gone', async () => {
    let manifest = { main: './dist/index' }
    resolve(manifest)
    await rm(path.join(directory, 'dist'), { recursive: true })

    expect(() => resolve(manifest)).toThrow(
      'Cannot find the plugin entry ./dist/index from package.json.',
    )
  })
})
