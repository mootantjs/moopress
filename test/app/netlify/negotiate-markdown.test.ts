import { afterEach, describe, expect, it, vi } from 'vitest'

import type { NegotiationSettings } from '../../../app/netlify/negotiate-markdown'

import { negotiateMarkdown } from '../../../app/netlify/negotiate-markdown'

/**
 * Settings of a site at the root of its host.
 */
const ROOT: NegotiationSettings = { redirectedHosts: [], base: '/' }

/**
 * Answers a request through the function, with the files of a site.
 *
 * @param url - Address of the request.
 * @param options - Request and the site.
 * @param options.headers - Headers of the request.
 * @param options.settings - Settings of the site.
 * @param options.files - Response of the site for each path that fetch gets.
 * @param options.page - Response of the site for the request itself.
 * @returns Response and the requests that the function made.
 */
async function negotiate(
  url: string,
  {
    settings = ROOT,
    headers = {},
    files = {},
    page,
  }: {
    files?: Record<string, () => Response>
    headers?: Record<string, string>
    settings?: NegotiationSettings
    page?(): Response
  },
): Promise<{
  fetched: { headers: Headers; method: string; path: string }[]
  response: Response
  next: number
}> {
  let fetched: { headers: Headers; method: string; path: string }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn((target: URL, init: { headers: Headers; method: string }) => {
      fetched.push({
        headers: init.headers,
        path: target.pathname,
        method: init.method,
      })
      return Promise.resolve(
        files[target.pathname]?.() ?? respond('Not found', { status: 404 }),
      )
    }),
  )
  let next = 0
  let response = await negotiateMarkdown(
    new Request(url, { headers }),
    {
      next: () => {
        next += 1
        return Promise.resolve(page?.() ?? respond('<html>'))
      },
    },
    settings,
  )
  return { response, fetched, next }
}

/**
 * Makes a response with Markdown, as a static host sends a `.md` file.
 *
 * @param body - Markdown of the file.
 * @returns The response.
 */
function respondMarkdown(body: string): Response {
  return respond(body, {
    headers: {
      'content-type': 'text/markdown; charset=UTF-8',
      'x-robots-tag': 'noindex',
      'content-encoding': 'br',
      'content-length': '1',
    },
  })
}

/**
 * Makes a response of the site.
 *
 * @param body - Body of the response.
 * @param init - Status and headers.
 * @returns The response.
 */
function respond(body: string | null, init: ResponseInit = {}): Response {
  return new Response(body, init)
}

