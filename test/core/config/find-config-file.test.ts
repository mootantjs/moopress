import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { rm } from 'node:fs/promises'
import path from 'node:path'

import {
  CONFIG_FILE_NAMES,
  findConfigFile,
} from '../../../core/config/find-config-file'
import { createDirectory } from '../../helpers/create-directory'
import { writeFiles } from '../../helpers/write-files'

describe('findConfigFile', () => {
  let directory = ''

  beforeEach(async () => {
    directory = await createDirectory('config')
  })

  afterEach(async () => {
    vi.restoreAllMocks()
    await rm(directory, { recursive: true, force: true })
  })

  it('returns null without a configuration file', () => {
    expect(findConfigFile(directory)).toBeNull()
  })

  it.each(CONFIG_FILE_NAMES)('finds %s', async name => {
    await writeFiles(directory, { [name]: 'export default {}\n' })

    expect(findConfigFile(directory)).toBe(path.join(directory, name))
  })

  it('prefers the names in the order of the list', async () => {
    await writeFiles(directory, {
      'moopress.config.mjs': 'export default {}\n',
      'moopress.config.mts': 'export default {}\n',
      'moopress.config.js': 'export default {}\n',
    })

    expect(findConfigFile(directory)).toBe(
      path.join(directory, 'moopress.config.mts'),
    )
  })

  it('takes a given file relative to the current directory', async () => {
    await writeFiles(directory, {
      'config/site.config.js': 'export default {}\n',
      'moopress.config.ts': 'export default {}\n',
    })
    vi.spyOn(process, 'cwd').mockReturnValue(directory)

    expect(findConfigFile('/elsewhere', 'config/site.config.js')).toBe(
      path.join(directory, 'config', 'site.config.js'),
    )
  })

  it('rejects a given file that does not exist', () => {
    expect(() =>
      findConfigFile(directory, path.join(directory, 'missing.ts')),
    ).toThrow(
      `Cannot find the configuration file ${path.join(directory, 'missing.ts')}.`,
    )
  })
})
