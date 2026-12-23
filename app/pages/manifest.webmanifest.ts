import type { APIRoute } from 'astro'

import data from 'virtual:moopress/data'

import { getManifest } from '../utils/get-manifest'

/**
 * Serves the web app manifest of the site, which browsers read for its name,
 * colors and icons.
 *
 * @returns Response with the manifest.
 */
export const GET: APIRoute = () =>
  new Response(
    getManifest({
      description: data.description,
      siteName: data.siteName,
      title: data.title,
      base: data.base,
    }),
    { headers: { 'content-type': 'application/manifest+json; charset=utf-8' } },
  )
