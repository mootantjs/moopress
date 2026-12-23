import type * as FileSystem from 'node:fs/promises'

import { readFile, readdir, symlink, chmod, mkdir, rm } from 'node:fs/promises'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import path from 'node:path'

import { checkOutputContents } from '../../../core/project/check-output-contents'
import { recordOutput } from '../../../core/project/record-output'
import { createDirectory } from '../../helpers/create-directory'
import { listFiles } from '../../../core/project/list-files'
import { hashFile } from '../../../core/project/hash-file'
import { writeFiles } from '../../helpers/write-files'

vi.mock(import('node:fs/promises'), { spy: true })

describe('checkOutputContents', () => {
  let directory = ''
  let project = { documentationDirectory: '', cacheDirectory: '', root: '' }

  /**
   * Records what an output directory holds, as the build that wrote it does.
   *
   * @param output - Absolute path of the output directory.
   */
  async function recordContents(output: string): Promise<void> {
    let files = await listFiles(output)
    await recordOutput(
      project,
      output,
      await Promise.all(files.map(file => hashFile(output, file))),
    )
  }

  beforeEach(async () => {
    directory = await createDirectory('contents')
    project = {
      documentationDirectory: path.join(directory, 'docs'),
      cacheDirectory: path.join(directory, '.moopress'),
      root: directory,
    }
  })

  afterEach(async () => {
    vi.mocked(readFile).mockRestore()
    vi.mocked(readdir).mockRestore()
    await rm(directory, { recursive: true, force: true })
  })

  it('accepts a directory that does not exist yet', async () => {
    await expect(
      checkOutputContents(path.join(directory, 'site'), project),
    ).resolves.toStrictEqual([])
  })

  it('accepts an empty directory and one with files of file managers', async () => {
    await mkdir(path.join(directory, 'site'))
    await writeFiles(directory, {
      'out/images/Thumbs.db': 'thumbnails',
      'out/.DS_Store': 'view',
    })

    await expect(
      checkOutputContents(path.join(directory, 'site'), project),
    ).resolves.toStrictEqual([])
    await expect(
      checkOutputContents(path.join(directory, 'out'), project),
    ).resolves.toStrictEqual(['.DS_Store', 'images/Thumbs.db'])
  })

  it('lists the files that a build wrote', async () => {
    let output = path.join(directory, 'site')
    await writeFiles(output, {
      'mutators/promise-all.html': 'page',
      'index.html': 'home',
    })
    await recordContents(output)
    await rm(path.join(output, 'index.html'))
    await writeFiles(output, { 'mutators/.DS_Store': 'view' })

    await expect(checkOutputContents(output, project)).resolves.toStrictEqual([
      'mutators/.DS_Store',
      'mutators/promise-all.html',
    ])
  })

  it('rejects files that the build did not write', async () => {
    let output = path.join(directory, 'dist')
    await writeFiles(output, { 'index.html': 'home' })
    await recordContents(output)
    await writeFiles(output, { 'index.js': '' })

    await expect(checkOutputContents(output, project)).rejects.toThrow(
      `The output directory ${output} holds files that Moopress did not write or that have changed since, such as index.js. Moopress replaces only what it wrote. Move these files or choose another directory, such as .moopress/dist.`,
    )

    await writeFiles(output, { 'types/index.d.ts': '' })

    await expect(checkOutputContents(output, project)).rejects.toThrow(
      'such as index.js and types/index.d.ts.',
    )

    await writeFiles(output, { 'a.js': '' })

    await expect(checkOutputContents(output, project)).rejects.toThrow(
      'such as a.js, index.js and types/index.d.ts.',
    )

    await writeFiles(output, { 'b.js': '' })

    await expect(checkOutputContents(output, project)).rejects.toThrow(
      'such as a.js, b.js, index.js and 1 more.',
    )
  })

  it('rejects another file with the name of a file of the build', async () => {
    let output = path.join(directory, 'site')
    await writeFiles(output, { '404.html': 'missing', 'index.html': 'home' })
    await recordContents(output)
    await writeFiles(output, { 'index.html': '1' })

    await expect(checkOutputContents(output, project)).rejects.toThrow(
      'have changed since, such as index.html. Moopress',
    )
  })

  it('rejects a link with the name of a file of the build', async () => {
    let output = path.join(directory, 'site')
    let page = path.join(output, 'index.html')
    await writeFiles(directory, { 'site/index.html': '', 'mine.html': '' })
    await recordContents(output)
    await rm(page)
    await symlink(path.join(directory, 'mine.html'), page)

    await expect(checkOutputContents(output, project)).rejects.toThrow(
      'such as index.html.',
    )
  })

  it('reads one file at a time, so many files do not exceed the limit of open files', async () => {
    let output = path.join(directory, 'site')
    let fileSystem =
      await vi.importActual<typeof FileSystem>('node:fs/promises')
    await writeFiles(output, {
      'about.html': 'about',
      '404.html': 'missing',
      'index.html': 'home',
    })
    await recordContents(output)
    let reads = 0
    let most = 0
    vi.mocked(readFile).mockImplementation(async (...options) => {
      reads += 1
      most = Math.max(most, reads)
      let content = await fileSystem.readFile(...options)
      reads -= 1
      return content
    })

    await expect(checkOutputContents(output, project)).resolves.toHaveLength(3)

    expect(most).toBe(1)
  })

  it('knows a file whose name the disk gives back in another form', async () => {
    let output = path.join(directory, 'site')
    let built = path.join(project.cacheDirectory, 'dist')
    let name = 'café.png'
    await writeFiles(built, { [name.normalize('NFC')]: 'image' })
    await writeFiles(output, { [name.normalize('NFD')]: 'image' })
    await recordOutput(project, output, [
      await hashFile(built, name.normalize('NFC')),
    ])

    await expect(checkOutputContents(output, project)).resolves.toStrictEqual([
      name.normalize('NFD'),
    ])
  })

  it('accepts what a copy that was stopped leaves', async () => {
    let output = path.join(directory, 'site')
    await writeFiles(output, { 'about.html': 'about', 'index.html': 'old' })
    let old = await hashFile(output, 'index.html')
    await writeFiles(output, { 'index.html': 'new' })
    await recordOutput(project, output, [
      old,
      await hashFile(output, 'index.html'),
      await hashFile(output, 'about.html'),
    ])
    await writeFiles(output, { 'about.html': '' })
    let files = ['about.html', 'index.html']

    await expect(checkOutputContents(output, project)).resolves.toStrictEqual(
      files,
    )

    await writeFiles(output, { 'index.html': 'old' })

    await expect(checkOutputContents(output, project)).resolves.toStrictEqual(
      files,
    )
  })

  it('names a file of others that it cannot read', async () => {
    let output = path.join(directory, 'site')
    await writeFiles(output, { 'index.html': 'home' })
    await recordContents(output)
    await writeFiles(output, { 'key.txt': 'secret' })
    await chmod(path.join(output, 'key.txt'), 0)

    await expect(checkOutputContents(output, project)).rejects.toThrow(
      'such as key.txt.',
    )
  })

  it('accepts .moopress/dist, but no other directory in .moopress', async () => {
    await writeFiles(project.cacheDirectory, {
      'dist/index.html': '',
      'notes/todo.md': '',
    })

    await expect(
      checkOutputContents(path.join(project.cacheDirectory, 'dist'), project),
    ).resolves.toStrictEqual(['index.html'])
    await expect(
      checkOutputContents(path.join(project.cacheDirectory, 'notes'), project),
    ).rejects.toThrow('is not empty, and Moopress replaces only')
  })

  it('rejects a directory with other files', async () => {
    await writeFiles(directory, { 'dist/.DS_Store': '', 'dist/index.js': '' })
    let output = path.join(directory, 'dist')

    await expect(checkOutputContents(output, project)).rejects.toThrow(
      `The output directory ${output} is not empty, and Moopress replaces only a directory it built. Remove the directory or choose another one, such as .moopress/dist.`,
    )
  })

  it('does not advise .moopress/dist when it leads to files of others', async () => {
    let output = path.join(project.cacheDirectory, 'dist')
    await writeFiles(directory, { 'photos/one.jpg': '' })
    await mkdir(project.cacheDirectory)
    await symlink(path.join(directory, 'photos'), output)

    await expect(checkOutputContents(output, project)).rejects.toThrow(
      `The output directory ${output} is not empty, and Moopress replaces only a directory it built. Remove the directory or choose another one.`,
    )

    await recordOutput(project, output, [])

    await expect(checkOutputContents(output, project)).rejects.toThrow(
      'such as one.jpg. Moopress replaces only what it wrote. Move these files or choose another directory.',
    )
  })

  it('rejects a file', async () => {
    await writeFiles(directory, { 'index.js': '' })
    let output = path.join(directory, 'index.js')

    await expect(checkOutputContents(output, project)).rejects.toMatchObject({
      message: `The output directory ${output} is a file. Choose a directory, such as .moopress/dist.`,
      cause: expect.objectContaining({ code: 'ENOTDIR' }),
    })
  })

  it('passes on other errors of the file system', async () => {
    let output = path.join(directory, 'site')
    let error = Object.assign(new Error('EACCES: permission denied'), {
      code: 'EACCES',
    })
    vi.mocked(readdir).mockRejectedValueOnce(error)

    await expect(checkOutputContents(output, project)).rejects.toBe(error)
  })

  it('does not take a directory for a missing one when a directory in it disappears', async () => {
    let output = path.join(directory, 'site')
    await writeFiles(output, { 'index.html': '' })
    let error = Object.assign(new Error('ENOENT: no such file or directory'), {
      code: 'ENOENT',
    })
    vi.mocked(readdir).mockRejectedValueOnce(error)

    await expect(checkOutputContents(output, project)).rejects.toBe(error)
  })
})
