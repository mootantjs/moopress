import { beforeEach, afterEach, describe, expect, it } from 'vitest'
import { symlink, rm } from 'node:fs/promises'
import path from 'node:path'

import { createDirectory } from '../../helpers/create-directory'
import { loadConfig } from '../../../core/config/load-config'
import { writeFiles } from '../../helpers/write-files'
import { runInNode } from '../../helpers/run-in-node'

describe('loadConfig', () => {
  let directory = ''

  /**
   * Loads the configuration in a process where Node.js itself reads the file,
   * as it does for a user. In the tests, Vite reads it.
   *
   * @returns The configuration in JSON or the error as the CLI prints it.
   */
  function loadInNode(): string {
    return runInNode(
      `
        import { formatError } from './core/commands/format-error.ts'
        import { loadConfig } from './core/config/load-config.ts'

        let directory = process.argv[1]
        process.chdir(directory)
        try {
          let { config } = await loadConfig(directory)
          console.log(JSON.stringify(config))
        } catch (error) {
          console.log(formatError(error))
        }
      `,
      directory,
    )
  }

  beforeEach(async () => {
    directory = await createDirectory('config')
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  it('returns an empty configuration without a file', async () => {
    await expect(loadConfig(directory)).resolves.toStrictEqual({
      file: null,
      config: {},
    })
  })

  it.each([
    [
      'moopress.config.ts',
      "import type { MoopressConfig } from 'moopress'\n\nexport default { title: 'Docs' } satisfies MoopressConfig\n",
    ],
    ['moopress.config.mts', "export default { title: 'Docs' as string }\n"],
    ['moopress.config.js', "export default { title: 'Docs' }\n"],
    ['moopress.config.mjs', "export default { title: 'Docs' }\n"],
  ])('loads %s', async (name, text) => {
    await writeFiles(directory, { [name]: text })

    await expect(loadConfig(directory)).resolves.toStrictEqual({
      file: path.join(directory, name),
      config: { title: 'Docs' },
    })
  })

  it('loads a given file', async () => {
    await writeFiles(directory, {
      'site.config.mjs': "export default { base: '/docs/' }\n",
    })

    await expect(
      loadConfig(directory, path.join(directory, 'site.config.mjs')),
    ).resolves.toStrictEqual({
      file: path.join(directory, 'site.config.mjs'),
      config: { base: '/docs/' },
    })
  })

  it('reads a changed file again', async () => {
    await writeFiles(directory, {
      'moopress.config.js': "export default { title: 'First' }\n",
    })
    let first = await loadConfig(directory)
    await writeFiles(directory, {
      'moopress.config.js': "export default { title: 'Second' }\n",
    })

    await expect(loadConfig(directory)).resolves.toStrictEqual({
      ...first,
      config: { title: 'Second' },
    })
  })

  it('reads a changed file in CommonJS again', async () => {
    let file = path.join(directory, 'moopress.config.cjs')
    await writeFiles(directory, {
      'shared.cjs': "module.exports = { title: 'First' }\n",
    })
    await symlink(path.join(directory, 'shared.cjs'), file)

    expect(
      runInNode(
        `
          import { writeFile } from 'node:fs/promises'
          import { loadConfig } from './core/config/load-config.ts'

          let file = process.argv[1]
          let first = await loadConfig('.', file)
          await writeFile(file, "module.exports = { title: 'Second' }")
          let second = await loadConfig('.', file)
          console.log(first.config.title, second.config.title)
        `,
        file,
      ),
    ).toBe('First Second')
  })

  it('names the file when it cannot be imported', async () => {
    await writeFiles(directory, { 'moopress.config.js': 'export default {\n' })

    await expect(loadConfig(directory)).rejects.toMatchObject({
      message: expect.stringMatching(/^Cannot load moopress\.config\.js: /u),
      cause: expect.any(Error),
    })
  })

  it('names the file by its full path when it has no name in the root', async () => {
    await expect(loadConfig(directory, directory)).rejects.toThrow(
      new RegExp(`^Cannot load ${RegExp.escape(directory)}: `, 'u'),
    )
  })

  it('checks the export of the file', async () => {
    await writeFiles(directory, {
      'moopress.config.js': "export default { theme: 'dark' }\n",
    })

    await expect(loadConfig(directory)).rejects.toThrow(
      'moopress.config.js: theme is not a Moopress option.',
    )
  })

  it('rejects a file without a default export', async () => {
    await writeFiles(directory, {
      'moopress.config.js': "export let title = 'Docs'\n",
    })

    await expect(loadConfig(directory)).rejects.toThrow(
      'moopress.config.js: the default export must be a plain object',
    )
  })

  it('strips the types of a TypeScript file', async () => {
    await writeFiles(directory, {
      'moopress.config.ts': [
        "import type { MoopressConfig } from 'moopress'",
        '',
        "let title: string = 'Docs'",
        '',
        'export default { title } satisfies MoopressConfig',
        '',
      ].join('\n'),
      'package.json': { type: 'module' },
    })

    expect(loadInNode()).toBe('{"title":"Docs"}')
  })

  it.each([
    {
      place: 'moopress.config.ts:3:3',
      name: 'moopress.config.ts',
      type: 'commonjs',
    },
    {
      place: 'moopress.config.js:3:3',
      name: 'moopress.config.js',
      type: 'module',
    },
  ])(
    'shows where the syntax of $name is wrong',
    async ({ place, name, type }) => {
      await writeFiles(directory, {
        [name]: "export default {\n  title: 'Docs'\n  base: '/docs/',\n}\n",
        'package.json': { type },
      })

      expect(loadInNode()).toBe(
        [
          `${place}: Expected \`,\` or \`}\` but found \`Identifier\``,
          ' 1 | export default {',
          '   :                |',
          '   :                `-- Opened here',
          " 2 |   title: 'Docs'",
          " 3 |   base: '/docs/',",
          '   :   ^^|^',
          '   :     `-- `,` or `}` expected',
          ' 4 | }',
        ].join('\n'),
      )
    },
  )

  it.each([
    { renamed: 'moopress.config.mts', name: 'moopress.config.ts' },
    { renamed: 'moopress.config.mjs', name: 'moopress.config.js' },
  ])(
    'advises to rename $name in a CommonJS package',
    async ({ renamed, name }) => {
      let text =
        "import path from 'node:path'\n\nexport default { base: path.posix.sep }\n"
      await writeFiles(directory, {
        'package.json': { type: 'commonjs' },
        [name]: text,
      })

      expect(loadInNode()).toBe(
        `Cannot load ${name}: Node.js reads it as CommonJS, since package.json has "type": "commonjs". Rename it to ${renamed} to use import and export.`,
      )

      await rm(path.join(directory, name))
      await writeFiles(directory, { [renamed]: text })

      expect(loadInNode()).toBe('{"base":"/"}')
    },
  )

  it.each([
    {
      text: "enum Title { Docs = 'Docs' }\nexport default { title: Title.Docs }\n",
      problem: 'TypeScript enum is not supported in strip-only mode',
      given: 'TypeScript that needs a compiler',
    },
    {
      given: 'a syntax error in the code it runs',
      text: "export default JSON.parse('{')\n",
      problem: 'in JSON at position 1',
    },
    {
      text: "import { title } from './title'\nexport default { title }\n",
      given: 'an import without the extension',
      problem: 'Cannot find module',
    },
    { given: 'a thrown null', text: 'throw null\n', problem: 'null' },
  ])('names the file with $given', async ({ problem, text }) => {
    await writeFiles(directory, {
      'title.ts': "export let title = 'Docs'\n",
      'package.json': { type: 'module' },
      'moopress.config.ts': text,
    })

    let output = loadInNode()

    expect(output).toMatch(/^Cannot load moopress\.config\.ts: /u)
    expect(output).toContain(problem)
  })

  it.each([
    {
      text: "import { title } from './shared/index.js'\nexport default { title }\n",
      given: 'that a module of the file exports again',
      name: 'moopress.config.js',
      module: 'title.js',
      type: 'module',
    },
    {
      text: "let { title } = await import('./shared/title.ts')\nexport default { title }\n",
      given: 'in TypeScript that the file imports later',
      name: 'moopress.config.ts',
      module: 'title.ts',
      type: 'module',
    },
    {
      text: "module.exports = { title: require('./shared/title.js').title }\n",
      given: 'that a CommonJS file requires',
      name: 'moopress.config.js',
      module: 'title.js',
      type: 'commonjs',
    },
  ])('names a module with wrong syntax $given', async options => {
    await writeFiles(directory, {
      [`shared/${options.module}`]: '/* Title. */\nlet title = [1, 2\nlet b\n',
      'shared/index.js': "export { title } from './title.js'\n",
      'package.json': { type: options.type },
      [options.name]: options.text,
    })

    expect(loadInNode()).toMatch(
      `${path.join('shared', options.module)}:3:1: Expected`,
    )
  })

  it('reads the changed file again, but not a module that it imports', async () => {
    await writeFiles(directory, {
      'moopress.config.ts':
        "import { title } from './title.ts'\nexport default { base: '/one/', title }\n",
      'title.ts': "export let title = 'One'\n",
      'package.json': { type: 'module' },
    })

    expect(
      runInNode(
        `
          import { readFile, writeFile } from 'node:fs/promises'
          import { loadConfig } from './core/config/load-config.ts'

          let directory = process.argv[1]
          let configs = [(await loadConfig(directory)).config]
          for (let name of ['title.ts', 'moopress.config.ts']) {
            let text = await readFile(directory + '/' + name, 'utf8')
            await writeFile(
              directory + '/' + name,
              text.replace('One', 'Two').replace('one', 'two'),
            )
          }
          configs.push((await loadConfig(directory)).config)
          console.log(JSON.stringify(configs))
        `,
        directory,
      ),
    ).toBe(
      JSON.stringify([
        { base: '/one/', title: 'One' },
        { base: '/two/', title: 'One' },
      ]),
    )
  })
})
