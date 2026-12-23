import type { AstroInlineConfig } from 'astro'

import { searchForWorkspaceRoot } from 'vite'
import sitemap from '@astrojs/sitemap'
import path from 'node:path'

import type { Project } from '../project/types'

import { getAppDirectory, getPackageRoot } from './get-package-root'
import { vitePluginLocalModules } from './vite-plugin-local-modules'
import { createMarkdownConfig } from './create-markdown-config'
import { toCanonicalPath } from '../project/to-canonical-path'
import { moopressIntegration } from './moopress-integration'
import { vitePluginMoopress } from './vite-plugin-moopress'
import { resolveDependency } from './resolve-dependency'
import { getOrigin } from '../project/get-origin'

/**
 * How Astro runs.
 */
export interface AstroConfigOptions {
  /**
   * Absolute path of the directory that a build writes the site to and that the
   * preview server serves. Default: `.moopress/dist`.
   */
  siteDirectory?: string

  /**
   * Whether the server listens on all addresses, not only on localhost.
   */
  host?: boolean

  /**
   * Whether the server opens the site in the browser.
   */
  open?: boolean

  /**
   * Port of the server.
   */
  port?: number
}

/**
 * Builds the Astro configuration of a project. Astro's root is `.moopress` in
 * the project, which keeps its caches and the built site, while the pages come
 * from the `app` directory of Moopress.
 *
 * @param project - Resolved project.
 * @param options - Server settings.
 * @returns Inline configuration for `build`, `dev` and `preview` of Astro.
 */
export function createAstroConfig(
  project: Project,
  options: AstroConfigOptions = {},
): AstroInlineConfig {
  let app = getAppDirectory()
  let { fathom } = project.analytics
  return {
    vite: {
      server: {
        fs: {
          allow: [
            searchForWorkspaceRoot(project.root),
            /* The pages may lie outside the plugin or behind a link, and Astro
               asks for their images by the real path. */
            toCanonicalPath(project.documentationDirectory),
            getPackageRoot(),
            resolveDependency('@mootant/design'),
            resolveDependency('astro'),
          ],
        },
        /* Astro restarts after a change of this file, which Moopress writes
           right before the first start. A restart that early breaks a server. */
        watch: {
          ignored: [path.join(project.cacheDirectory, 'package.json')],
        },
      },
      plugins: [vitePluginMoopress(project), vitePluginLocalModules()],
      ssr: {
        noExternal: ['@mootant/design'],
      },
      css: {
        transformer: 'lightningcss',
      },
    },
    security: {
      csp: {
        scriptDirective: {
          resources: [
            "'self'",
            ...(fathom === null ? [] : [getOrigin(fathom.script)]),
          ],
        },
        styleDirective: {
          resources: ["'self'", "'unsafe-inline'"],
        },
      },
    },
    integrations: [
      moopressIntegration(project),
      ...(project.site === null ? [] : [sitemap()]),
    ],
    server: {
      port: options.port,
      host: options.host,
      open: options.open,
    },
    outDir: options.siteDirectory ?? path.join(project.cacheDirectory, 'dist'),
    prefetch: {
      defaultStrategy: 'hover',
      prefetchAll: true,
    },
    build: {
      inlineStylesheets: 'always',
      format: 'file',
    },
    cacheDir: path.join(project.cacheDirectory, 'cache'),
    markdown: createMarkdownConfig(project),
    publicDir: path.join(app, 'public'),
    devToolbar: { enabled: false },
    root: project.cacheDirectory,
    site: project.site?.href,
    base: project.base,
    compressHTML: true,
    configFile: false,
    srcDir: app,
  }
}
