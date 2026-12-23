import { describe, expect, it } from 'vitest'
import path from 'node:path'

import { checkPublishedFiles } from '../../../core/project/check-published-files'

/**
 * Root of the plugin in these tests, which does not exist on the disk.
 */
const ROOT = path.resolve('/projects/plugin-example')

/**
 * Checks an output directory of the plugin against `package.json`.
 *
 * @param output - Output directory relative to the root.
 * @param manifest - Parsed `package.json`.
 */
function check(output: string, manifest: Record<string, unknown>): void {
  checkPublishedFiles(path.resolve(ROOT, output), ROOT, manifest)
}

describe('checkPublishedFiles', () => {
  it('rejects a directory that holds a published file', () => {
    let output = path.join(ROOT, 'dist')

    expect(() => {
      check('dist', { main: './dist/index.js' })
    }).toThrow(
      `The output directory ${output} would hold or replace dist/index.js, which main of package.json names. Choose a separate directory, such as .moopress/dist.`,
    )
  })

  it('does not advise .moopress/dist when the package publishes it', () => {
    expect(() => {
      check('.moopress/dist', { files: ['.moopress/dist'] })
    }).toThrow('of package.json names. Choose a separate directory.')
    expect(() => {
      check('site', { files: ['.moopress', 'site'] })
    }).toThrow('of package.json names. Choose a separate directory.')
  })

  it.each([
    { module: 'dist/index.mjs' },
    { types: './dist/index.d.ts' },
    { typings: 'dist/index.d.ts' },
    { browser: './dist/browser.js' },
    { browser: { './dist/server.js': './browser.js' } },
    { browser: { './server.js': './dist/browser.js', './fs.js': false } },
    { bin: './dist/cli.js' },
    { bin: { example: 'dist/cli.js' } },
    { exports: './dist/index.js' },
    { exports: { '.': { import: { default: './dist/index.js' } } } },
    { exports: { './rules/*': ['./dist/rules/*.js', null] } },
    { files: ['index.js', 'dist'] },
    { files: ['dist/**/*.js'] },
    { files: ['/dist'] },
    { files: ['/dist/*.js'] },
    { files: ['dist\\*.js'] },
    { files: ['Dist'] },
  ])('rejects a directory with a file of %o', manifest => {
    expect(() => {
      check('dist', manifest)
    }).toThrow('package.json names')
  })

  it('rejects a directory inside a published directory', () => {
    expect(() => {
      check('dist/site', { files: ['dist/'] })
    }).toThrow('would hold or replace dist, which files of package.json')
    expect(() => {
      check('dist/site', { exports: { './*': './dist/*' } })
    }).toThrow('would hold or replace dist, which exports of package.json')
  })

  it.each([
    {},
    { exports: { './package.json': './package.json', '.': './index.js' } },
    { files: ['*.js', '!dist', '!site/**', './', '**/*.d.ts'] },
    { main: '../shared/site/index.js', bin: { site: 'bin.js' } },
    { main: '../../projects', files: ['/'] },
    { browser: false, exports: null, types: 1 },
    { files: ['dist'], exports: './', main: '.' },
  ])('accepts a directory apart from the files of %o', manifest => {
    expect(() => {
      check('site', manifest)
    }).not.toThrow()
  })

  it('leaves files outside the plugin to the other checks', () => {
    expect(() => {
      check('../shared/site', { main: '../shared/site/index.js' })
    }).not.toThrow()
  })
})
