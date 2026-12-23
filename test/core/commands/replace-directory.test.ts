import {
  writeFile,
  readFile,
  readdir,
  symlink,
  mkdir,
  chmod,
  stat,
  rm,
} from 'node:fs/promises'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { writeFileSync, writeSync } from 'node:fs'
import path from 'node:path'

import { replaceDirectory } from '../../../core/commands/replace-directory'
import { createDirectory } from '../../helpers/create-directory'
import { writeFiles } from '../../helpers/write-files'

vi.mock(import('node:fs'), { spy: true })

describe('replaceDirectory', () => {
  let directory = ''
  let source = ''
  let target = ''

  /**
   * Lists the files and directories in a directory and its subdirectories.
   *
   * @param root - Absolute path of the directory.
   * @returns Paths relative to the directory, sorted.
   */
  async function list(root: string): Promise<string[]> {
    let entries = await readdir(root, { recursive: true })
    return entries.toSorted()
  }

  beforeEach(async () => {
    directory = await createDirectory('replace')
    source = path.join(directory, 'build')
    target = path.join(directory, 'site')
    await writeFiles(source, {
      'mutators/timer-delay.html': 'new',
      'index.html': 'new',
      '.htaccess': '',
    })
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  it('creates the directory with the files', async () => {
    target = path.join(directory, 'public', 'site')

    await replaceDirectory(source, target, [])

    await expect(list(target)).resolves.toStrictEqual([
      '.htaccess',
      'index.html',
      'mutators',
      path.join('mutators', 'timer-delay.html'),
    ])
  })

  it('replaces the given files and keeps the directory', async () => {
    await writeFiles(target, {
      'old/deep/down/page.html': 'old',
      'old/page.html': 'old',
      'index.html': 'old',
      '.old': 'old',
    })
    let before = await stat(target)

    await replaceDirectory(source, target, [
      '.old',
      'index.html',
      'missing.html',
      'old/page.html',
      'old/deep/down/page.html',
    ])

    await expect(list(target)).resolves.toStrictEqual(await list(source))
    await expect(
      readFile(path.join(target, 'index.html'), 'utf8'),
    ).resolves.toBe('new')
    expect((await stat(target)).ino).toBe(before.ino)
    await expect(list(source)).resolves.toHaveLength(4)
  })

  it('keeps other files and directories', async () => {
    await writeFiles(target, { 'old/page.html': 'old', 'old/new.txt': 'mine' })
    await mkdir(path.join(target, 'photos'))
    await mkdir(path.join(target, 'old', 'photos'))

    await replaceDirectory(source, target, ['old/page.html'])

    await expect(list(target)).resolves.toStrictEqual(
      [
        ...(await list(source)),
        path.join('old', 'new.txt'),
        path.join('old', 'photos'),
        'photos',
        'old',
      ].toSorted(),
    )
  })

  it('does not write over a file in the place of a new one', async () => {
    let page = path.join(target, 'mutators', 'timer-delay.html')
    let elsewhere = path.join(directory, 'mine.html')
    await writeFiles(target, { 'mutators/timer-delay.html': 'mine' })

    await expect(replaceDirectory(source, target, [])).rejects.toMatchObject({
      code: 'EEXIST',
    })
    await expect(readFile(page, 'utf8')).resolves.toBe('mine')

    await rm(target, { recursive: true })
    await writeFile(elsewhere, 'mine')
    await mkdir(path.dirname(page), { recursive: true })
    await symlink(elsewhere, page)

    await expect(replaceDirectory(source, target, [])).rejects.toMatchObject({
      code: 'EEXIST',
    })
    await expect(readFile(elsewhere, 'utf8')).resolves.toBe('mine')
  })

  it('fills a directory that a link leads to', async () => {
    let shared = path.join(directory, 'shared')
    await writeFiles(shared, { 'index.html': 'old' })
    await symlink(shared, target)

    await replaceDirectory(source, target, ['index.html'])

    await expect(list(shared)).resolves.toStrictEqual(await list(source))
  })

  it('stops at the first file that it cannot write and leaves no part of it', async () => {
    let error = new Error('ENOSPC: no space left on device')
    vi.mocked(writeFileSync).mockImplementationOnce(file => {
      writeSync(file as number, 'a part')
      throw error
    })

    await expect(replaceDirectory(source, target, [])).rejects.toBe(error)

    await expect(list(target)).resolves.toStrictEqual(['.htaccess'])
    await expect(
      readFile(path.join(target, '.htaccess'), 'utf8'),
    ).resolves.toBe('')
  })

  it('keeps a directory that it may not write to', async ({ skip }) => {
    skip(process.getuid?.() === 0, 'The root user may write to any directory.')
    await writeFiles(target, { 'old/page.html': 'old', 'index.html': 'old' })
    await chmod(target, 0o555)

    try {
      await expect(
        replaceDirectory(source, target, ['index.html', 'old/page.html']),
      ).rejects.toMatchObject({ code: 'EACCES' })
    } finally {
      await chmod(target, 0o755)
    }
    await expect(list(target)).resolves.toStrictEqual([
      'index.html',
      'old',
      path.join('old', 'page.html'),
    ])
  })
})
