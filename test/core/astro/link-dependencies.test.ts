import {
  realpath,
  readlink,
  readdir,
  symlink,
  mkdir,
  lstat,
  rm,
} from 'node:fs/promises'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import path from 'node:path'

import { resolveDependency } from '../../../core/astro/resolve-dependency'
import { linkDependencies } from '../../../core/astro/link-dependencies'
import { readOwnPackage } from '../../../core/astro/read-own-package'
import { createDirectory } from '../../helpers/create-directory'
import { writeFiles } from '../../helpers/write-files'

vi.mock(import('node:fs/promises'), { spy: true })

/**
 * Names of the dependencies of Moopress.
 */
let dependencies = Object.keys(readOwnPackage().dependencies)

describe('linkDependencies', () => {
  let directory = ''

  /**
   * Finds where the links of the cache point.
   *
   * @returns Real paths of the linked packages by name.
   */
  async function readLinks(): Promise<Record<string, string>> {
    let modules = path.join(directory, 'node_modules')
    return {
      'takumi-js': await realpath(path.join(modules, 'takumi-js')),
      astro: await realpath(path.join(modules, 'astro')),
    }
  }

  beforeEach(async () => {
    directory = await createDirectory('cache')
  })

  afterEach(async () => {
    vi.mocked(symlink).mockReset()
    await rm(directory, { recursive: true, force: true })
  })

  it('links every dependency, which built code may import by name', async () => {
    await linkDependencies(path.join(directory, 'nested'))
    let modules = path.join(directory, 'nested', 'node_modules')

    let links = await Promise.all(
      dependencies.map(async name => [
        name,
        await realpath(path.join(modules, name)),
      ]),
    )

    expect(dependencies).toContain('mdast-util-from-markdown')
    expect(Object.fromEntries(links)).toStrictEqual(
      Object.fromEntries(
        dependencies.map(name => [name, resolveDependency(name)]),
      ),
    )
    expect((await lstat(path.join(modules, 'astro'))).isSymbolicLink()).toBe(
      true,
    )
  })

  it('keeps links that already point at the packages', async () => {
    await linkDependencies(directory)
    let link = path.join(directory, 'node_modules', 'astro')
    let before = await lstat(link)

    await linkDependencies(directory)

    expect((await lstat(link)).ino).toBe(before.ino)
    await expect(readlink(link)).resolves.toBe(resolveDependency('astro'))
  })

  it('replaces other links, files and directories', async () => {
    await mkdir(path.join(directory, 'node_modules'))
    await symlink(directory, path.join(directory, 'node_modules', 'astro'))
    await writeFiles(directory, {
      'node_modules/takumi-js/package.json': '{ "name": "takumi-js" }',
    })

    await linkDependencies(directory)

    await expect(readLinks()).resolves.toStrictEqual({
      'takumi-js': resolveDependency('takumi-js'),
      astro: resolveDependency('astro'),
    })
  })

  it('creates links that need no special rights on Windows', async () => {
    vi.mocked(symlink).mockClear()

    await linkDependencies(directory)

    expect(symlink).toHaveBeenCalledTimes(dependencies.length)
    expect(symlink).toHaveBeenCalledWith(
      resolveDependency('astro'),
      path.join(directory, 'node_modules', 'astro'),
      'junction',
    )
  })

  it.each([
    ['a new directory', {}],
    [
      'a directory with other packages',
      { 'node_modules/astro/package.json': '{ "name": "astro" }' },
    ],
  ])('runs several times at once in %s', async (_name, files) => {
    await writeFiles(directory, files)

    await Promise.all(
      Array.from({ length: 8 }, () => linkDependencies(directory)),
    )

    await expect(readLinks()).resolves.toStrictEqual({
      'takumi-js': resolveDependency('takumi-js'),
      astro: resolveDependency('astro'),
    })
  })

  it('gives up on a place that never becomes free', async () => {
    let error = Object.assign(new Error('EEXIST: file already exists'), {
      code: 'EEXIST',
    })
    vi.mocked(symlink).mockClear().mockRejectedValue(error)

    await expect(linkDependencies(directory)).rejects.toBe(error)

    let link = path.join(directory, 'node_modules', 'astro')
    await vi.waitFor(() => {
      expect(
        vi.mocked(symlink).mock.calls.filter(call => call[1] === link),
      ).toHaveLength(5)
    })
  })

  it('passes on other errors of the file system', async () => {
    let error = Object.assign(new Error('EPERM: operation not permitted'), {
      code: 'EPERM',
    })
    vi.mocked(symlink).mockRejectedValue(error)

    await expect(linkDependencies(directory)).rejects.toBe(error)
  })

  it.each(['node_modules', path.join('node_modules', '@astrojs')])(
    'refuses %s that is a link to packages of others',
    async name => {
      let link = path.join(directory, '.moopress', name)
      await writeFiles(directory, {
        'modules/sitemap/keep.txt': 'mine',
        'modules/astro/keep.txt': 'mine',
      })
      await mkdir(path.dirname(link), { recursive: true })
      await symlink(path.join(directory, 'modules'), link)

      await expect(
        linkDependencies(path.join(directory, '.moopress')),
      ).rejects.toThrow(
        `${link} is a link, and Moopress would replace packages in the directory it leads to. Remove the link, and Moopress creates a directory there.`,
      )

      await expect(
        readdir(path.join(directory, 'modules'), { recursive: true }),
      ).resolves.toHaveLength(4)
      await expect(
        readdir(path.join(directory, '.moopress', 'node_modules')),
      ).resolves.toHaveLength(name === 'node_modules' ? 2 : 1)
    },
  )

  it('accepts .moopress that is a link', async () => {
    let cache = path.join(directory, 'cache')
    let link = path.join(directory, '.moopress')
    await mkdir(cache)
    await symlink(cache, link)

    await linkDependencies(link)

    await expect(
      realpath(path.join(cache, 'node_modules', 'astro')),
    ).resolves.toBe(resolveDependency('astro'))
  })
})
