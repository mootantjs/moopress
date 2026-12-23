import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { symlink, mkdir, rm } from 'node:fs/promises'
import { realpathSync } from 'node:fs'
import path from 'node:path'

import {
  toComparablePath,
  toCanonicalPath,
} from '../../../core/project/to-canonical-path'
import { createDirectory } from '../../helpers/create-directory'

describe('toCanonicalPath', () => {
  let directory = ''

  beforeEach(async () => {
    directory = await createDirectory('canonical')
    await mkdir(path.join(directory, 'docs'))
  })

  afterEach(async () => {
    vi.restoreAllMocks()
    await rm(directory, { recursive: true, force: true })
  })

  it('keeps the path of an existing directory', () => {
    expect(toCanonicalPath(path.join(directory, 'docs'))).toBe(
      path.join(directory, 'docs'),
    )
  })

  it('follows links in the existing part of a path', async () => {
    await symlink(path.join(directory, 'docs'), path.join(directory, 'link'))

    expect(toCanonicalPath(path.join(directory, 'link', 'site', 'dist'))).toBe(
      path.join(directory, 'docs', 'site', 'dist'),
    )
  })

  it('resolves a relative path from the current directory', () => {
    vi.spyOn(process, 'cwd').mockReturnValue(directory)

    expect(toCanonicalPath('docs/site')).toBe(
      path.join(directory, 'docs', 'site'),
    )
  })

  it('takes the letter case of a disk that ignores it', () => {
    vi.spyOn(realpathSync, 'native').mockImplementation(file => {
      if (file === path.join(directory, 'DOCS')) {
        return path.join(directory, 'docs')
      }
      throw new Error('ENOENT')
    })

    expect(toCanonicalPath(path.join(directory, 'DOCS', 'Site'))).toBe(
      path.join(directory, 'docs', 'Site'),
    )
  })

  it('keeps the path when no part of it can be resolved', () => {
    vi.spyOn(realpathSync, 'native').mockImplementation(() => {
      throw new Error('EACCES')
    })

    expect(toCanonicalPath(path.join(directory, 'docs'))).toBe(
      path.join(directory, 'docs'),
    )
  })
})

describe('toComparablePath', () => {
  let root = path.resolve('/projects/plugin')

  it('finds one path for any letter case of a directory that does not exist', () => {
    expect(toComparablePath(path.join(root, 'Lib', 'SITE'))).toBe(
      toComparablePath(path.join(root, 'lib', 'site')),
    )
    expect(toComparablePath(path.join(root, 'Lib'))).not.toBe(
      toComparablePath(path.join(root, 'library')),
    )
  })

  it('finds one path for both ways to write a letter with an accent', () => {
    expect(toComparablePath(path.join(root, 'café'.normalize('NFC')))).toBe(
      toComparablePath(path.join(root, 'Café'.normalize('NFD'))),
    )
  })

  it('follows links', async () => {
    let directory = await createDirectory('comparable')
    await mkdir(path.join(directory, 'docs'))
    await symlink(path.join(directory, 'docs'), path.join(directory, 'link'))

    try {
      expect(toComparablePath(path.join(directory, 'link', 'site'))).toBe(
        toComparablePath(path.join(directory, 'docs', 'site')),
      )
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })
})
