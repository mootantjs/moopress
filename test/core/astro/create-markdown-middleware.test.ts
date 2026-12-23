import type { OutgoingHttpHeaders, ServerResponse, Server } from 'node:http'
import type { AddressInfo } from 'node:net'

import { IncomingMessage, createServer, get } from 'node:http'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { text } from 'node:stream/consumers'

import { createMarkdownMiddleware } from '../../../core/astro/create-markdown-middleware'

/**
 * Request that came to the fake site.
 */
interface Visit {
  /**
   * Accept header of the request, or null without one.
   */
  accept: string | null

  /**
   * Cookie header of the request, if it has one.
   */
  cookie?: string

  /**
   * Method of the request.
   */
  method: string

  /**
   * Path of the request with the base.
   */
  path: string
}

/**
 * Response of the fake site to a path.
 */
interface Page {
  /**
   * Headers of the response.
   */
  headers?: Record<string, string[] | string>

  /**
   * Status of the response.
   */
  status?: number

  /**
   * Body of the response.
   */
  body?: string
}

/**
 * Pages of the fake site by their path with the base, as `moopress dev` answers
 * them: `404.md` with the 404 status.
 */
const PAGES: Record<string, Page> = {
  '/docs/guide/getting-started.md': {
    headers: {
      'content-type': 'text/markdown; charset=utf-8',
      'set-cookie': ['a=1', 'b=2'],
    },
    body: '# Getting started',
  },
  '/docs/404.md': {
    headers: { 'content-type': 'text/markdown; charset=utf-8' },
    body: '# Page not found',
    status: 404,
  },
  '/docs/llms.txt': {
    headers: { 'content-type': 'text/plain; charset=utf-8' },
    body: '# llms.txt',
  },
  '/docs/index.md': {
    headers: { 'content-type': 'text/markdown; charset=utf-8' },
    body: '# Docs',
  },
  '/docs/old': {
    headers: { location: '/docs/new' },
    status: 301,
  },
}

/**
 * Request of the server of Vite, whose `connect` keeps the path that came to
 * the server in `originalUrl`.
 */
class ConnectRequest extends IncomingMessage {
  /**
   * Path of the request before any middleware changed it.
   */
  public originalUrl?: string
}

/**
 * Servers that the tests started.
 */
let servers: Server[] = []

/**
 * Starts a server with the middleware in front of a fake site, after what Astro
 * and Vite do before it. A path that ends with `broken.md` closes the
 * connection.
 *
 * @returns Address of the server and the requests that reached the site.
 */
async function start(): Promise<{ visits: Visit[]; origin: string }> {
  let middleware = createMarkdownMiddleware('/docs/')
  let visits: Visit[] = []
  let server = createServer(
    { IncomingMessage: ConnectRequest },
    (request, response) => {
      if (!prepare(request, response)) {
        return
      }
      let path = request.originalUrl!
      middleware(request, response, (error?: unknown) => {
        if (error instanceof Error) {
          response.statusCode = 500
          response.end(error.message)
        } else {
          let visit: Visit = {
            accept: request.headers.accept ?? null,
            method: request.method!,
            path,
          }
          if (request.headers.cookie !== undefined) {
            visit.cookie = request.headers.cookie
          }
          visits.push(visit)
          serve(request, response, path)
        }
      })
    },
  )
  servers.push(server)
  await new Promise<void>(resolve => {
    server.listen(0, '127.0.0.1', resolve)
  })
  let { port } = server.address() as AddressInfo
  return { origin: `http://127.0.0.1:${port}`, visits }
}

/**
 * Does what Astro and Vite do before the middleware. Astro refuses a request
 * from another site that is not a navigation and takes the base off the path,
 * and Vite sets the headers of CORS.
 *
 * @param request - Request to the server.
 * @param response - Response of the server.
 * @returns Whether the request goes on to the middleware.
 */
