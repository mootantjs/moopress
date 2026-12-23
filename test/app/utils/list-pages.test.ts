import { beforeEach, afterEach, describe, expect, it } from 'vitest'
import { rm } from 'node:fs/promises'
import path from 'node:path'

import { createDirectory } from '../../helpers/create-directory'
import { listPages } from '../../../app/utils/list-pages'
import { writeFiles } from '../../helpers/write-files'

describe('listPages', () => {
  let directory = ''

  beforeEach(async () => {
    directory = await createDirectory('pages')
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  it('lists the Markdown files of the directory itself', async () => {
    await writeFiles(directory, {
      'images/readme.md': '',
      'timer-delay.md': '',
      'notes.md.txt': '',
      '.gitkeep': '',
    })

    expect(listPages(directory)).toStrictEqual(['timer-delay.md'])
  })

  it('lists nothing without the directory', () => {
    expect(listPages(path.join(directory, 'docs'))).toStrictEqual([])
  })
})
