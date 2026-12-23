import type { IncomingMessage, ServerResponse } from 'node:http'

import { negotiateMarkdown } from '../../app/netlify/negotiate-markdown'
import { MARKDOWN_ACCEPT } from '../netlify/get-edge-function'
import { getServerOrigin } from './get-server-origin'

/**
 * Accept headers of the requests that the middleware answers: those that run
 * the edge function of a site on Netlify.
 */
const MARKDOWN_REQUEST = new RegExp(MARKDOWN_ACCEPT, 'u')

/**
 * Headers that describe one connection, or a body that fetch has decoded, and
 * do not pass from one request or response to another.
 */
const CONNECTION_HEADERS = new Set([
  'transfer-encoding',
  'proxy-connection',
  'content-encoding',
  'content-length',
  'keep-alive',
  'connection',
  'trailer',
  'upgrade',
  'expect',
  'host',
  'te',
])

/**
 * A request to the development server and what answers it.
 */
interface Exchange {
  /**
   * Passes an error on to the server.
   */
  next(error?: unknown): void

  /**
   * Request to the server.
   */
  request: DevelopmentRequest

  /**
   * Response of the server.
   */
  response: ServerResponse

  /**
   * Address of the request on the server itself.
   */
  address: string

  /**
   * Path the site is served under.
   */
  base: string
}

/**
 * Request to the development server of Vite, whose `connect` keeps the path
 * that came to the server in `originalUrl`.
 */
interface DevelopmentRequest extends IncomingMessage {
  /**
   * Path of the request before any middleware changed it.
   */
  originalUrl?: string
}

/**
 * Middleware of the development server.
 */
type Middleware = (
  request: DevelopmentRequest,
  response: ServerResponse,
  next: (error?: unknown) => void,
) => void

/**
 * Makes the middleware of `moopress dev` that answers a request for Markdown as
 * the edge function of a site on Netlify does: the request names Markdown in
 * its Accept header, and `negotiateMarkdown` answers it. The Markdown and the
 * page come from the server itself, through its address that the request came
 * to, so every request keeps the base of the site.
 *
 * @param base - Path the site is served under.
 * @returns Middleware for the development server of Vite.
 */
export function createMarkdownMiddleware(base: string): Middleware {
  return (request, response, next) => {
    let address = getAddress(request, base)
    if (address === null) {
      next()
      return
    }
    void answer({ response, request, address, base, next })
  }
}

/**
 * Finds the address of a request for Markdown on the server itself. The path
 * keeps the base, which Astro takes off before the middleware runs. It follows
 * the origin of the server as it is, so a path such as `//example.com/docs/`
 * stays on the server.
 *
 * @param request - Request to the server.
 * @param base - Path the site is served under.
 * @returns The address, or null for a request that the edge function on Netlify
 *   would not get: another method, Accept without Markdown, a path outside the
 *   base or a script of the build. A request to an address of the server that a
 *   URL cannot hold, such as a link-local one with a zone, gets null too.
 */
function getAddress(request: DevelopmentRequest, base: string): string | null {
  let path = request.originalUrl ?? request.url ?? ''
  if (
    !['HEAD', 'GET'].includes(request.method ?? '') ||
    !MARKDOWN_REQUEST.test(request.headers.accept ?? '') ||
    !path.startsWith('/')
  ) {
    return null
  }
  let address = URL.parse(`${getServerOrigin(request.socket)}${path}`)
  if (
    address === null ||
    !address.pathname.startsWith(base) ||
    address.pathname.startsWith(`${base}_astro/`)
  ) {
    return null
  }
  return address.href
}

/**
 * Answers a request for Markdown with the response of `negotiateMarkdown`, or
 * passes its error on to the server.
 *
 * @param exchange - Request and response of the server, with the address of the
 *   request on the server itself, the base and the next middleware.
 */
async function answer({
  response,
  request,
  address,
  base,
  next,
}: Exchange): Promise<void> {
  try {
    let original = new Request(address, {
      headers: copyHeaders(request.rawHeaders),
      method: request.method,
    })
    let result = await negotiateMarkdown(
      original,
      { next: () => fetchPage(original) },
      { redirectedHosts: [], base },
    )
    await send(response, result)
  } catch (error) {
    next(error)
  }
}

/**
 * Sends a response of fetch to the client. Its headers take the place of those
 * that the middleware before this one has set, such as `Vary` and the headers
 * of CORS: the response came through the same middleware, so it has them too,
 * and a second `Access-Control-Allow-Origin` would fail the request in a
 * browser. The body is read first, so an error of the body leaves the response
 * to the error page of the server.
 *
 * @param response - Response of the server.
 * @param result - Response to send.
 */
async function send(response: ServerResponse, result: Response): Promise<void> {
  let body = Buffer.from(await result.arrayBuffer())
  response.statusCode = result.status
  for (let [name, value] of result.headers) {
    if (!CONNECTION_HEADERS.has(name)) {
      response.setHeader(
        name,
        name === 'set-cookie' ? result.headers.getSetCookie() : value,
      )
    }
  }
  response.end(body)
}

/**
 * Copies the headers of a request, but not those of its connection, nor the
 * fetch metadata of a browser, such as `Sec-Fetch-Site`. The request has passed
 * the check of Astro for that metadata already, while fetch sends
 * `Sec-Fetch-Mode: cors` to a server on the loopback, which the check refuses
 * for a request from another site.
 *
 * @param rawHeaders - Names and values of the headers, one after another.
 * @returns Headers for a request to the server itself.
 */
function copyHeaders(rawHeaders: readonly string[]): Headers {
  let headers = new Headers()
  for (let index = 0; index < rawHeaders.length; index += 2) {
    let name = rawHeaders[index]!.toLowerCase()
    if (!CONNECTION_HEADERS.has(name) && !name.startsWith('sec-fetch-')) {
      headers.append(name, rawHeaders[index + 1]!)
    }
  }
  return headers
}

/**
 * Asks the server for the page of a request that has no Markdown version. The
 * request goes without Accept, so it does not come to the middleware again, and
 * a redirect goes back to the client as it is.
 *
 * @param request - Request for Markdown.
 * @returns Response of the server.
 */
function fetchPage(request: Request): Promise<Response> {
  let headers = new Headers(request.headers)
  headers.delete('accept')
  return fetch(request.url, {
    method: request.method,
    redirect: 'manual',
    headers,
  })
}
