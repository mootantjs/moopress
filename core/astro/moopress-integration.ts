import type { AstroIntegration } from 'astro'

import { fileURLToPath } from 'node:url'
import path from 'node:path'

import type { Project } from '../project/types'

import { createMarkdownMiddleware } from './create-markdown-middleware'
import { removeEdgeFunction } from '../netlify/remove-edge-function'
import { writeNetlifyFiles } from '../netlify/write-netlify-files'
import { getAppDirectory } from './get-package-root'

/**
 * Adds what only some sites have: `robots.txt`, which crawlers read only at the
 * root of a host, so a site served under a path has none, and the files of the
 * host of the site, which the build writes once Astro has built the site. A
 * build for another host removes the edge function of an earlier build for
 * Netlify, since that file is outside the site and would go out with it. The
 * development server answers requests for Markdown as the edge function of a
 * site on Netlify does.
 *
 * @param project - Resolved project.
 * @returns The Astro integration.
 */
export function moopressIntegration(project: Project): AstroIntegration {
  return {
    hooks: {
      'astro:config:setup': ({ injectRoute }) => {
        if (project.base === '/') {
          injectRoute({
            entrypoint: path.join(getAppDirectory(), 'routes', 'robots.txt.ts'),
            pattern: '/robots.txt',
          })
        }
      },
      'astro:build:done': async ({ dir }) => {
        if (project.hosting === 'netlify') {
          await writeNetlifyFiles(project, fileURLToPath(dir))
        } else {
          await removeEdgeFunction(project.root)
        }
      },
      'astro:server:setup': ({ server }) => {
        server.middlewares.use(createMarkdownMiddleware(project.base))
      },
    },
    name: 'moopress',
  }
}
