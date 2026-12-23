import { preview as startPreview } from 'astro'
import { existsSync } from 'node:fs'
import path from 'node:path'

import type { LoadProjectOptions } from '../project/load-project-options'
import type { ServerOptions, Server } from './server'

import { createAstroConfig } from '../astro/create-astro-config'
import { loadProject } from '../project/load-project'
import { prepareRoot } from '../astro/prepare-root'
import { resolveOptions } from './resolve-options'
import { setEnvironment } from './set-environment'
import { getServerUrl } from './server'

/**
 * Settings of the preview server.
 */
export type PreviewOptions = LoadProjectOptions & ServerOptions

/**
 * Serves the files of the built site from the output directory. It does not
 * replace the host of the site: it applies no `_headers` or `_redirects`, and
 * does not answer a request for `text/markdown` with the Markdown version of
 * the page.
 *
 * @param options - Where the project is, what to override and server settings.
 * @returns The running server.
 * @throws {Error} When the site has not been built.
 */
export async function preview(options: PreviewOptions = {}): Promise<Server> {
  setEnvironment('production')
  let project = await loadProject(resolveOptions(options))
  /* A build that fails leaves the directory without the pages. */
  if (!existsSync(path.join(project.outputDirectory, 'index.html'))) {
    throw new Error(
      `Cannot find the built site in ${path.relative(project.root, project.outputDirectory)}. Run moopress build first.`,
    )
  }
  await prepareRoot(project.cacheDirectory)
  let server = await startPreview(
    createAstroConfig(project, {
      siteDirectory: project.outputDirectory,
      host: options.host,
      open: options.open,
      port: options.port,
    }),
  )
  return {
    url: getServerUrl(server.port, project.base),
    stop: () => server.stop(),
  }
}