function prepare(request: ConnectRequest, response: ServerResponse): boolean {
  if (
    request.headers['sec-fetch-site'] === 'cross-site' &&
    request.headers['sec-fetch-mode'] !== 'navigate'
  ) {
    response.statusCode = 403
    response.end('Cross-origin request blocked')
    return false
  }
  let path = request.url!
  request.originalUrl = path
  if (path.startsWith('/docs/')) {
    request.url = path.slice('/docs'.length)
  }
  response.setHeader('vary', 'Origin')
  if (request.headers.origin) {
    response.setHeader('access-control-allow-origin', request.headers.origin)
  }
  return true
}

/**
 * Answers a request as the fake site.
 *
 * @param request - Request to the site.
 * @param response - Response of the site.
 * @param path - Path of the request with the base.
 */
function serve(
  request: IncomingMessage,
  response: ServerResponse,
  path: string,
): void {
  if (path.endsWith('broken.md')) {
    request.socket.destroy()
    return
  }
  let page = PAGES[path] ?? {
    status: path.endsWith('/page') ? 200 : 404,
    headers: { 'content-type': 'text/html' },
    body: `<html>${path}`,
  }
  response.writeHead(page.status ?? 200, page.headers)
  response.end(page.body)
}

/**
 * Sends a GET request with headers that fetch does not send as they are, such
 * as those of the connection and the fetch metadata of a browser.
 *
 * @param url - Address of the request.
 * @param headers - Headers of the request.
 * @returns Status and body of the response.
 */
async function getWith(
  url: string,
  headers: OutgoingHttpHeaders,
): Promise<[undefined | number, string]> {
  let response = await new Promise<IncomingMessage>((resolve, reject) => {
    get(url, { headers }, resolve).on('error', reject)
  })
  return [response.statusCode, await text(response)]
}

/**
 * Calls the middleware with a request that is not one of a server.
 *
 * @param request - Fields of the request.
 * @returns Arguments of the next middleware.
 */
function callWith(request: object): unknown[][] {
  let next = vi.fn<(error?: unknown) => void>()
  createMarkdownMiddleware('/')(
    { headers: { accept: 'text/markdown' }, ...request } as never,
    {} as never,
    next,
  )
  return next.mock.calls
}

