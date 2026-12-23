import paths from 'virtual:moopress/paths'
import data from 'virtual:moopress/data'

import type { OpenGraphCard } from '../../utils/render-open-graph'

import { getSitePages, getPageLabel } from '../../utils/get-site-pages'
import { renderOpenGraph } from '../../utils/render-open-graph'
import { loadSite } from '../../data/load-site'

interface Path {
  params: {
    path: undefined | string
  }
  props: OpenGraphCard
}

/**
 * Lists the Open Graph images of the site, one next to each page: the home page
 * with the name of the plugin and the description of the site, then every other
 * page with the name of the plugin, the section of the page, its title and its
 * description. A page of a section itself, such as Mutators, has no section on
 * its image, as on mootant.org.
 *
 * @returns Path and text of each image.
 */
export async function getStaticPaths(): Promise<Path[]> {
  let { mutators } = await loadSite()
  let pages = getSitePages({
    contributing: data.contributing !== null,
    changelog: data.changelog !== null,
    description: data.description,
    title: data.title,
    mutators,
  })
  return pages.map(page =>
    page.path === '' ?
      {
        props: { description: page.description, title: page.title, home: true },
        params: { path: undefined },
      }
    : {
        props: {
          label: getPageLabel(page) ?? undefined,
          description: page.description,
          title: page.title,
          site: data.title,
        },
        params: { path: page.path },
      },
  )
}

/**
 * Draws the Open Graph image of a page.
 *
 * @param context - Request context with the text of the image.
 * @param context.props - Text of the image.
 * @returns Response with the PNG image.
 */
export function GET({ props }: Pick<Path, 'props'>): Response {
  return renderOpenGraph(props, paths.fonts)
}
