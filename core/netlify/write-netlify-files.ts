import { writeFile, readFile, readdir, rename, mkdir } from 'node:fs/promises'
import path from 'node:path'

import type { Project } from '../project/types'

import { getAppDirectory } from '../astro/get-package-root'
import { readOwnPackage } from '../astro/read-own-package'
import { getRedirectsFile } from './get-redirects-file'
import { getEdgeFunction } from './get-edge-function'
import { getHeadersFile } from './get-headers-file'
import { getOrigin } from '../project/get-origin'

/**
 * Path of the edge function from the project root. Netlify bundles the edge
 * functions of `.netlify/v1/edge-functions`, which its Frameworks API leaves to
 * the tools that build a site.
 */
export const EDGE_FUNCTION = path.join(
  '.netlify',
  'v1',
  'edge-functions',
  'moopress-markdown-negotiation.ts',
)

/**
 * Name in the generator of the edge function, which the version follows. It
 * tells the file of Moopress from a file that somebody else put in its place.
 */
export const GENERATOR = 'moopress@'

/**
 * Writes the files that Netlify reads: `_headers` and `_redirects` into the
 * built site, and the edge function that answers requests for Markdown into the
 * project. On Netlify, a build knows the name of the site, so requests to its
 * address on Netlify go to the address of the site. A site under a path is
 * shown by a proxy of its host, which reaches it at that address, so its
 * requests stay there.
 *
 * @param project - Resolved project.
 * @param siteDirectory - Directory of the built site.
 */
export async function writeNetlifyFiles(
  project: Project,
  siteDirectory: string,
): Promise<void> {
  let app = getAppDirectory()
  let redirectedHosts = getRedirectedHosts(project)
  let { fathom } = project.analytics
  let { site, base } = project
  let files = await readdir(path.join(app, 'public'))
  await writeFile(
    path.join(siteDirectory, '_headers'),
    getHeadersFile({
      /* `.nojekyll` is there only for GitHub Pages. */
      icons: files.filter(file => !file.startsWith('.')).toSorted(),
      fathom: fathom && getOrigin(fathom.script),
      host: site?.host ?? null,
      base,
    }),
  )
  await writeFile(
    path.join(siteDirectory, '_redirects'),
    getRedirectsFile({
      site: site?.href ?? null,
      redirectedHosts,
      base,
    }),
  )
  let source = await readFile(
    path.join(app, 'netlify', 'negotiate-markdown.ts'),
    'utf8',
  )
  await writeReplacing(
    path.join(project.root, EDGE_FUNCTION),
    getEdgeFunction({
      generator: `${GENERATOR}${readOwnPackage().version}`,
      redirectedHosts,
      source,
    }),
  )
}

/**
 * Writes a file through a temporary file next to it, so the new file replaces a
 * link in its place instead of the file the link leads to.
 *
 * @param file - Absolute path of the file.
 * @param content - Text of the file.
 */
async function writeReplacing(file: string, content: string): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true })
  let temporary = `${file}.${process.pid}.tmp`
  await writeFile(temporary, content)
  await rename(temporary, file)
}

/**
 * Lists the hosts that serve the same files as the site: its address on
 * Netlify, which a build on Netlify knows from `SITE_NAME`.
 *
 * @param project - Resolved project.
 * @returns The address of the site on Netlify, unless it is the site itself or
 *   the site is under a path.
 */
function getRedirectedHosts({ site, base }: Project): string[] {
  let name = process.env['SITE_NAME']
  if (!name || site === null || base !== '/') {
    return []
  }
  let host = `${name}.netlify.app`
  return host === site.host ? [] : [host]
}
