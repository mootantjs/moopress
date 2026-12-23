import type { APIRoute } from 'astro'

import data from 'virtual:moopress/data'

import { getRobotsText } from '../utils/get-robots-text'

/**
 * Tells crawlers that they may read the whole site and where its sitemap is.
 * Crawlers read `robots.txt` only at the root of a host, so Moopress adds this
 * route only for a site served there.
 *
 * @returns Response with `robots.txt`.
 */
export const GET: APIRoute = () =>
  new Response(getRobotsText(data.site, data.base), {
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  })
