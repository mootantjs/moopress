import { describe, expect, it } from 'vitest'
import path from 'node:path'

import {
  createServerPaths,
  createSiteData,
} from '../../../core/astro/create-site-data'
import { createProject, PROJECT_ROOT } from '../../helpers/create-project'
import { resolveDependency } from '../../../core/astro/resolve-dependency'
import { getRepository } from '../../../core/project/get-repository'

describe('createSiteData', () => {
  it('collects the facts the pages show', () => {
    expect(createSiteData(createProject())).toStrictEqual({
      socialLinks: [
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
      ],
      accounts: [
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
      ],
      repository: {
        editUrl: 'https://github.com/mootantjs/plugin-react/edit/main/',
        blobUrl: 'https://github.com/mootantjs/plugin-react/blob/main/',
        rawUrl: 'https://github.com/mootantjs/plugin-react/raw/main/',
        url: 'https://github.com/mootantjs/plugin-react',
        directory: '',
      },
      package: {
        peerDependencies: { mootant: '^0.5.0', react: '^19.0.0' },
        name: '@mootant/plugin-react',
        optionalPeers: ['react'],
        version: '1.0.0',
        private: false,
      },
      license: {
        url: 'https://github.com/mootantjs/plugin-react/blob/main/license.md',
        expression: 'MIT',
      },
      plugin: { featuredMutator: null, namespace: 'react', export: null },
      author: { url: 'https://example.com', name: 'Example Author' },
      description: 'React mutators for Mootant',
      site: 'https://react.mootant.org/',
      configFile: 'moopress.config.ts',
      siteName: 'Mootant React Plugin',
      contributing: 'contributing.md',
      analytics: { fathom: null },
      changelog: 'changelog.md',
      title: 'React Plugin',
      banner: null,
      slogan: null,
      docs: 'docs',
      base: '/',
    })
  })

  it('points the links of a repository at the directory of the plugin', () => {
    let data = createSiteData(
      createProject({
        repository: {
          url: 'https://github.com/mootantjs/mootant',
          directory: 'packages/plugin-react',
          branch: 'next',
        },
        license: {
          file: path.join(PROJECT_ROOT, 'legal', 'LICENSE'),
          expression: null,
        },
      }),
    )

    expect(data.repository).toStrictEqual({
      editUrl:
        'https://github.com/mootantjs/mootant/edit/next/packages/plugin-react/',
      blobUrl:
        'https://github.com/mootantjs/mootant/blob/next/packages/plugin-react/',
      rawUrl:
        'https://github.com/mootantjs/mootant/raw/next/packages/plugin-react/',
      url: 'https://github.com/mootantjs/mootant',
      directory: 'packages/plugin-react',
    })
    expect(data.license).toStrictEqual({
      url: 'https://github.com/mootantjs/mootant/blob/next/packages/plugin-react/legal/LICENSE',
      expression: null,
    })
  })

  it('encodes the branch, the directory and the license for addresses', () => {
    let data = createSiteData(
      createProject({
        repository: {
          url: 'https://github.com/mootantjs/mootant',
          directory: 'packages/react plugin',
          branch: 'release/#1',
        },
        license: {
          file: path.join(PROJECT_ROOT, 'legal texts', 'license#1.md'),
          expression: null,
        },
      }),
    )

    expect(data.repository).toStrictEqual({
      editUrl:
        'https://github.com/mootantjs/mootant/edit/release/%231/packages/react%20plugin/',
      blobUrl:
        'https://github.com/mootantjs/mootant/blob/release/%231/packages/react%20plugin/',
      rawUrl:
        'https://github.com/mootantjs/mootant/raw/release/%231/packages/react%20plugin/',
      url: 'https://github.com/mootantjs/mootant',
      directory: 'packages/react plugin',
    })
    expect(data.license?.url).toBe(
      'https://github.com/mootantjs/mootant/blob/release/%231/packages/react%20plugin/legal%20texts/license%231.md',
    )
  })

  it('gives the address of a directory on GitHub back in the links', () => {
    let repository = getRepository({
      configured:
        'https://github.com/acme/mono/tree/fix/%2312/my%20plugin/100%25',
      source: 'moopress.config.ts',
      branch: 'fix/#12',
      field: null,
    })

    expect(
      createSiteData(createProject({ repository })).repository?.blobUrl,
    ).toBe('https://github.com/acme/mono/blob/fix/%2312/my%20plugin/100%25/')
  })

  it('names the configuration file of the plugin', () => {
    let data = createSiteData(
      createProject({
        configFile: path.join(PROJECT_ROOT, 'moopress.config.mjs'),
      }),
    )
    expect(data.configFile).toBe('moopress.config.mjs')
  })

  it('links the license only with a repository and a license file', () => {
    expect(
      createSiteData(createProject({ repository: null })).license,
    ).toStrictEqual({
      expression: 'MIT',
      url: null,
    })
    expect(
      createSiteData(
        createProject({ license: { expression: 'MIT', file: null } }),
      ).license,
    ).toStrictEqual({ expression: 'MIT', url: null })
  })

  it('fills in what the project lacks', () => {
    let project = createProject({
      analytics: {
        fathom: {
          script: 'https://cdn.usefathom.com/script.js',
          canonical: true,
          honorDnt: false,
          site: 'ABCDEFG',
          events: true,
          auto: true,
        },
      },
      plugin: { featuredMutator: 'use-id', namespace: null, export: 'react' },
      documentationDirectory: path.join(PROJECT_ROOT, 'pages', 'mutators'),
      slogan: 'Mutation testing for React',
      banner: 'Early development.',
      description: 'Mutators',
      contributingFile: null,
      changelogFile: null,
      repository: null,
      socialLinks: [],
      base: '/docs/',
      license: null,
      author: null,
      site: null,
    })

    expect(createSiteData(project)).toMatchObject({
      slogan: 'Mutation testing for React',
      analytics: project.analytics,
      banner: 'Early development.',
      description: 'Mutators',
      plugin: project.plugin,
      docs: 'pages/mutators',
      contributing: null,
      repository: null,
      socialLinks: [],
      changelog: null,
      base: '/docs/',
      license: null,
      author: null,
      site: null,
    })
  })
})

describe('createServerPaths', () => {
  it('collects the local paths of the project and the fonts', () => {
    let fonts = path.join(resolveDependency('@mootant/design'), 'fonts')

    expect(createServerPaths(createProject())).toStrictEqual({
      fonts: {
        regular: path.join(fonts, 'sora-regular.woff2'),
        mono: path.join(fonts, 'jetbrains-mono.woff2'),
        bold: path.join(fonts, 'sora-bold.woff2'),
      },
      contributing: path.join(PROJECT_ROOT, 'contributing.md'),
      changelog: path.join(PROJECT_ROOT, 'changelog.md'),
      docs: path.join(PROJECT_ROOT, 'docs'),
      root: PROJECT_ROOT,
    })
  })

  it('has no changelog and contributing guide when the project has none', () => {
    expect(
      createServerPaths(
        createProject({ contributingFile: null, changelogFile: null }),
      ),
    ).toMatchObject({ contributing: null, changelog: null })
  })
})
