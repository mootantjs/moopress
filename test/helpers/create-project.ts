import path from 'node:path'

import type { Project } from '../../core/project/types'

/**
 * Directory of the project that `createProject` describes.
 */
export const PROJECT_ROOT = path.resolve('/projects/plugin-react')

/**
 * Social links of Mootant.
 */
const MOOTANT_LINKS: Project['socialLinks'] = [
  { url: 'https://x.com/mootantjs', network: 'x', title: 'X' },
  {
    url: 'https://bsky.app/profile/mootant.org',
    network: 'bluesky',
    title: 'Bluesky',
  },
  {
    url: 'https://mastodon.social/@mootantjs',
    network: 'mastodon',
    title: 'Mastodon',
  },
]

/**
 * Describes a resolved project, as `loadProject` returns it, without reading
 * any file.
 *
 * @param fields - Fields that differ from a plugin with a changelog, a
 *   contributing guide, a license file, an author, a repository, a site, the
 *   social links of Mootant and no analytics.
 * @returns Project of a React plugin with the given fields.
 */
export function createProject(fields: Partial<Project> = {}): Project {
  return {
    package: {
      author: { url: 'https://example.com', name: 'Example Author' },
      peerDependencies: { mootant: '^0.5.0', react: '^19.0.0' },
      manifest: { name: '@mootant/plugin-react' },
      license: { expression: 'MIT', file: null },
      description: 'React mutators for Mootant',
      homepage: 'https://react.mootant.org',
      repository: 'mootantjs/plugin-react',
      name: '@mootant/plugin-react',
      optionalPeers: ['react'],
      version: '1.0.0',
      private: false,
    },
    repository: {
      url: 'https://github.com/mootantjs/plugin-react',
      branch: 'main',
      directory: '',
    },
    license: { file: path.join(PROJECT_ROOT, 'license.md'), expression: 'MIT' },
    plugin: { featuredMutator: null, namespace: 'react', export: null },
    author: { url: 'https://example.com', name: 'Example Author' },
    outputDirectory: path.join(PROJECT_ROOT, '.moopress', 'dist'),
    contributingFile: path.join(PROJECT_ROOT, 'contributing.md'),
    documentationDirectory: path.join(PROJECT_ROOT, 'docs'),
    changelogFile: path.join(PROJECT_ROOT, 'changelog.md'),
    cacheDirectory: path.join(PROJECT_ROOT, '.moopress'),
    pluginEntry: path.join(PROJECT_ROOT, 'index.ts'),
    site: new URL('https://react.mootant.org/'),
    description: 'React mutators for Mootant',
    siteName: 'Mootant React Plugin',
    analytics: { fathom: null },
    socialLinks: MOOTANT_LINKS,
    accounts: MOOTANT_LINKS,
    title: 'React Plugin',
    root: PROJECT_ROOT,
    configFile: null,
    hosting: null,
    banner: null,
    slogan: null,
    base: '/',
    ...fields,
  }
}