describe('negotiateMarkdown', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it.each([
    'text/html,application/xhtml+xml,*/*;q=0.8',
    'text/html, text/markdown;q=0.5',
    'text/markdown;q=0, */*',
    'text/markdown;q=oops',
    'image/png',
    '',
  ])('passes a request with Accept %o to the site', async accept => {
    let { response, fetched, next } = await negotiate('https://a.org/x', {
      headers: { accept },
    })

    expect(next).toBe(1)
    expect(fetched).toStrictEqual([])
    await expect(response.text()).resolves.toBe('<html>')
  })

  it('passes a request without Accept to the site', async () => {
    let { fetched, next } = await negotiate('https://a.org/x', {})

    expect([next, fetched]).toStrictEqual([1, []])
  })

  it('answers the home page with index.md, varying by Accept', async () => {
    let { response, fetched, next } = await negotiate('https://a.org/', {
      headers: { accept: 'text/markdown, text/html, */*', cookie: 'a=1' },
      files: { '/index.md': () => respondMarkdown('# Home') },
    })

    expect(next).toBe(0)
    expect(fetched.map(({ method, path }) => [path, method])).toStrictEqual([
      ['/index.md', 'GET'],
    ])
    expect(fetched[0]!.headers.get('accept')).toBeNull()
    expect(fetched[0]!.headers.get('cookie')).toBe('a=1')
    expect(response.status).toBe(200)
    expect(Object.fromEntries(response.headers)).toStrictEqual({
      'content-type': 'text/markdown; charset=utf-8',
      'x-robots-tag': 'noindex',
      vary: 'Accept',
    })
    await expect(response.text()).resolves.toBe('# Home')
  })

  it.each([
    ['https://a.org/react/', '# React'],
    ['https://a.org/react', '# React'],
    ['https://a.org/react//', '# React'],
    ['https://a.org/react/mutators/use-id/', '# use-id'],
  ])('finds the Markdown of %s under the base', async (url, body) => {
    let { response } = await negotiate(url, {
      files: {
        '/react/mutators/use-id.md': () => respondMarkdown('# use-id'),
        '/react/index.md': () => respondMarkdown('# React'),
      },
      settings: { redirectedHosts: [], base: '/react/' },
      headers: { accept: 'text/*;q=0.5, text/markdown' },
    })

    await expect(response.text()).resolves.toBe(body)
  })

  it.each([
    ['Accept-Encoding', 'Accept-Encoding, Accept'],
    ['Origin, accept', 'Origin, accept'],
  ])('keeps Vary %o of the Markdown', async (vary, expected) => {
    let { response } = await negotiate('https://a.org/guide', {
      files: {
        '/guide.md': () =>
          respond('# Guide', {
            headers: { 'content-type': 'text/markdown', vary },
          }),
      },
      headers: { accept: 'text/markdown' },
    })

    expect(response.headers.get('vary')).toBe(expected)
  })

  it('confirms the Markdown that the client keeps', async () => {
    let { response, next } = await negotiate('https://a.org/guide', {
      files: { '/guide.md': () => respond(null, { status: 304 }) },
      headers: { accept: 'text/markdown', 'if-none-match': '"1"' },
    })

    expect(next).toBe(0)
    expect(response.status).toBe(304)
    expect(response.headers.get('content-type')).toBe(
      'text/markdown; charset=utf-8',
    )
  })

  it.each(['https://a.org/no-twin', 'https://a.org/llms.txt'])(
    'answers %s, which has no Markdown, with the site',
    async url => {
      let { response, next } = await negotiate(url, {
        files: { '/no-twin.md': () => respond('<html>404') },
        page: () => respond('page', { status: 200 }),
        headers: { accept: 'text/markdown' },
      })

      expect(next).toBe(1)
      await expect(response.text()).resolves.toBe('page')
    },
  )

  it('answers a missing address with 404.md under the base', async () => {
    let { response, fetched } = await negotiate('https://a.org/docs/nope', {
      headers: {
        accept: 'text/markdown',
        'if-none-match': '"1"',
        range: 'bytes=0-1',
      },
      files: { '/docs/404.md': () => respondMarkdown('# Page not found') },
      page: () => respond('<html>404', { status: 404 }),
      settings: { redirectedHosts: [], base: '/docs/' },
    })

    expect(fetched.map(({ path }) => path)).toStrictEqual([
      '/docs/nope.md',
      '/docs/404.md',
    ])
    expect(fetched[1]!.headers.get('if-none-match')).toBeNull()
    expect(fetched[1]!.headers.get('range')).toBeNull()
    expect(response.status).toBe(404)
    await expect(response.text()).resolves.toBe('# Page not found')
  })

  it('keeps the 404 of the site without 404.md', async () => {
    let { response } = await negotiate('https://a.org/nope', {
      page: () => respond('<html>404', { status: 404 }),
      headers: { accept: 'text/markdown' },
    })

    expect(response.status).toBe(404)
    await expect(response.text()).resolves.toBe('<html>404')
  })

  it('passes requests to a host that redirects to the site', async () => {
    let { fetched, next } = await negotiate('https://plugin.netlify.app/', {
      settings: { redirectedHosts: ['plugin.netlify.app'], base: '/' },
      headers: { accept: 'text/markdown' },
    })

    expect([next, fetched]).toStrictEqual([1, []])
  })

  it('passes on the root of the host of a site under a path', async () => {
    let { fetched, next } = await negotiate('https://a.org/', {
      settings: { redirectedHosts: [], base: '/react/' },
      headers: { accept: 'text/markdown' },
    })

    expect([next, fetched]).toStrictEqual([1, []])
  })
})
