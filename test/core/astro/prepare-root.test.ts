import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { writeFile, readFile, stat, rm } from 'node:fs/promises'
import path from 'node:path'

import { linkDependencies } from '../../../core/astro/link-dependencies'
import { createDirectory } from '../../helpers/create-directory'
import { prepareRoot } from '../../../core/astro/prepare-root'

vi.mock(import('../../../core/astro/link-dependencies'))

/**
 * `package.json` that the root of Astro gets.
 */
const MANIFEST = `{\n  "type": "module",\n  "private": true\n}\n`

/**
 * Byte order mark, which editors on Windows may put at the start of a file.
 */
const BYTE_ORDER_MARK = '\u{FEFF}'

describe('prepareRoot', () => {
  let directory = ''

  beforeEach(async () => {
    directory = await createDirectory('root')
  })

  afterEach(async () => {
    vi.mocked(linkDependencies).mockReset()
    await rm(directory, { recursive: true, force: true })
  })

  it('links the dependencies and writes a package.json of its own', async () => {
    let cache = path.join(directory, '.moopress')

    await prepareRoot(cache)

    expect(linkDependencies).toHaveBeenCalledExactlyOnceWith(cache)
    await expect(
      readFile(path.join(cache, 'package.json'), 'utf8'),
    ).resolves.toBe(MANIFEST)
  })

  it('does not write the package.json again', async () => {
    let file = path.join(directory, 'package.json')
    await writeFile(file, MANIFEST)
    let before = await stat(file, { bigint: true })

    await prepareRoot(directory)

    let after = await stat(file, { bigint: true })
    expect(after.mtimeNs).toBe(before.mtimeNs)
  })

  it('replaces another package.json', async () => {
    let file = path.join(directory, 'package.json')
    await writeFile(file, `${BYTE_ORDER_MARK}{ "name": "plugin" }`)

    await prepareRoot(directory)

    await expect(readFile(file, 'utf8')).resolves.toBe(MANIFEST)
  })
})
