import { beforeEach, afterEach, describe, expect, it } from 'vitest'
import { readFile, readdir, mkdir, rm } from 'node:fs/promises'
import path from 'node:path'

import {
  writeNetlifyFiles,
  EDGE_FUNCTION,
} from '../../../core/netlify/write-netlify-files'
import { removeEdgeFunction } from '../../../core/netlify/remove-edge-function'
import { createDirectory } from '../../helpers/create-directory'
import { createProject } from '../../helpers/create-project'
import { writeFiles } from '../../helpers/write-files'

describe('removeEdgeFunction', () => {
  let root = ''

  beforeEach(async () => {
    root = await createDirectory('edge-function')
  })

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  /**
   * Writes the files of a site on Netlify into the project.
   */
  async function build(): Promise<void> {
    let site = path.join(root, 'site')
    await mkdir(site)
    await writeNetlifyFiles(createProject({ root }), site)
    await rm(site, { recursive: true })
  }

  it('removes the edge function of an earlier build', async () => {
    await build()

    await removeEdgeFunction(root)

    await expect(readdir(root)).resolves.toStrictEqual([])
  })

  it('keeps the other files of Netlify', async () => {
    await build()
    await writeFiles(root, { '.netlify/state.json': '{}' })

    await removeEdgeFunction(root)

    await expect(readdir(path.join(root, '.netlify'))).resolves.toStrictEqual([
      'state.json',
    ])
  })

  it('keeps a file that Moopress did not write', async () => {
    let code = 'export default () => new Response("moopress@1.0.0")\n'
    await writeFiles(root, { [EDGE_FUNCTION]: code })

    await removeEdgeFunction(root)

    await expect(
      readFile(path.join(root, EDGE_FUNCTION), 'utf8'),
    ).resolves.toBe(code)
  })

  it('changes nothing without the file', async () => {
    await mkdir(path.join(root, path.dirname(EDGE_FUNCTION)), {
      recursive: true,
    })

    await removeEdgeFunction(root)

    await expect(
      readdir(path.join(root, '.netlify', 'v1')),
    ).resolves.toStrictEqual(['edge-functions'])
  })
})