describe('createMarkdownMiddleware', () => {
  afterEach(async () => {
    await Promise.all(
      servers.map(
        server =>
          new Promise(resolve => {
            server.close(resolve)
          }),
      ),
    )
    servers = []
  })

  it('answers a request for Markdown with the Markdown of the page', async () => {
    let { origin, visits } = await start()

    let response = await fetch(`${origin}/docs/guide/getting-started`, {
      headers: {
        origin: 'http://localhost:3000',
        accept: 'text/markdown',
        cookie: 'a=1',
      },
    })

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe(
      'text/markdown; charset=utf-8',
    )
    expect(response.headers.get('access-control-allow-origin')).toBe(
      'http://localhost:3000',
    )
    expect(response.headers.get('vary')).toBe('Origin, Accept')
    expect(response.headers.getSetCookie()).toStrictEqual(['a=1', 'b=2'])
    await expect(response.text()).resolves.toBe('# Getting started')
    expect(visits).toStrictEqual([
      {
        path: '/docs/guide/getting-started.md',
        method: 'GET',
        accept: '*/*',
        cookie: 'a=1',
      },
    ])
  })

  it('leaves the headers of the connection out of the requests to the site', async () => {
    let { origin } = await start()

    await expect(
      getWith(`${origin}/docs/guide/getting-started`, {
        'keep-alive': 'timeout=5',
        accept: 'text/markdown',
      }),
    ).resolves.toStrictEqual([200, '# Getting started'])
  })

  it('answers a navigation from another site', async () => {
    let { origin } = await start()

    await expect(
      getWith(`${origin}/docs/guide/getting-started`, {
        'sec-fetch-site': 'cross-site',
        'sec-fetch-mode': 'navigate',
        accept: 'text/markdown',
      }),
    ).resolves.toStrictEqual([200, '# Getting started'])
  })

  it('answers the home page with index.md under the base', async () => {
    let { origin } = await start()

    let response = await fetch(`${origin}/docs/`, {
      headers: { accept: 'text/markdown, text/html' },
    })

    await expect(response.text()).resolves.toBe('# Docs')
  })

  it('answers a missing address with 404.md and the 404 status', async () => {
    let { origin, visits } = await start()

    let response = await fetch(`${origin}/docs/missing`, {
      headers: { accept: 'text/markdown' },
    })

    expect(response.status).toBe(404)
    await expect(response.text()).resolves.toBe('# Page not found')
    expect(visits.map(({ path }) => path)).toStrictEqual([
      '/docs/missing.md',
      '/docs/missing',
      '/docs/404.md',
    ])
  })

  it('answers a file without Markdown with the file', async () => {
    let { origin, visits } = await start()

    let response = await fetch(`${origin}/docs/llms.txt`, {
      headers: { accept: 'text/markdown' },
    })

    expect(response.headers.get('content-type')).toBe(
      'text/plain; charset=utf-8',
    )
    expect(response.headers.get('vary')).toBe('Origin')
    await expect(response.text()).resolves.toBe('# llms.txt')
    expect(visits).toStrictEqual([
      { path: '/docs/llms.txt', method: 'GET', accept: '*/*' },
    ])
  })

  it('sends a redirect of the page back to the client', async () => {
    let { origin } = await start()

    let response = await fetch(`${origin}/docs/old`, {
      headers: { accept: 'text/markdown' },
      redirect: 'manual',
    })

    expect(response.status).toBe(301)
    expect(response.headers.get('location')).toBe('/docs/new')
  })

  it('answers HEAD with the headers of the Markdown', async () => {
    let { origin, visits } = await start()

    let response = await fetch(`${origin}/docs/guide/getting-started`, {
      headers: { accept: 'text/markdown' },
      method: 'HEAD',
    })

    expect(response.headers.get('content-type')).toBe(
      'text/markdown; charset=utf-8',
    )
    await expect(response.text()).resolves.toBe('')
    expect(visits).toStrictEqual([
      { path: '/docs/guide/getting-started.md', method: 'HEAD', accept: '*/*' },
    ])
  })

  it.each([
    ['GET', '/docs/page', 'text/html'],
    ['GET', '/docs/page', '*/*'],
    ['POST', '/docs/page', 'text/markdown'],
    ['GET', '/other/page', 'text/markdown'],
    ['GET', '/docs/_astro/page', 'text/markdown'],
    ['GET', '//moopress.invalid/docs/page', 'text/markdown'],
  ])(
    'passes %s %s with Accept %o to the site',
    async (method, path, accept) => {
      let { origin, visits } = await start()

      let response = await fetch(`${origin}${path}`, {
        headers: { accept },
        method,
      })

      await expect(response.text()).resolves.toBe(`<html>${path}`)
      expect(visits).toStrictEqual([{ accept, method, path }])
    },
  )

  it('passes an error of the server to the next middleware', async () => {
    let { origin } = await start()

    let response = await fetch(`${origin}/docs/broken`, {
      headers: { accept: 'text/markdown' },
    })

    expect(response.status).toBe(500)
    await expect(response.text()).resolves.toContain('fetch failed')
  })

  it.each([
    ['without Accept', { method: 'GET', url: '/guide', headers: {} }],
    ['without a method', { url: '/guide' }],
    ['without an address', { method: 'GET' }],
    [
      'with an address of another host',
      { originalUrl: 'http://a.org/guide', method: 'GET' },
    ],
    ['with a relative address', { method: 'GET', url: 'guide' }],
    [
      'to a link-local address with a zone, which a URL cannot hold',
      {
        socket: { localAddress: 'fe80::1%lo0', localPort: 4321 },
        method: 'GET',
        url: '/guide',
      },
    ],
  ])('passes a request %s to the site', (_, request) => {
    expect(callWith(request)).toStrictEqual([[]])
  })
})
