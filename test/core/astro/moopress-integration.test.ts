import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { readdir, mkdir, rm } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import path from 'node:path'

import type { Project } from '../../../core/project/types'

import { createMarkdownMiddleware } from '../../../core/astro/create-markdown-middleware'
import { moopressIntegration } from '../../../core/astro/moopress-integration'
import { getAppDirectory } from '../../../core/astro/get-package-root'
import { createDirectory } from '../../helpers/create-directory'
import { createProject } from '../../helpers/create-project'

vi.mock(import('../../../core/astro/create-markdown-middleware'), {
  spy: true,
})

/**
 * Runs the setup hook of the integration.
 *
 * @param base - Path the site is served under.
 * @returns The routes the hook injected.
 */
function setUp(base: string): unknown[][] {
  let integration = moopressIntegration(createProject({ base }))
  let injectRoute = vi.fn()
  void integration.hooks['astro:config:setup']?.({ injectRoute } as never)
  return injectRoute.mock.calls
}

describe('moopressIntegration', () => {
  it('is named after Moopress', () => {
    expect(moopressIntegration(createProject()).name).toBe('moopress')
  })

  it('adds robots.txt to a site at the root of its host', () => {
    expect(setUp('/')).toStrictEqual([
      [
        {
          entrypoint: path.join(getAppDirectory(), 'routes', 'robots.txt.ts'),
          pattern: '/robots.txt',
        },
      ],
    ])
  })

  it('adds nothing to a site under a path, where crawlers read no robots.txt', () => {
    expect(setUp('/react/')).toStrictEqual([])
  })

  it('answers requests for Markdown on the development server', () => {
    let integration = moopressIntegration(createProject({ base: '/docs/' }))
    let use = vi.fn()

    void integration.hooks['astro:server:setup']?.({
      server: { middlewares: { use } },
    } as never)

    expect(vi.mocked(createMarkdownMiddleware).mock.calls).toStrictEqual([
      ['/docs/'],
    ])
    expect(use.mock.calls).toStrictEqual([
      [vi.mocked(createMarkdownMiddleware).mock.results[0]?.value],
    ])
  })

  describe('after a build', () => {
    let root = ''

    beforeEach(async () => {
      root = await createDirectory('integration')
    })

    afterEach(async () => {
      await rm(root, { recursive: true, force: true })
    })

    /**
     * Runs the hook that follows a build on an empty site.
     *
     * @param hosting - Host of the site, or null.
     * @returns Entries of the project root and of the built site.
     */
    async function build(
      hosting: Project['hosting'],
    ): Promise<{ project: string[]; site: string[] }> {
      let site = path.join(root, '.moopress', 'dist')
      await rm(site, { recursive: true, force: true })
      await mkdir(site, { recursive: true })
      let integration = moopressIntegration(createProject({ hosting, root }))
      await integration.hooks['astro:build:done']?.({
        dir: pathToFileURL(`${site}${path.sep}`),
      } as never)
      return {
        project: (await readdir(root)).toSorted(),
        site: (await readdir(site)).toSorted(),
      }
    }

    it('writes the files of Netlify for Netlify', async () => {
      await expect(build('netlify')).resolves.toStrictEqual({
        project: ['.moopress', '.netlify'],
        site: ['_headers', '_redirects'],
      })
    })

    it('leaves no files of Netlify for another host', async () => {
      await build('netlify')

      await expect(build(null)).resolves.toStrictEqual({
        project: ['.moopress'],
        site: [],
      })
    })
  })
})
