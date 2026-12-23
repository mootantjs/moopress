import { beforeEach, afterEach, describe, expect, it } from 'vitest'
import { mkdir, rm } from 'node:fs/promises'
import path from 'node:path'

import { readPackage } from '../../../core/project/read-package'
import { createDirectory } from '../../helpers/create-directory'
import { writeFiles } from '../../helpers/write-files'

/**
 * Character that some editors on Windows write at the start of a file.
 */
const BYTE_ORDER_MARK = '\u{FEFF}'

describe('readPackage', () => {
  let directory = ''

  /**
   * Reads a package with the given fields and a name.
   *
   * @param fields - Fields of `package.json` besides the name.
   * @returns Facts about the package.
   */
  async function readFields(
    fields: Record<string, unknown>,
  ): ReturnType<typeof readPackage> {
    await writeFiles(directory, {
      'package.json': { name: '@mootant/plugin-react', ...fields },
    })
    return readPackage(directory)
  }

  /**
   * Reads a package that cannot be read.
   *
   * @returns The error of the reading.
   * @throws {Error} When the package can be read.
   */
  async function readError(): Promise<Error> {
    try {
      await readPackage(directory)
    } catch (error) {
      return error as Error
    }
    throw new Error('Moopress has read the package.')
  }

  beforeEach(async () => {
    directory = await createDirectory('package')
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  it('reads the facts the site needs', async () => {
    let manifest = {
      peerDependenciesMeta: {
        react: { optional: true },
        vue: { optional: false },
        svelte: true,
        mootant: {},
        solid: null,
      },
      author: 'Example Author <author@example.com> (https://example.com)',
      peerDependencies: { mootant: '^0.5.0', react: '^19.0.0', vue: 3 },
      repository: { url: 'mootantjs/plugin-react', type: 'git' },
      description: 'React mutators for Mootant',
      homepage: 'https://react.mootant.org',
      name: '@mootant/plugin-react',
      version: '1.2.0',
      license: 'MIT',
    }
    await writeFiles(directory, { 'package.json': manifest })

    await expect(readPackage(directory)).resolves.toStrictEqual({
      author: { url: 'https://example.com', name: 'Example Author' },
      repository: { url: 'mootantjs/plugin-react', type: 'git' },
      peerDependencies: { mootant: '^0.5.0', react: '^19.0.0' },
      license: { expression: 'MIT', file: null },
      description: 'React mutators for Mootant',
      homepage: 'https://react.mootant.org',
      name: '@mootant/plugin-react',
      optionalPeers: ['react'],
      version: '1.2.0',
      private: false,
      manifest,
    })
  })

  it.each([
    ['0.0.0-semantically-released', null],
    ['0.0.0-development', null],
    ['0.0.0-alpha.1', '0.0.0-alpha.1'],
    ['1.0.0-beta.1', '1.0.0-beta.1'],
    ['0.0.0', '0.0.0'],
  ])('reads the version %s as %o', async (version, result) => {
    await writeFiles(directory, {
      'package.json': { name: 'mootant-plugin-timers', version },
    })

    await expect(readPackage(directory)).resolves.toMatchObject({
      version: result,
    })
  })

  it('fills in the fields a package leaves out', async () => {
    let manifest = {
      peerDependenciesMeta: ['mootant'],
      name: 'mootant-plugin-timers',
      peerDependencies: null,
      description: '',
      private: 'true',
      version: 1,
    }
    await writeFiles(directory, { 'package.json': manifest })

    await expect(readPackage(directory)).resolves.toStrictEqual({
      name: 'mootant-plugin-timers',
      peerDependencies: {},
      description: null,
      optionalPeers: [],
      repository: null,
      homepage: null,
      private: false,
      version: null,
      license: null,
      author: null,
      manifest,
    })
  })

  it('skips the byte order mark that Windows editors write', async () => {
    await writeFiles(directory, {
      'package.json': `${BYTE_ORDER_MARK}{ "name": "@mootant/plugin-react" }`,
    })

    await expect(readPackage(directory)).resolves.toMatchObject({
      name: '@mootant/plugin-react',
    })
  })

  it('knows a private package', async () => {
    await expect(readFields({ private: true })).resolves.toMatchObject({
      private: true,
    })
  })

  it.each([
    {
      author: { email: 'author@example.com', url: 'https://example.com' },
      expected: null,
    },
    {
      author: { url: 'https://example.com', name: ' Example Author ' },
      expected: { url: 'https://example.com', name: 'Example Author' },
    },
    {
      author: { url: ' http://example.com ', name: 'Example Author' },
      expected: { url: 'http://example.com', name: 'Example Author' },
    },
    {
      author: { email: 'author@example.com', name: 'Example Author' },
      expected: { name: 'Example Author', url: null },
    },
    {
      author: { url: 'mailto:author@example.com', name: 'Example Author' },
      expected: { name: 'Example Author', url: null },
    },
    {
      expected: { name: 'Example Author', url: null },
      author: 'Example Author <author@example.com>',
    },
    {
      expected: { name: 'Example Author', url: null },
      author: 'Example Author (example.com)',
    },
    {
      author: 'Example Author author@example.com (https://example.com)',
      expected: { url: 'https://example.com', name: 'Example Author' },
    },
    {
      author: { name: 'Example Author <author@example.com>' },
      expected: { name: 'Example Author', url: null },
    },
    {
      author: { url: 'https:/example.com', name: 'Example Author' },
      expected: { name: 'Example Author', url: null },
    },
    { author: '<author@example.com>', expected: null },
    { author: 'author@example.com', expected: null },
    { author: { name: 'author@example.com' }, expected: null },
    { author: { name: '  ' }, expected: null },
    { author: { name: 1 }, expected: null },
    { author: ['Example Author'], expected: null },
    { expected: null, author: null },
    { expected: null, author: 1 },
  ])('reads the author $author', async ({ expected, author }) => {
    let { author: result } = await readFields({ author })

    expect(result).toStrictEqual(expected)
  })

  it.each([
    { expected: { expression: 'MIT', file: null }, license: ' MIT ' },
    {
      expected: { expression: '(MIT OR Apache-2.0)', file: null },
      license: '(MIT OR Apache-2.0)',
    },
    {
      expected: { file: 'legal/license.txt', expression: null },
      license: 'SEE LICENSE IN legal/license.txt',
    },
    {
      expected: { expression: null, file: 'LICENCE' },
      license: 'See licence in  LICENCE ',
    },
    {
      expected: { expression: 'MIT, see license in LICENSE', file: null },
      license: 'MIT, see license in LICENSE',
    },
    { license: 'UNLICENSED', expected: null },
    { license: 'unlicensed', expected: null },
    { expected: null, license: '  ' },
    { license: { type: 'MIT' }, expected: null },
  ])('reads the license $license', async ({ expected, license }) => {
    let { license: result } = await readFields({ license })

    expect(result).toStrictEqual(expected)
  })

  it('takes no peer dependencies from a list', async () => {
    let { peerDependencies } = await readFields({ peerDependencies: ['react'] })

    expect(peerDependencies).toStrictEqual({})
  })

  it('takes a field of spaces as a missing one', async () => {
    await expect(
      readFields({ description: '  ', homepage: ' ', version: ' ' }),
    ).resolves.toMatchObject({
      description: null,
      homepage: null,
      version: null,
    })
  })

  it('names the directory without package.json and nothing more', async () => {
    let { message, cause } = await readError()

    expect(message).toBe(
      `Cannot find package.json in ${directory}. Run moopress in the plugin directory or pass --root.`,
    )
    expect(cause).toBeUndefined()
  })

  it('tells why it cannot read a file that exists', async () => {
    let file = path.join(directory, 'package.json')
    await mkdir(file)

    let { message, cause } = await readError()

    expect(cause).toMatchObject({ code: 'EISDIR' })
    expect(message).toBe(`Cannot read ${file}: ${(cause as Error).message}`)
  })

  it('names the file that does not parse', async () => {
    await writeFiles(directory, { 'package.json': '{ "name": ' })

    await expect(readPackage(directory)).rejects.toMatchObject({
      message: expect.stringMatching(
        new RegExp(
          `^Cannot parse ${RegExp.escape(path.join(directory, 'package.json'))}: `,
          'u',
        ),
      ),
      cause: expect.any(SyntaxError),
    })
  })

  it.each(['[]', 'null', '"plugin"'])(
    'rejects package.json with %s',
    async text => {
      await writeFiles(directory, { 'package.json': text })

      await expect(readPackage(directory)).rejects.toThrow(
        `${path.join(directory, 'package.json')} must contain an object.`,
      )
    },
  )

  it.each([{}, { name: '' }, { name: ' ' }, { name: 1 }])(
    'rejects package.json %o without a name',
    async manifest => {
      await writeFiles(directory, { 'package.json': manifest })

      await expect(readPackage(directory)).rejects.toThrow(
        `${path.join(directory, 'package.json')} must have a name.`,
      )
    },
  )
})
