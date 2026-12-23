import { describe, expect, it } from 'vitest'
import { rm } from 'node:fs/promises'

import { createDirectory } from '../../helpers/create-directory'
import { hashFile } from '../../../core/project/hash-file'
import { writeFiles } from '../../helpers/write-files'

/**
 * SHA-256 hash of the text `moopress`, from the tool `sha256sum`.
 */
const HASH = '8377fc54146a265a3f6b22e41d3472bea500fdb9c297861e37edfe035fb28848'

describe('hashFile', () => {
  it('describes a file as sha256sum does', async () => {
    let directory = await createDirectory('hash')
    await writeFiles(directory, { 'mutators/timer-delay.html': 'moopress' })

    try {
      await expect(
        hashFile(directory, 'mutators/timer-delay.html'),
      ).resolves.toBe(`${HASH}  mutators/timer-delay.html`)
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })
})
