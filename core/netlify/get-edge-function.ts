import type { NegotiationSettings } from '../../app/netlify/negotiate-markdown'

/**
 * Pattern of the Accept header of the requests that run the function: those
 * that name Markdown. Media types ignore case, and Netlify keeps no flags of
 * the pattern, so it lists both cases of each letter, as the edge function of
 * mootant.org does. `moopress dev` runs the function for the same requests.
 */
export const MARKDOWN_ACCEPT =
  '[Tt][Ee][Xx][Tt]/[Mm][Aa][Rr][Kk][Dd][Oo][Ww][Nn]'

/**
 * What the edge function of a site depends on.
 */
interface EdgeFunctionInput {
  /**
   * Hosts that `_redirects` sends to the address of the site.
   */
  redirectedHosts: readonly string[]

  /**
   * Name and version of Moopress, such as `moopress@1.0.0`, which Netlify shows
   * next to the function.
   */
  generator: string

  /**
   * Code of `app/netlify/negotiate-markdown.ts`.
   */
  source: string
}

/**
 * Writes the edge function that answers a request for Markdown with the
 * Markdown version of the page: the code of `negotiateMarkdown`, the settings
 * of the site, and the configuration that Netlify reads from the file. The
 * configuration runs the function only for requests that name Markdown in the
 * Accept header, so browsers get the static files directly. The header pattern
 * is a coarse filter: it also matches a header that ranks Markdown below HTML.
 * HEAD requests get the Markdown headers through the GET route: the manifest of
 * edge functions rejects HEAD as a method. Paths are those of the Netlify site,
 * which serves the built site at its root, so the base of the function is `/`.
 *
 * @param input - Code, redirected hosts and generator.
 * @returns Code of the edge function, in TypeScript.
 */
export function getEdgeFunction(input: EdgeFunctionInput): string {
  let settings: NegotiationSettings = {
    redirectedHosts: input.redirectedHosts,
    base: '/',
  }
  let config = {
    header: { accept: MARKDOWN_ACCEPT },
    name: 'Markdown negotiation',
    excludedPath: ['/_astro/*'],
    generator: input.generator,
    method: 'GET',
    path: '/*',
  }
  return [
    '/* Moopress writes this file in every build of a site for Netlify. Changes to',
    '   it are lost. */',
    '',
    input.source.trimEnd(),
    '',
    `const SETTINGS: NegotiationSettings = ${JSON.stringify(settings, null, 2)}`,
    '',
    'export default (request: Request, context: Context): Promise<Response> =>',
    '  negotiateMarkdown(request, context, SETTINGS)',
    '',
    `export const config = ${JSON.stringify(config, null, 2)}`,
    '',
  ].join('\n')
}
