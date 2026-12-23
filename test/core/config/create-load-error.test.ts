import { beforeEach, afterEach, describe, expect, it } from 'vitest'
import { createRequire } from 'node:module'
import { rm } from 'node:fs/promises'
import path from 'node:path'

import { createLoadError } from '../../../core/config/create-load-error'
import { createDirectory } from '../../helpers/create-directory'
import { writeFiles } from '../../helpers/write-files'

/**
 * Byte order mark, which editors on Windows may put at the start of a file.
 */
const BYTE_ORDER_MARK = '\u{FEFF}'

describe('createLoadError', () => {
  let directory = ''

  /**
   * Writes a configuration file and describes why Node.js refused it.
   *
   * @param name - Name of the file.
   * @param text - Text of the file.
   * @param error - What Node.js threw for the file.
   * @returns The described error.
   */
  async function describeError(
    name: string,
    text: string,
    error: unknown,
  ): Promise<Error> {
    await writeFiles(directory, { [name]: text })
    return createLoadError(error, path.join(directory, name), name)
  }

  /**
   * Makes Node.js itself read a file with a mistake.
   *
   * @param file - Absolute path of the file.
   * @returns What Node.js throws.
   */
  function getNodeError(file: string): unknown {
    try {
      return createRequire(import.meta.url)(file)
    } catch (error) {
      return error
    }
  }

  beforeEach(async () => {
    directory = await createDirectory('load-error')
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  it('finds the place of a syntax error in the file', async () => {
    let error = await describeError(
      'moopress.config.ts',
      "export default {\n  title: 'React'\n  base: '/react/',\n}\n",
      new SyntaxError("Expected ',', got 'ident'"),
    )

    expect(error).toBeInstanceOf(SyntaxError)
    expect(error).toMatchObject({
      frame: [
        ' 1 | export default {',
        '   :                |',
        '   :                `-- Opened here',
        " 2 |   title: 'React'",
        " 3 |   base: '/react/',",
        '   :   ^^|^',
        '   :     `-- `,` or `}` expected',
        ' 4 | }',
      ].join('\n'),
      loc: {
        file: path.join(directory, 'moopress.config.ts'),
        column: 3,
        line: 3,
      },
      message: 'Expected `,` or `}` but found `Identifier`',
      hint: null,
    })
    expect(error.cause).toBeUndefined()
  })

  it('counts the characters of the line and keeps the advice of the parser', async () => {
    let error = await describeError(
      'moopress.config.js',
      `${'\r\n'.repeat(11)}let icon = '🧪'; const title\r\n`,
      new SyntaxError('Missing initializer in const declaration'),
    )

    expect(error).toMatchObject({
      frame: [
        ' 11 | ',
        " 12 | let icon = '🧪'; const title",
        '    :                        ^^^^^',
      ].join('\n'),
      hint: expect.stringContaining('Add an initializer') as string,
      message: 'Missing initializer in const declaration',
      loc: { column: 24, line: 12 },
    })
  })

  it('finds a mistake in a module that the file imports', async () => {
    await writeFiles(directory, {
      'shared/index.ts':
        "import '../moopress.config.ts'\nimport './none.ts'\nimport './links.ts'\n",
      'shared/links.ts': 'let title = 1\nlet links = [,,\n',
      'shared/data.json': '{ "title": ',
    })

    let error = await describeError(
      'moopress.config.ts',
      [
        "import 'node:path'",
        "import './shared/data.json' with { type: 'json' }",
        "import './shared/index.ts'",
        'export default {}',
        '',
      ].join('\n'),
      new SyntaxError('Unexpected end of input'),
    )

    expect(error).toMatchObject({
      loc: { file: path.join(directory, 'shared', 'links.ts'), line: 3 },
      name: 'SyntaxError',
    })
  })

  it('finds a mistake in a module that the file exports again', async () => {
    await writeFiles(directory, {
      'shared/index.ts':
        "export let base = '/'\nexport * from './none.ts'\nexport * as links from './links.ts'\n",
      'shared/links.ts': 'let title = 1\nlet links = [,,\n',
    })

    let error = await describeError(
      'moopress.config.ts',
      "export { default } from './shared/index.ts'\n",
      new SyntaxError('Unexpected end of input'),
    )

    expect(error).toMatchObject({
      loc: { file: path.join(directory, 'shared', 'links.ts'), line: 3 },
      name: 'SyntaxError',
    })
  })

  it.each(['title.cjs', 'title.mts'])(
    'finds a mistake in %s, which the stack of Node.js names',
    async name => {
      await writeFiles(directory, {
        [name]: '/* Title. */\nlet title = [1, 2\nlet base\n',
      })
      let file = path.join(directory, name)

      let error = await describeError(
        'moopress.config.js',
        'export default {}\n',
        getNodeError(file),
      )

      expect(error).toMatchObject({
        loc: { column: 1, line: 3, file },
        name: 'SyntaxError',
      })
    },
  )

  it.each([
    {
      text: "import { defineConfig } from 'moopress'\n",
      renamed: 'moopress.config.mts',
      name: 'moopress.config.ts',
    },
    {
      text: "export default { title: 'React' }\n",
      renamed: 'moopress.config.mjs',
      name: 'moopress.config.js',
    },
    {
      text: "export default { title: 'React' }\n",
      name: 'config/site.config.ts',
      renamed: 'site.config.mts',
    },
  ])(
    'advises to rename $name in a CommonJS package',
    async ({ renamed, name, text }) => {
      await writeFiles(directory, {
        'package.json': `${BYTE_ORDER_MARK}{ "type": "commonjs" }`,
      })

      let error = await describeError(
        name,
        text,
        new SyntaxError("Unexpected token 'export'"),
      )

      expect(error.message).toBe(
        `Cannot load ${name}: Node.js reads it as CommonJS, since package.json has "type": "commonjs". Rename it to ${renamed} to use import and export.`,
      )
      expect(error.cause).toBeUndefined()
    },
  )

  it.each<{
    files: Parameters<typeof writeFiles>[1]
    given: string
    name: string
    text: string
  }>([
    {
      files: { 'package.json': { type: 'module' } },
      text: "export default { title: 'React' }\n",
      given: 'a package of ES modules',
      name: 'moopress.config.js',
    },
    {
      files: { 'package.json': { name: 'mootant-plugin-react' } },
      text: "export default { title: 'React' }\n",
      given: 'a package without a type',
      name: 'moopress.config.js',
    },
    {
      text: "export default { title: 'React' }\n",
      name: 'moopress.config.js',
      given: 'no package',
      files: {},
    },
    {
      files: { 'package.json': { type: 'commonjs' } },
      text: "export default { title: 'React' }\n",
      given: 'an extension of ES modules',
      name: 'moopress.config.mjs',
    },
    {
      text: "module.exports = { title: JSON.parse('{') }\n",
      files: { 'package.json': { type: 'commonjs' } },
      given: 'a file in CommonJS',
      name: 'moopress.config.js',
    },
  ])('keeps the text of Node.js with $given', async ({ files, name, text }) => {
    await writeFiles(directory, files)
    let cause = new SyntaxError("Identifier 'title' has already been declared")

    let error = await describeError(name, text, cause)

    expect(error.message).toBe(
      `Cannot load ${name}: Identifier 'title' has already been declared`,
    )
    expect(error.cause).toBe(cause)
  })

  it('keeps the text of Node.js about syntax that it cannot strip', async () => {
    await writeFiles(directory, { 'package.json': { type: 'commonjs' } })

    let error = await describeError(
      'moopress.config.ts',
      "enum Title { React = 'React' }\nexport default { title: Title.React }\n",
      Object.assign(
        new SyntaxError('TypeScript enum is not supported in strip-only mode'),
        { code: 'ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX' },
      ),
    )

    expect(error.message).toBe(
      'Cannot load moopress.config.ts: TypeScript enum is not supported in strip-only mode',
    )
  })

  it.each([
    ['moopress.config.ts', 'my config/title.mts'],
    ['config/site.config.ts', 'config/title.mts'],
    ['config/site.config.ts', 'config/site.config.ts'],
  ])(
    'names the module with such syntax for %s: %s',
    async (name, moduleName) => {
      await writeFiles(directory, {
        [moduleName]: "enum Title { React = 'React' }\n",
        [name]: "enum Title { React = 'React' }\n",
      })

      let error = createLoadError(
        getNodeError(path.join(directory, moduleName)),
        path.join(directory, name),
        path.normalize(name),
      )

      expect(error.message).toBe(
        `Cannot load ${path.normalize(moduleName)}: TypeScript enum is not supported in strip-only mode`,
      )
    },
  )

  it.each([
    { thrown: new Error('No title'), text: 'No title' },
    { thrown: 'No title', text: 'No title' },
    { thrown: undefined, text: 'undefined' },
    { thrown: null, text: 'null' },
  ])('describes the thrown value $thrown', async ({ thrown, text }) => {
    let error = await describeError('moopress.config.js', '', thrown)

    expect(error.message).toBe(`Cannot load moopress.config.js: ${text}`)
    expect(error.cause).toBe(thrown)
  })
})
