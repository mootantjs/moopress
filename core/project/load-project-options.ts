/**
 * Where to find a project and what to override. The commands take these
 * options, so the types of the package include this module, but not the project
 * itself.
 */
export interface LoadProjectOptions {
  /**
   * Configuration file, relative to the current directory. Default:
   * `moopress.config.{ts,mts,js,mjs}` in the root.
   */
  config?: string

  /**
   * Output directory, relative to the current directory. Overrides `outDir` of
   * the configuration.
   */
  outDir?: string

  /**
   * Project directory. Default: the current directory.
   */
  root?: string
}
