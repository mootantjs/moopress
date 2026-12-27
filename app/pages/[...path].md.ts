import type { APIRoute } from 'astro'

import paths from 'virtual:moopress/paths'
import data from 'virtual:moopress/data'
import { getEntry } from 'astro:content'
import path from 'node:path'

import { markdownLinkOptions } from '../data/markdown-link-options'
import { getMarkdownPages } from '../utils/get-markdown-pages'
import { rewriteLinks } from '../utils/rewrite-links'
import { loadSite } from '../data/load-site'

interface Props {
  /**
   * Markdown of the page.
   */
  markdown: string

  /**
   * Status of the response, 404 for the page of missing addresses.
   */
  status: number
}

/**
 * Lists the Markdown versions of the pages for agents: `index.md` for the home
 * page, the address of every other page with `.md` at the end and `404.md` for
 * missing addresses. The community pages exist only when the project has their
 * files.
 *
 * @returns Path and Markdown of each page.
 */
export async function getStaticPaths(): Promise<
  {
    params: { path: string }
    props: Props
  }[]
> {
  let { mutators, example, plugin, setup } = await loadSite()
  let pages = getMarkdownPages({
    mutators: mutators.map(({ mutator, entry }) => ({
      entry: {
        ...entry,
        body: rewriteLinks(
          entry.body ?? '',
          path.join(paths.docs, `${mutator.name}.md`),
          markdownLinkOptions,
        ),
      },
      mutator,
    })),
    contributing: await readProjectFile('contributing'),
    changelog: await readProjectFile('changelog'),
    repository: data.repository?.url ?? null,
    description: data.description,
    siteName: data.siteName,
    package: data.package,
    title: data.title,
    site: data.site,
    base: data.base,
    example,
    plugin,
    setup,
  })
  return pages.map(page => ({
    props: { markdown: page.markdown, status: page.status },
    params: { path: page.path },
  }))
}

/**
 * Answers with the Markdown of a page.
 *
 * @param context - Request context with the page.
 * @param context.props - Page to answer with.
 * @returns Response with the Markdown.
 */
export const GET: APIRoute<Props> = ({ props }) =>
  new Response(props.markdown, {
    headers: { 'content-type': 'text/markdown; charset=utf-8' },
    status: props.status,
  })

/**
 * Reads a file of the project that a community page shows, with the links of
 * the Markdown versions.
 *
 * @param file - Collection of the file, which is also the id of its entry.
 * @returns Text of the file, or null when the project has none.
 * @throws {Error} When the collection has no entry, as after the file was
 *   removed while the server runs.
 */
async function readProjectFile(
  file: 'contributing' | 'changelog',
): Promise<string | null> {
  let source = paths[file]
  if (source === null) {
    return null
  }
  let entry =
    file === 'changelog' ?
      await getEntry('changelog', 'changelog')
    : await getEntry('contributing', 'contributing')
  if (!entry) {
    let names = { contributing: 'contributing guide', changelog: 'changelog' }
    throw new Error(`The ${names[file]} is missing.`)
  }
  return rewriteLinks(entry.body ?? '', source, markdownLinkOptions)
}
