import { fileURLToPath } from 'node:url'

import { createAstroConfig } from './core/astro/create-astro-config'
import { loadProject } from './core/project/load-project'

/**
 * Playground for the development of Moopress: `pnpm start` serves the site of
 * the example plugin from the sources of `app`, and `astro check` checks them.
 */
let project = await loadProject({
  root: fileURLToPath(new URL('test/fixtures/plugin/', import.meta.url)),
})
let { configFile, root, ...config } = createAstroConfig(project)

export default config
