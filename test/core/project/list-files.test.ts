import { beforeEach, afterEach, describe, expect, it } from 'vitest'
import { symlink, mkdir, rm } from 'node:fs/promises'
import path from 'node:path'

import { createDirectory } from '../../helpers/create-directory'
import { listFiles } from '../../../core/project/list-files'
import { writeFiles } from '../../helpers/write-files'

describe('listFiles', () => {
  let directory = ''

  beforeEach(async () => {
    directory = await createDirectory('files')
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  it('lists the files of the directories inside, sorted', async () => {
    await writeFiles(directory, {
      'mutators/promise-all.html': '',
      '_astro/fonts/inter.woff2': '',
      'mutators-by-name.html': '',
      'index.html': '',
    })
    await mkdir(path.join(directory, 'empty'))
    await symlink(
      path.join(directory, 'mutators'),
      path.join(directory, 'link'),
    )

    await expect(listFiles(directory)).resolves.toStrictEqual([
      '_astro/fonts/inter.woff2',
      'index.html',
      'link',
      'mutators-by-name.html',
      'mutators/promise-all.html',
    ])
  })

  it('fails for a directory that does not exist', async () => {
    await expect(
      listFiles(path.join(directory, 'missing')),
    ).rejects.toMatchObject({ code: 'ENOENT' })
  })
})
