import type { APIRoute } from 'astro'

import data from 'virtual:moopress/data'

import { getGettingStarted } from '../utils/get-getting-started'
import { getSitePages } from '../utils/get-site-pages'
import { getLlmsText } from '../utils/get-llms-text'
import { loadSite } from '../data/load-site'

/**
 * Lists the site for agents in the llms.txt format: what the plugin is and how
 * to install it, then the Markdown of every page by section of the navigation,
 * and other sources last.
 *
 * @returns Response with the list.
 */
export const GET: APIRoute = async () => {
  let { mutators, example, plugin, setup } = await loadSite()
  let text = getLlmsText({
    pages: getSitePages({
      contributing: data.contributing !== null,
      changelog: data.changelog !== null,
      description: data.description,
      title: data.title,
      mutators,
    }),
    guide: getGettingStarted({
      package: data.package,
      title: data.title,
      site: data.site,
      base: data.base,
      mutators,
      example,
      plugin,
      setup,
    }),
    repository: data.repository?.url ?? null,
    description: data.description,
    siteName: data.siteName,
    package: data.package,
    site: data.site,
    base: data.base,
  })
  return new Response(text, {
    headers: { 'content-type': 'text/plain; charset=utf-8' },
  })
}
