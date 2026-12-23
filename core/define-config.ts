import type { MoopressConfig } from './config/types'

/**
 * Declares the configuration of a site with type checking and editor hints.
 *
 * @example
 *
 * ```ts
 * import { defineConfig } from 'moopress'
 *
 * export default defineConfig({
 *   analytics: {
 *     fathom: { site: 'ABCDEFG' },
 *   },
 * })
 * ```
 *
 * @param config - Configuration of the site.
 * @returns The same configuration.
 */
export function defineConfig(config: MoopressConfig): MoopressConfig {
  return config
}
