import type * as Astro from 'astro'

import { vi } from 'vitest'

/**
 * Runs the real build of Astro without its log of progress, which would bury
 * the results of the tests. Warnings and errors still show. The test file mocks
 * `astro` with `{ spy: true }` and gives its `build` this implementation.
 *
 * @param config - Configuration of the build.
 */
export async function buildQuietly(
  config: Astro.AstroInlineConfig,
): Promise<void> {
  let astro = await vi.importActual<typeof Astro>('astro')
  await astro.build({ ...config, logLevel: 'warn' })
}
