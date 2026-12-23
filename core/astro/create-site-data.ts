import path from 'node:path'

import type { Repository, Project } from '../project/types'
import type { ServerPaths, SiteData } from './site-data'

import { encodePath } from '../../app/utils/encode-path'
import { resolveDependency } from './resolve-dependency'

/**
 * Collects what the pages show about the site.
 *
 * @param project - Resolved project.
 * @returns Data for `virtual:moopress/data`.
 */
export function createSiteData(project: Project): SiteData {
  let repository = project.repository && getRepositoryUrls(project.repository)
  let { license } = project
  return {
    package: {
      peerDependencies: project.package.peerDependencies,
      optionalPeers: project.package.optionalPeers,
      private: project.package.private,
      version: project.package.version,
      name: project.package.name,
    },
    license: license && {
      url:
        repository && license.file ?
          `${repository.blobUrl}${encodePath(toProjectPath(project.root, license.file))}`
        : null,
      expression: license.expression,
    },
    contributing:
      project.contributingFile ?
        toProjectPath(project.root, project.contributingFile)
      : null,
    configFile:
      project.configFile === null ?
        'moopress.config.ts'
      : path.basename(project.configFile),
    changelog:
      project.changelogFile ?
        toProjectPath(project.root, project.changelogFile)
      : null,
    docs: toProjectPath(project.root, project.documentationDirectory),
    socialLinks: project.socialLinks,
    site: project.site?.href ?? null,
    description: project.description,
    analytics: project.analytics,
    siteName: project.siteName,
    accounts: project.accounts,
    author: project.author,
    banner: project.banner,
    slogan: project.slogan,
    plugin: project.plugin,
    title: project.title,
    base: project.base,
    repository,
  }
}

/**
 * Collects the local paths the server side of the pages reads.
 *
 * @param project - Resolved project.
 * @returns Data for `virtual:moopress/paths`.
 */
export function createServerPaths(project: Project): ServerPaths {
  let fonts = path.join(resolveDependency('@mootant/design'), 'fonts')
  return {
    fonts: {
      regular: path.join(fonts, 'sora-regular.woff2'),
      mono: path.join(fonts, 'jetbrains-mono.woff2'),
      bold: path.join(fonts, 'sora-bold.woff2'),
    },
    contributing: project.contributingFile,
    docs: project.documentationDirectory,
    changelog: project.changelogFile,
    root: project.root,
  }
}

/**
 * Builds the addresses of a repository on GitHub.
 *
 * @param repository - Repository of the plugin.
 * @returns The address of the repository and the prefixes of links to the files
 *   of the plugin, each ending with a slash.
 */
function getRepositoryUrls(
  repository: Repository,
): NonNullable<SiteData['repository']> {
  let directory = repository.directory ? `${repository.directory}/` : ''
  let files = encodePath(`${repository.branch}/${directory}`)
  return {
    editUrl: `${repository.url}/edit/${files}`,
    blobUrl: `${repository.url}/blob/${files}`,
    rawUrl: `${repository.url}/raw/${files}`,
    directory: repository.directory,
    url: repository.url,
  }
}

/**
 * Turns a path inside the project into a relative one with `/` between
 * segments.
 *
 * @param root - Project directory.
 * @param file - Absolute path inside it.
 * @returns Relative path, such as `docs`.
 */
function toProjectPath(root: string, file: string): string {
  return path.relative(root, file).split(path.sep).join('/')
}
