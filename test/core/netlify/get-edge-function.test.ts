import { writeFile, readFile, mkdtemp, mkdir, rm } from 'node:fs/promises'
import { afterEach, afterAll, describe, expect, it, vi } from 'vitest'
import { pathToFileURL } from 'node:url'
import path from 'node:path'

import { getEdgeFunction } from '../../../core/netlify/get-edge-function'
import { getAppDirectory } from '../../../core/astro/get-package-root'

/**
 * Edge function as Netlify loads it.
 */
interface EdgeFunction {
  /**
   * Handler of the requests.
   */
  default(
    request: Request,
    context: { next(): Promise<Response> },
  ): Promise<Response>

  /**
   * Configuration that Netlify reads from the file.
   */
  config: unknown
}

/**
 * Directory of the functions that the tests wrote. It is inside the repository,
 * which Git ignores, so Vitest compiles their TypeScript.
 */
let directory = path.resolve(import.meta.dirname, '../../../.moopress/test')

/**
 * Directories that the tests made.
 */
let made: string[] = []

/**
 * Writes the edge function of a site and loads it.
 *
 * @param redirectedHosts - Hosts that redirect to the site.
 * @returns Code and module of the function.
 */
async function load(
  redirectedHosts: string[],
): Promise<{ module: EdgeFunction; code: string }> {
  let source = await readFile(
    path.join(getAppDirectory(), 'netlify', 'negotiate-markdown.ts'),
    'utf8',
  )
  await mkdir(directory, { recursive: true })
  let parent = await mkdtemp(path.join(directory, 'edge-function-'))
  made.push(parent)
  let file = path.join(parent, 'moopress-markdown-negotiation.ts')
  let code = getEdgeFunction({
    generator: 'moopress@1.2.3',
    redirectedHosts,
    source,
  })
  await writeFile(file, code)
  let module = (await import(pathToFileURL(file).href)) as EdgeFunction
  return { module, code }
}

describe('getEdgeFunction', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  afterAll(async () => {
    await Promise.all(
      made.map(parent => rm(parent, { recursive: true, force: true })),
    )
  })

  it('writes a function that answers requests for Markdown', async () => {
    let { module, code } = await load(['plugin.netlify.app'])
    let fetched: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((target: URL) => {
        fetched.push(target.href)
        return Promise.resolve(
          new Response('# React', {
            headers: { 'content-type': 'text/markdown' },
          }),
        )
      }),
    )
    let next = vi.fn(() => Promise.resolve(new Response('<html>')))

    let response = await module.default(
      new Request('https://react.mootant.org/', {
        headers: { accept: 'text/markdown' },
      }),
      { next },
    )
    let redirected = await module.default(
      new Request('https://plugin.netlify.app/', {
        headers: { accept: 'text/markdown' },
      }),
      { next },
    )

    await expect(response.text()).resolves.toBe('# React')
    await expect(redirected.text()).resolves.toBe('<html>')
    expect(fetched).toStrictEqual(['https://react.mootant.org/index.md'])
    expect(module.config).toStrictEqual({
      header: {
        accept: '[Tt][Ee][Xx][Tt]/[Mm][Aa][Rr][Kk][Dd][Oo][Ww][Nn]',
      },
      name: 'Markdown negotiation',
      excludedPath: ['/_astro/*'],
      generator: 'moopress@1.2.3',
      method: 'GET',
      path: '/*',
    })
    expect(code).toMatch(/^\/\* Moopress writes this file in every build/u)
  })

  it('writes the configuration as a literal, which Netlify reads from the file', async () => {
    let { code } = await load([])

    expect(code).toContain(
      'const SETTINGS: NegotiationSettings = {\n  "redirectedHosts": [],\n  "base": "/"\n}\n',
    )
    expect(code.slice(code.indexOf('export const config'))).toBe(
      [
        'export const config = {',
        '  "header": {',
        '    "accept": "[Tt][Ee][Xx][Tt]/[Mm][Aa][Rr][Kk][Dd][Oo][Ww][Nn]"',
        '  },',
        '  "name": "Markdown negotiation",',
        '  "excludedPath": [',
        '    "/_astro/*"',
        '  ],',
        '  "generator": "moopress@1.2.3",',
        '  "method": "GET",',
        '  "path": "/*"',
        '}',
        '',
      ].join('\n'),
    )
  })
})
