import { beforeEach, afterEach, describe, expect, it } from 'vitest'
import { symlink, mkdir, rm } from 'node:fs/promises'
import path from 'node:path'

import {
  CONTRIBUTING_NAMES,
  CHANGELOG_NAMES,
  findProjectFile,
  LICENSE_NAMES,
} from '../../../core/project/find-project-file'
import { createDirectory } from '../../helpers/create-directory'
import { writeFiles } from '../../helpers/write-files'

describe('findProjectFile', () => {
  let directory = ''

  beforeEach(async () => {
    directory = await createDirectory('file')
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  it.each([
    { names: CHANGELOG_NAMES, file: 'CHANGELOG.md' },
    { names: CHANGELOG_NAMES, file: 'changelog.md' },
    { names: CONTRIBUTING_NAMES, file: 'Contributing.md' },
    { names: LICENSE_NAMES, file: 'LICENSE' },
    { names: LICENSE_NAMES, file: 'Licence' },
    { names: LICENSE_NAMES, file: 'Licence.md' },
    { names: LICENSE_NAMES, file: 'Licence.txt' },
  ])('finds $file in any letter case', async ({ names, file }) => {
    await writeFiles(directory, { 'readme.md': 'text', [file]: 'text' })

    await expect(findProjectFile(directory, names)).resolves.toBe(
      path.join(directory, file),
    )
  })

  it('prefers an earlier name', async () => {
    await writeFiles(directory, {
      'license.txt': 'text',
      'LICENSE.md': 'text',
      licence: 'text',
    })

    await expect(findProjectFile(directory, LICENSE_NAMES)).resolves.toBe(
      path.join(directory, 'LICENSE.md'),
    )
  })

  it('accepts a link to a file, as monorepos share files', async () => {
    await writeFiles(directory, { 'shared/changelog.md': 'text' })
    await mkdir(path.join(directory, 'plugin'))
    await symlink(
      path.join('..', 'shared', 'changelog.md'),
      path.join(directory, 'plugin', 'CHANGELOG.md'),
    )

    await expect(
      findProjectFile(path.join(directory, 'plugin'), CHANGELOG_NAMES),
    ).resolves.toBe(path.join(directory, 'plugin', 'CHANGELOG.md'))
  })

  it('skips directories and links to nothing', async () => {
    await mkdir(path.join(directory, 'license'))
    await symlink(
      path.join(directory, 'missing.md'),
      path.join(directory, 'license.md'),
    )
    await writeFiles(directory, { 'license.txt': 'text' })

    await expect(findProjectFile(directory, LICENSE_NAMES)).resolves.toBe(
      path.join(directory, 'license.txt'),
    )
  })

  it('returns null without the file', async () => {
    await writeFiles(directory, { 'readme.md': 'text' })
    await mkdir(path.join(directory, 'changelog.md'))

    await expect(
      findProjectFile(directory, CHANGELOG_NAMES),
    ).resolves.toBeNull()
  })
})
