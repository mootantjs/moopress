import {
  writeFile,
  readFile,
  readdir,
  symlink,
  mkdir,
  rm,
} from 'node:fs/promises'
import { beforeEach, afterEach, describe, expect, it } from 'vitest'
import path from 'node:path'

import {
  readOutputRecord,
  recordOutput,
} from '../../../core/project/record-output'
import { createDirectory } from '../../helpers/create-directory'

/**
 * Line of a record for a file with a made-up hash.
 *
 * @param file - Path of the file relative to the output directory.
 * @returns Line such as `000… index.html`.
 */
function describeFile(file: string): string {
  return `${'0'.repeat(64)}  ${file}`
}

describe('recordOutput', () => {
  let directory = ''
  let project = { cacheDirectory: '', root: '' }

  /**
   * Reads the records of the output directories.
   *
   * @returns Content of `.moopress/outputs.json`.
   */
  async function readRecords(): Promise<unknown> {
    return JSON.parse(
      await readFile(path.join(project.cacheDirectory, 'outputs.json'), 'utf8'),
    )
  }

  /**
   * Writes the records of the output directories as they are on the disk.
   *
   * @param text - Content of `.moopress/outputs.json`.
   */
  async function writeRecords(text: string): Promise<void> {
    await mkdir(project.cacheDirectory, { recursive: true })
    await writeFile(path.join(project.cacheDirectory, 'outputs.json'), text)
  }

  beforeEach(async () => {
    directory = await createDirectory('records')
    let root = path.join(directory, 'plugin')
    await mkdir(root)
    project = { cacheDirectory: path.join(root, '.moopress'), root }
  })

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  it('records the files of each directory relative to the project', async () => {
    let page = describeFile('index.html')
    await recordOutput(project, path.join(project.root, 'site'), [
      page,
      describeFile('mutators/promise-all.html'),
    ])
    await recordOutput(project, path.join(directory, 'out'), [page])
    await recordOutput(project, path.join(project.root, 'site'), [page])

    await expect(
      readFile(path.join(project.cacheDirectory, 'outputs.json'), 'utf8'),
    ).resolves.toBe(
      [
        '[',
        '  {',
        `    "directory": ${JSON.stringify(path.join('..', 'out'))},`,
        '    "files": [',
        `      "${page}"`,
        '    ]',
        '  },',
        '  {',
        '    "directory": "site",',
        '    "files": [',
        `      "${page}"`,
        '    ]',
        '  }',
        ']',
        '',
      ].join('\n'),
    )
  })

  it('replaces the list as a whole and leaves nothing next to it', async () => {
    let elsewhere = path.join(directory, 'elsewhere.json')
    await writeFile(elsewhere, 'Mine')
    await mkdir(project.cacheDirectory)
    await symlink(elsewhere, path.join(project.cacheDirectory, 'outputs.json'))

    await recordOutput(project, path.join(project.root, 'site'), [])

    await expect(readFile(elsewhere, 'utf8')).resolves.toBe('Mine')
    await expect(readRecords()).resolves.toStrictEqual([
      { directory: 'site', files: [] },
    ])
    await expect(readdir(project.cacheDirectory)).resolves.toStrictEqual([
      'outputs.json',
    ])
  })

  it('finds the record under any path to the directory', async () => {
    let files = [describeFile('index.html')]
    await mkdir(path.join(project.root, 'site'))
    await symlink(project.root, path.join(directory, 'link'))
    await recordOutput(project, path.join(directory, 'link', 'site'), files)

    await expect(
      readOutputRecord(project, path.join(project.root, 'site')),
    ).resolves.toStrictEqual(files)
    await expect(
      readOutputRecord(
        { ...project, root: path.join(directory, 'link') },
        path.join(project.root, 'site'),
      ),
    ).resolves.toStrictEqual(files)
    await expect(
      readOutputRecord(project, path.join(project.root, 'public')),
    ).resolves.toBeNull()
  })

  it('finds the record in any letter case of the directory', async () => {
    await recordOutput(project, path.join(project.root, 'Site'), [])

    await expect(
      readOutputRecord(project, path.join(project.root, 'site')),
    ).resolves.toStrictEqual([])
  })

  it('finds no record without the file', async () => {
    await expect(
      readOutputRecord(project, path.join(project.root, 'site')),
    ).resolves.toBeNull()
  })

  it.each(['{ "site": true }', '[', '"site"'])(
    'ignores broken records %s',
    async text => {
      await writeRecords(text)

      await expect(
        readOutputRecord(project, path.join(project.root, 'site')),
      ).resolves.toBeNull()

      await recordOutput(project, path.join(project.root, 'site'), [])

      await expect(readRecords()).resolves.toStrictEqual([
        { directory: 'site', files: [] },
      ])
    },
  )

  it.each([
    ['site'],
    [1],
    [null],
    [{ files: ['index.html'] }],
    [{ files: ['index.html'], directory: 1 }],
    [{ directory: 'site' }],
    [{ files: 'index.html', directory: 'site' }],
    [{ files: ['index.html', 1], directory: 'site' }],
  ])('ignores the record %j of another form', async record => {
    await writeRecords(
      JSON.stringify([record, { directory: 'public', files: [] }]),
    )

    await recordOutput(project, path.join(project.root, 'out'), [])

    await expect(readRecords()).resolves.toStrictEqual([
      { directory: 'public', files: [] },
      { directory: 'out', files: [] },
    ])
  })
})
