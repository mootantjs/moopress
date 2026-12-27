import type { SearchSection } from '@mootant/design'
import type { CollectionEntry } from 'astro:content'
import type { APIRoute } from 'astro'

import { getEntry, render } from 'astro:content'
import data from 'virtual:moopress/data'

import { getGettingStarted } from '../utils/get-getting-started'
import { getSitePages, PAGES } from '../utils/get-site-pages'
import { getSearchIndex } from '../utils/get-search-index'
import { loadSite } from '../data/load-site'

/**
 * Builds the index that the search of the site loads: every section of Getting
 * started, of the page of each mutator and of the community pages, as the
 * `rehypeSearchSections` plugin splits them, and the lead of the Mutators page.
 * The titles above the headings of a page are its section of the navigation and
 * its title.
 *
 * @returns JSON array of search documents.
 */
export const GET: APIRoute = async () => {
  let { mutators, example, plugin, setup } = await loadSite()
  let guide = getGettingStarted({
    package: data.package,
    title: data.title,
    site: data.site,
    base: data.base,
    mutators,
    example,
    plugin,
    setup,
  })
  let sections = new Map<string, SearchSection[]>([
    [PAGES.gettingStarted.path, guide.searchSections],
    ...(await Promise.all(
      mutators.map(
        async ({ mutator, entry }) =>
          [
            `${PAGES.mutators.path}/${mutator.name}`,
            await readSections(entry),
          ] as const,
      ),
    )),
  ])
  let contributing =
    data.contributing === null ?
      undefined
    : await getEntry('contributing', 'contributing')
  if (contributing) {
    sections.set(PAGES.contributing.path, await readSections(contributing))
  }
  let changelog =
    data.changelog === null ?
      undefined
    : await getEntry('changelog', 'changelog')
  if (changelog) {
    sections.set(PAGES.changelog.path, await readSections(changelog))
  }
  let pages = getSitePages({
    contributing: data.contributing !== null,
    changelog: data.changelog !== null,
    description: data.description,
    title: data.title,
    mutators,
  })
  return Response.json(getSearchIndex({ base: data.base, sections, pages }))
}

/**
 * Reads the sections of a page of a collection that the `rehypeSearchSections`
 * plugin adds to the frontmatter of its rendered Markdown.
 *
 * @param entry - Page of a mutator, the contributing guide or the changelog.
 * @returns Sections of the page, in its order.
 */
async function readSections(
  entry:
    | CollectionEntry<'contributing'>
    | CollectionEntry<'changelog'>
    | CollectionEntry<'mutators'>,
): Promise<SearchSection[]> {
  let { remarkPluginFrontmatter } = await render(entry)
  return remarkPluginFrontmatter['searchSections'] as SearchSection[]
}
