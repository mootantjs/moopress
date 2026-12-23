import { beforeEach, afterEach, describe, expect, it } from 'vitest'
import { rename, utimes, rm } from 'node:fs/promises'
import path from 'node:path'

import { readSnapshot } from '../../../core/commands/read-snapshot'
import { createDirectory } from '../../helpers/create-directory'
import { writeFiles } from '../../helpers/write-files'

describe('readSnapshot', () => {
  let directory = ''

  /**
   * Reads the snapshot of the project with two files whose texts count.
   *
   * @returns Text of the snapshot.
   */
  function read(): Promise<string> {
    return readSnapshot(directory, [
      path.join(directory, 'package.json'),
      path.join(directory, 'moopress.config.js'),
    ])
  }

  beforeEach(async () => {
    directory = await createDirectory('snapshot')
    await writeFiles(directory, {
      'contributing.md': '# Contributing\n',
      'changelog.md': '# Changelog\n',
      'package.json': '{}',
    })
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  it('stays the same while the files do not change', async () => {
    let snapshot = await read()

    await writeFiles(directory, { 'readme.md': '# Plugin\n' })

    await expect(read()).resolves.toBe(snapshot)
  })

  it('differs after a save without a change of the text', async () => {
    let snapshot = await read()

    await utimes(path.join(directory, 'package.json'), 1, 1)

    await expect(read()).resolves.not.toBe(snapshot)
  })

  it('differs after a change of the text within the same time', async () => {
    let file = path.join(directory, 'package.json')
    await utimes(file, 1, 1)
    let snapshot = await read()

    await writeFiles(directory, { 'package.json': '[]' })
    await utimes(file, 1, 1)

    await expect(read()).resolves.not.toBe(snapshot)
  })

  it.each([
    {
      text: '{ "name": "react" }',
      change: 'a changed text',
      file: 'package.json',
    },
    { file: 'moopress.config.js', change: 'a new empty file', text: '' },
  ])('differs after $change', async ({ file, text }) => {
    let snapshot = await read()

    await writeFiles(directory, { [file]: text })

    await expect(read()).resolves.not.toBe(snapshot)
  })

  it('differs after a removed file', async () => {
    let snapshot = await read()

    await rm(path.join(directory, 'package.json'))

    await expect(read()).resolves.not.toBe(snapshot)
  })

  it.each(['changelog.md', 'contributing.md'])(
    'counts the name of %s, but not its text',
    async name => {
      let snapshot = await read()

      await writeFiles(directory, { [name]: '# Changed\n' })
      await expect(read()).resolves.toBe(snapshot)

      await rename(
        path.join(directory, name),
        path.join(directory, name.toUpperCase()),
      )
      let renamed = await read()
      expect(renamed).not.toBe(snapshot)

      await rm(path.join(directory, name.toUpperCase()))
      let removed = await read()
      expect(removed).not.toBe(snapshot)
      expect(removed).not.toBe(renamed)
    },
  )

  it('describes a missing project', async () => {
    await rm(directory, { recursive: true })

    await expect(read()).resolves.toEqual(expect.any(String))
  })
})
