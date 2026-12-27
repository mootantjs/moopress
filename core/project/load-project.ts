import path from 'node:path'

import type { PackageInfo, Project, License, Author } from './types'
import type { LoadProjectOptions } from './load-project-options'
import type { Config } from '../config/types'

import {
  CONTRIBUTING_NAMES,
  CHANGELOG_NAMES,
  findProjectFile,
  LICENSE_NAMES,
} from './find-project-file'
import { checkOutputDirectory, isInside } from './check-output-directory'
import { getSocialLinks, getAccounts } from './get-social-links'
import { checkPublishedFiles } from './check-published-files'
import { getAuthorName, parseAuthor } from './parse-author'
import { toCanonicalPath } from './to-canonical-path'
import { getSiteName, getTitle } from './get-title'
import { loadConfig } from '../config/load-config'
import { isName } from '../../app/utils/is-name'
import { getRepository } from './get-repository'
import { getNamespace } from './get-namespace'
import { resolveEntry } from './resolve-entry'
import { resolveSite } from './resolve-site'
import { readPackage } from './read-package'

/**
 * Default address of the Fathom script.
 */
const FATHOM_SCRIPT = 'https://cdn.usefathom.com/script.js'

/**
 * Reads the configuration and `package.json` of a plugin and resolves every
 * setting of its site.
 *
 * @param options - Where to find the project and what to override.
 * @returns The resolved project.
 * @throws {Error} When a setting is invalid or a required file is missing.
 */
export async function loadProject(
  options: LoadProjectOptions = {},
): Promise<Project> {
  /* The real path, so a root that goes through a link is the same directory
     as the dependencies that Moopress compares it with. */
  let root = toCanonicalPath(options.root ?? '.')
  let { config, file } = await loadConfig(root, options.config)
  let source = file === null ? 'moopress.config.ts' : path.basename(file)
  let packageInfo = await readPackage(root)

  let namespace = config.plugin?.namespace ?? getNamespace(packageInfo.name)
  if (namespace !== null && !isName(namespace)) {
    throw new Error(
      `${source}: plugin.namespace must be lowercase letters and digits joined by hyphens, such as react, not ${namespace}.`,
    )
  }

  let { base, site } = resolveSite({
    homepage: packageInfo.homepage,
    base: config.base,
    site: config.site,
    source,
  })

  let documentationDirectory = path.resolve(root, config.docs ?? 'docs')
  /* The real path, since `.moopress` may be a link, and the packages that
     Moopress links there are found from the real place of a file. */
  let cacheDirectory = toCanonicalPath(path.join(root, '.moopress'))
  let outputDirectory =
    options.outDir === undefined ?
      path.resolve(root, config.outDir ?? '.moopress/dist')
    : path.resolve(options.outDir)
  checkOutputDirectory(outputDirectory, {
    documentationDirectory,
    cacheDirectory,
    root,
  })
  checkPublishedFiles(outputDirectory, root, packageInfo.manifest)

  let description = config.description ?? packageInfo.description
  if (description === null) {
    throw new Error(
      `Describe the plugin in description of package.json or of ${source}.`,
    )
  }

  let title = config.title ?? getTitle(namespace, packageInfo.name)
  let { fathom } = config.analytics ?? {}

  return {
    analytics: {
      fathom:
        fathom === undefined ? null : (
          {
            script: fathom.script ?? FATHOM_SCRIPT,
            canonical: fathom.canonical ?? true,
            honorDnt: fathom.honorDnt ?? false,
            events: fathom.events ?? true,
            auto: fathom.auto ?? true,
            site: fathom.site,
          }
        ),
    },
    repository:
      config.repository === false ?
        null
      : getRepository({
          field: packageInfo.repository,
          configured: config.repository,
          branch: config.branch,
          source,
        }),
    plugin: {
      featuredMutator: config.plugin?.featuredMutator ?? null,
      export: config.plugin?.export ?? null,
      namespace,
    },
    pluginEntry: resolveEntry({
      manifest: packageInfo.manifest,
      entry: config.plugin?.entry,
      source,
      root,
    }),
    contributingFile: await findProjectFile(root, CONTRIBUTING_NAMES),
    changelogFile: await findProjectFile(root, CHANGELOG_NAMES),
    accounts: getAccounts(config.socialLinks, packageInfo.name),
    license: await resolveLicense(root, packageInfo),
    socialLinks: getSocialLinks(config.socialLinks),
    author: resolveAuthor(config, packageInfo),
    hosting: config.hosting ?? getBuildHost(),
    banner: config.banner ?? null,
    slogan: config.slogan ?? null,
    siteName: getSiteName(title),
    documentationDirectory,
    package: packageInfo,
    configFile: file,
    outputDirectory,
    cacheDirectory,
    description,
    title,
    root,
    site,
    base,
  }
}

/**
 * Finds the author for the copyright line.
 *
 * @param config - Configuration of the project.
 * @param packageInfo - Facts from `package.json`.
 * @returns `author` of the configuration, else of `package.json`, or null.
 */
function resolveAuthor(
  config: Config,
  packageInfo: PackageInfo,
): Author | null {
  let configured = config.author
  if (configured === undefined) {
    return packageInfo.author
  }
  if (configured === false) {
    return null
  }
  let { url = null, name } =
    typeof configured === 'string' ?
      parseAuthor(configured)
    : { name: getAuthorName(configured.name), url: configured.url }
  /* The check of the configuration refuses an author without a name. */
  return { name: name!, url }
}

/**
 * Finds the file that `SEE LICENSE IN <file>` names, in any letter case.
 *
 * @param root - Project directory.
 * @param name - Path of the file relative to the project.
 * @returns Absolute path of the file, or null when it is missing or lies
 *   outside the project.
 */
async function findLicenseFile(
  root: string,
  name: string,
): Promise<string | null> {
  let file = path.resolve(root, name)
  if (!isInside(file, root)) {
    return null
  }
  try {
    return await findProjectFile(path.dirname(file), [
      path.basename(file).toLowerCase(),
    ])
  } catch {
    /* The directory of the file does not exist. */
    return null
  }
}

/**
 * Finds the license of a project and the file with its text.
 *
 * @param root - Project directory.
 * @param packageInfo - Facts from `package.json`.
 * @returns The license, or null when `package.json` names none.
 */
async function resolveLicense(
  root: string,
  packageInfo: PackageInfo,
): Promise<License | null> {
  let { license } = packageInfo
  if (license === null) {
    return null
  }
  return {
    file:
      license.file === null ?
        await findProjectFile(root, LICENSE_NAMES)
      : await findLicenseFile(root, license.file),
    expression: license.expression,
  }
}

/**
 * Finds the host that runs the build. Netlify sets `NETLIFY` to `true` in its
 * builds.
 *
 * @returns `netlify` in a build on Netlify, else null.
 */
function getBuildHost(): 'netlify' | null {
  return process.env['NETLIFY'] === 'true' ? 'netlify' : null
}
