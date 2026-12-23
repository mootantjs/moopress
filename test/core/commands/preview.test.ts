import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { preview as startPreview } from 'astro'
import { rm } from 'node:fs/promises'
import path from 'node:path'

import { linkDependencies } from '../../../core/astro/link-dependencies'
import { createDirectory } from '../../helpers/create-directory'
import { preview } from '../../../core/commands/preview'
import { writeFiles } from '../../helpers/write-files'

vi.mock(import('astro'), async importOriginal => ({
  ...(await importOriginal()),
  preview: vi.fn(),
}))
vi.mock(import('../../../core/astro/link-dependencies'))

describe('preview', () => {
  let directory = ''

  /**
   * Makes the next preview server of Astro listen on a port.
   *
   * @param port - Number the server listens on.
   * @returns Function that stops the server.
   */
  function prepareServer(port: number): () => Promise<void> {
    let stop = vi.fn(() => Promise.resolve())
    vi.mocked(startPreview).mockResolvedValueOnce({
      closed: () => Promise.resolve(),
      host: 'localhost',
      stop,
      port,
    })
    return stop
  }

  beforeEach(async () => {
    vi.stubEnv('NODE_ENV', 'development')
    directory = await createDirectory('preview')
    await writeFiles(directory, {
      'package.json': {
        description: 'React mutators for Mootant',
        name: '@mootant/plugin-react',
        main: './index.js',
      },
      'moopress.config.js': "export default { base: '/react/' }\n",
      'docs/effect-dependencies.md': '',
      'index.js': '',
    })
  })

  afterEach(async () => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    vi.mocked(startPreview).mockReset()
    vi.mocked(linkDependencies).mockReset()
    await rm(directory, { recursive: true, force: true })
  })

  it('serves the built site', async () => {
    await writeFiles(directory, { '.moopress/dist/index.html': '' })
    let stop = prepareServer(4323)

    let server = await preview({
      root: directory,
      port: 4322,
      host: true,
      open: true,
    })

    expect(linkDependencies).toHaveBeenCalledExactlyOnceWith(
      path.join(directory, '.moopress'),
    )
    expect(startPreview).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        outDir: path.join(directory, '.moopress', 'dist'),
        server: { port: 4322, host: true, open: true },
        root: path.join(directory, '.moopress'),
        base: '/react/',
      }),
    )
    expect(server.url).toBe('http://localhost:4323/react/')

    await server.stop()

    expect(stop).toHaveBeenCalledExactlyOnceWith()
  })

  it('serves the site from the given output directory', async () => {
    await writeFiles(directory, { 'site/index.html': '' })
    prepareServer(4321)

    await preview({ outDir: path.join(directory, 'site'), root: directory })

    expect(startPreview).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ outDir: path.join(directory, 'site') }),
    )
  })

  it('reads the project in the current directory by default', async () => {
    await writeFiles(directory, { '.moopress/dist/index.html': '' })
    prepareServer(4321)
    vi.spyOn(process, 'cwd').mockReturnValue(directory)

    let server = await preview()

    expect(server.url).toBe('http://localhost:4321/react/')
  })

  it('runs in the production mode, whatever the mode of the process', async () => {
    await writeFiles(directory, {
      'moopress.config.js':
        "export default { base: '/' + process.env.NODE_ENV + '/' }\n",
      '.moopress/dist/index.html': '',
    })
    prepareServer(4321)

    let server = await preview({ root: directory })

    expect(server.url).toBe('http://localhost:4321/production/')
    expect(process.env['NODE_ENV']).toBe('production')
  })

  it('prepares the root of Astro before the server starts', async () => {
    await writeFiles(directory, { '.moopress/dist/index.html': '' })
    let { resolve: finishLinks, promise: linking } =
      Promise.withResolvers<undefined>()
    vi.mocked(linkDependencies).mockReturnValueOnce(linking)
    prepareServer(4321)

    let starting = preview({ root: directory })
    await vi.waitFor(() => {
      expect(linkDependencies).toHaveBeenCalledExactlyOnceWith(
        path.join(directory, '.moopress'),
      )
    })

    expect(startPreview).not.toHaveBeenCalled()

    finishLinks(undefined)

    await expect(starting).resolves.toMatchObject({
      url: 'http://localhost:4321/react/',
    })
  })

  it.each([
    { file: '.moopress/dist/_astro/entry.mjs', given: 'after a failed build' },
    { file: '.moopress/cache/data-store.json', given: 'without a build' },
  ])('asks to build the site first $given', async ({ file }) => {
    await writeFiles(directory, { [file]: '' })

    await expect(preview({ root: directory })).rejects.toThrow(
      `Cannot find the built site in ${path.join('.moopress', 'dist')}. Run moopress build first.`,
    )
    expect(startPreview).not.toHaveBeenCalled()
    expect(linkDependencies).not.toHaveBeenCalled()
  })
})
