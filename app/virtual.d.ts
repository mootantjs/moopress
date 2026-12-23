/**
 * Ambient modules cannot import relative paths, so they use import types.
 */
/* eslint-disable typescript/consistent-type-imports */

declare module 'virtual:moopress/data' {
  let data: import('../core/astro/site-data').SiteData
  export default data
}

declare module 'virtual:moopress/paths' {
  let paths: import('../core/astro/site-data').ServerPaths
  export default paths
}

/* eslint-enable typescript/consistent-type-imports */

declare module 'virtual:moopress/plugin' {
  let entry: Record<string, unknown>
  export default entry
}
