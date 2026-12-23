import type {
  SocialLinksOptions,
  PreviewOptions,
  DevelopOptions,
  MoopressConfig,
  AuthorOptions,
  FathomOptions,
  BuildOptions,
  BuildResult,
  Server,
} from 'moopress'

import { defineConfig, develop, preview, build } from 'moopress'

/*
 * Uses the types of the installed package as a plugin in TypeScript does. The
 * Smoke / pnpm job checks this file with `tsc` and without `skipLibCheck`, so
 * a type that the package exports but does not ship fails the job, and so does
 * a type that turns into `any`.
 */

/**
 * Everything that the package exports, by name.
 */
interface Exports {
  /**
   * Links of the site.
   */
  SocialLinksOptions: SocialLinksOptions

  /**
   * Function that types a configuration in an editor.
   */
  defineConfig: typeof defineConfig

  /**
   * Options of the server of a built site.
   */
  PreviewOptions: PreviewOptions

  /**
   * Options of the development server.
   */
  DevelopOptions: DevelopOptions

  /**
   * Configuration of a plugin.
   */
  MoopressConfig: MoopressConfig

  /**
   * Author of a plugin.
   */
  AuthorOptions: AuthorOptions

  /**
   * Settings of Fathom Analytics.
   */
  FathomOptions: FathomOptions

  /**
   * Options of a build.
   */
  BuildOptions: BuildOptions

  /**
   * Function that serves a built site.
   */
  preview: typeof preview

  /**
   * Function that starts the development server.
   */
  develop: typeof develop

  /**
   * What a build returns.
   */
  BuildResult: BuildResult

  /**
   * Function that builds a site.
   */
  build: typeof build

  /**
   * Server that runs.
   */
  Server: Server
}

/**
 * Names of the exports that turned into `any`, the only type that has both 0
 * and 1.
 */
type Lost = {
  [Name in keyof Exports]: 0 extends Exports[Name] & 1 ? Name : never
}[keyof Exports]

/* When a type is lost, the error of the compiler names it. */
let lost: [Lost] extends [never] ? [] : Lost = []

let author: AuthorOptions = { url: 'https://example.com', name: 'Example' }
let fathom: FathomOptions = { site: 'SMOKE' }
let socialLinks: SocialLinksOptions = { github: 'https://github.com/mootantjs' }
let config: MoopressConfig = defineConfig({
  analytics: { fathom },
  socialLinks,
  author,
})

let buildOptions: BuildOptions = { config: 'moopress.config.ts', root: '.' }
let developOptions: DevelopOptions = { port: 4321, open: false }
let previewOptions: PreviewOptions = { outDir: 'site', host: true }

// @ts-expect-error The root is a path.
let wrongRoot: BuildOptions = { root: 1 }
// @ts-expect-error The configuration has no such option.
let wrongOption: MoopressConfig = { theme: 'dark' }
// @ts-expect-error The development server writes no site.
let wrongDirectory: DevelopOptions = { outDir: 'site' }

/**
 * Runs each command of the package with its options. The check only compiles
 * this function and never calls it.
 *
 * @returns Where the build wrote the site.
 */
async function run(): Promise<string> {
  let [result, server, previewServer]: [BuildResult, Server, Server] =
    await Promise.all([
      build(buildOptions),
      develop(developOptions),
      preview(previewOptions),
    ])
  await Promise.all([server.stop(), previewServer.stop()])
  return result.outDir
}

export { wrongDirectory, wrongOption, wrongRoot, config, lost, run }
