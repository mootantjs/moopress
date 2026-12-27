import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { symlink, mkdir, rm } from 'node:fs/promises'
import path from 'node:path'

import { loadProject } from '../../../core/project/load-project'
import { createDirectory } from '../../helpers/create-directory'
import { writeFiles } from '../../helpers/write-files'

/**
 * `package.json` of a plugin with every field the site reads.
 */
let manifest = {
  repository: {
    url: 'git+https://github.com/mootantjs/mootant.git',
    directory: 'packages/plugin-react',
  },
  author: 'Example Author <author@example.com> (https://example.com)',
  peerDependencies: { mootant: '^0.5.0', react: '^19.0.0' },
  peerDependenciesMeta: { react: { optional: true } },
  description: 'React mutators for Mootant',
  homepage: 'https://mootant.org/react',
  name: '@mootant/plugin-react',
  exports: './index.js',
  version: '1.0.0',
  license: 'MIT',
}

describe('loadProject', () => {
  let directory = ''

  /**
   * Writes a plugin with a docs directory and an entry into the test directory.
   *
   * @param files - Files of the plugin; `package.json` by default.
   */
  async function writePlugin(
    files: Record<string, Record<string, unknown> | string> = {},
  ): Promise<void> {
    await mkdir(path.join(directory, 'docs'), { recursive: true })
    await writeFiles(directory, {
      'package.json': manifest,
      'index.js': '',
      ...files,
    })
  }

  beforeEach(async () => {
    vi.stubEnv('NETLIFY', undefined)
    directory = await createDirectory('project')
  })

  afterEach(async () => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    await rm(directory, { recursive: true, force: true })
  })

  it('reads the settings from package.json', async () => {
    await writePlugin({
      'Contributing.md': '# Contributing\n',
      'CHANGELOG.md': '# Changelog\n',
      LICENSE: 'MIT License\n',
    })

    await expect(loadProject({ root: directory })).resolves.toStrictEqual({
      package: {
        author: { url: 'https://example.com', name: 'Example Author' },
        peerDependencies: { mootant: '^0.5.0', react: '^19.0.0' },
        license: { expression: 'MIT', file: null },
        description: 'React mutators for Mootant',
        homepage: 'https://mootant.org/react',
        repository: manifest.repository,
        name: '@mootant/plugin-react',
        optionalPeers: ['react'],
        version: '1.0.0',
        private: false,
        manifest,
      },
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
        url: 'https://github.com/mootantjs/mootant',
        directory: 'packages/plugin-react',
        branch: 'main',
      },
      license: { file: path.join(directory, 'LICENSE'), expression: 'MIT' },
      plugin: { featuredMutator: null, namespace: 'react', export: null },
      author: { url: 'https://example.com', name: 'Example Author' },
      outputDirectory: path.join(directory, '.moopress', 'dist'),
      contributingFile: path.join(directory, 'Contributing.md'),
      documentationDirectory: path.join(directory, 'docs'),
      changelogFile: path.join(directory, 'CHANGELOG.md'),
      cacheDirectory: path.join(directory, '.moopress'),
      pluginEntry: path.join(directory, 'index.js'),
      site: new URL('https://mootant.org/react/'),
      description: 'React mutators for Mootant',
      siteName: 'Mootant React Plugin',
      analytics: { fathom: null },
      title: 'React Plugin',
      configFile: null,
      root: directory,
      base: '/react/',
      hosting: null,
      banner: null,
      slogan: null,
    })
  })

  it('applies the configuration', async () => {
    await writePlugin({
      'moopress.config.mjs': `export default ${JSON.stringify({
        analytics: {
          fathom: {
            script: 'https://cdn-eu.usefathom.com/script.js',
            canonical: false,
            site: 'ABCDEFG',
            honorDnt: true,
            events: false,
            auto: false,
          },
        },
        plugin: {
          featuredMutator: 'attribute-removal',
          entry: './src/index.ts',
          namespace: 'jsx',
          export: 'jsx',
        },
        author: { url: 'https://acme.example.com', name: 'Acme' },
        socialLinks: { github: 'https://github.com/acme' },
        repository: 'https://github.com/acme/plugin',
        slogan: 'Mutation testing for JSX',
        description: 'Mutators for JSX',
        site: 'https://jsx.example.com',
        banner: 'Early development.',
        docs: 'pages/mutators',
        title: 'JSX Mutators',
        hosting: 'netlify',
        branch: 'next',
        outDir: 'site',
        base: '/docs',
      })}\n`,
      'pages/mutators/attribute-removal.md': '',
      'src/index.ts': '',
    })

    let project = await loadProject({ root: directory })

    expect(project).toMatchObject({
      analytics: {
        fathom: {
          script: 'https://cdn-eu.usefathom.com/script.js',
          canonical: false,
          site: 'ABCDEFG',
          honorDnt: true,
          events: false,
          auto: false,
        },
      },
      repository: {
        url: 'https://github.com/acme/plugin',
        branch: 'next',
        directory: '',
      },
      plugin: {
        featuredMutator: 'attribute-removal',
        namespace: 'jsx',
        export: 'jsx',
      },
      socialLinks: [
        { url: 'https://github.com/acme', network: 'github', title: 'GitHub' },
      ],
      accounts: [
        { url: 'https://github.com/acme', network: 'github', title: 'GitHub' },
      ],
      documentationDirectory: path.join(directory, 'pages', 'mutators'),
      author: { url: 'https://acme.example.com', name: 'Acme' },
      configFile: path.join(directory, 'moopress.config.mjs'),
      pluginEntry: path.join(directory, 'src', 'index.ts'),
      outputDirectory: path.join(directory, 'site'),
      site: new URL('https://jsx.example.com/'),
      slogan: 'Mutation testing for JSX',
      siteName: 'Mootant JSX Mutators',
      description: 'Mutators for JSX',
      banner: 'Early development.',
      contributingFile: null,
      title: 'JSX Mutators',
      changelogFile: null,
      hosting: 'netlify',
      base: '/docs/',
    })
  })

  it('adds the files of Netlify to a build on Netlify', async () => {
    await writePlugin()
    vi.stubEnv('NETLIFY', 'true')

    await expect(loadProject({ root: directory })).resolves.toMatchObject({
      hosting: 'netlify',
    })

    vi.stubEnv('NETLIFY', 'false')

    await expect(loadProject({ root: directory })).resolves.toMatchObject({
      hosting: null,
    })
  })

  it('applies the defaults of Fathom', async () => {
    await writePlugin({
      'moopress.config.js':
        "export default { analytics: { fathom: { site: 'ABCDEFG' } } }\n",
    })

    let project = await loadProject({ root: directory })

    expect(project.analytics).toStrictEqual({
      fathom: {
        script: 'https://cdn.usefathom.com/script.js',
        canonical: true,
        honorDnt: false,
        site: 'ABCDEFG',
        events: true,
        auto: true,
      },
    })
  })

  it('leaves out the repository when it is turned off', async () => {
    await writePlugin({
      'moopress.config.js': 'export default { repository: false }\n',
    })

    let project = await loadProject({ root: directory })

    expect(project.repository).toBeNull()
  })

  it('names the site after the package without a namespace', async () => {
    await writePlugin({
      'package.json': {
        description: 'Timer mutators',
        name: 'acme-timers',
        main: './index.js',
      },
    })

    let project = await loadProject({ root: directory })

    expect(project).toMatchObject({
      plugin: { namespace: null, export: null },
      siteName: 'Mootant acme-timers',
      title: 'acme-timers',
      repository: null,
      license: null,
      author: null,
      site: null,
      base: '/',
    })
  })

  it('takes the root, the configuration and the output from the current directory', async () => {
    await writePlugin({
      'config/site.config.js': "export default { outDir: 'ignored' }\n",
    })
    vi.spyOn(process, 'cwd').mockReturnValue(directory)

    let project = await loadProject({
      config: 'config/site.config.js',
      outDir: 'public',
    })

    expect(project).toMatchObject({
      configFile: path.join(directory, 'config', 'site.config.js'),
      outputDirectory: path.join(directory, 'public'),
      root: directory,
    })
  })

  it('works without options', async () => {
    await writePlugin()
    vi.spyOn(process, 'cwd').mockReturnValue(directory)

    let project = await loadProject()

    expect(project.root).toBe(directory)
  })

  it('resolves the root through links', async () => {
    await writePlugin()
    await symlink(directory, `${directory}-link`)

    try {
      let project = await loadProject({ root: `${directory}-link` })

      expect(project).toMatchObject({
        cacheDirectory: path.join(directory, '.moopress'),
        root: directory,
      })
    } finally {
      await rm(`${directory}-link`)
    }
  })

  it('takes the author from the configuration', async () => {
    await writePlugin({
      'moopress.config.js':
        "export default { author: 'Acme <acme@example.com> (https://acme.example.com)' }\n",
    })

    await expect(loadProject({ root: directory })).resolves.toMatchObject({
      author: { url: 'https://acme.example.com', name: 'Acme' },
    })
  })

  it.each([
    { author: { name: 'Acme', url: null }, config: "{ author: 'Acme' }" },
    {
      config: "{ author: { name: 'Acme' } }",
      author: { name: 'Acme', url: null },
    },
    {
      config: "{ author: 'Acme acme@example.com' }",
      author: { name: 'Acme', url: null },
    },
    {
      config:
        "{ author: { name: 'Acme <acme@example.com>', url: 'https://acme.example.com' } }",
      author: { url: 'https://acme.example.com', name: 'Acme' },
    },
    { config: '{ author: false }', author: null },
  ])('reads the author of $config', async ({ config, author }) => {
    await writePlugin({ 'moopress.config.js': `export default ${config}\n` })

    let project = await loadProject({ root: directory })

    expect(project.author).toStrictEqual(author)
  })

  it('has no author when package.json gives only an email', async () => {
    await writePlugin({
      'package.json': { ...manifest, author: 'acme@example.com' },
    })

    let project = await loadProject({ root: directory })

    expect(project.author).toBeNull()
  })

  it('takes the branch of the repository in package.json', async () => {
    await writePlugin({
      'package.json': {
        ...manifest,
        repository:
          'https://github.com/mootantjs/mootant/tree/next/packages/plugin-react',
      },
    })

    let project = await loadProject({ root: directory })

    expect(project.repository).toStrictEqual({
      url: 'https://github.com/mootantjs/mootant',
      directory: 'packages/plugin-react',
      branch: 'next',
    })
  })

  it('hides the social links when they are turned off', async () => {
    await writePlugin({
      'moopress.config.js': 'export default { socialLinks: false }\n',
    })

    let project = await loadProject({ root: directory })

    expect(project.socialLinks).toStrictEqual([])
  })

  it('takes the license file in the first name that npm looks for', async () => {
    await writePlugin({ 'licence.txt': 'MIT', 'License.md': 'MIT' })

    let project = await loadProject({ root: directory })

    expect(project.license).toStrictEqual({
      file: path.join(directory, 'License.md'),
      expression: 'MIT',
    })
  })

  it('takes the file that the license names, in any letter case', async () => {
    await writePlugin({
      'package.json': { ...manifest, license: 'SEE LICENSE IN legal/TERMS.md' },
      'legal/Terms.md': 'Terms',
      'license.md': 'MIT',
    })

    let project = await loadProject({ root: directory })

    expect(project.license).toStrictEqual({
      file: path.join(directory, 'legal', 'Terms.md'),
      expression: null,
    })
  })

  it.each(['legal/terms.md', '../terms.md', 'terms.md'])(
    'finds no license file for SEE LICENSE IN %s, which the project lacks',
    async file => {
      await writePlugin({
        'package.json': { ...manifest, license: `SEE LICENSE IN ${file}` },
        'license.md': 'MIT',
      })

      let project = await loadProject({ root: directory })

      expect(project.license).toStrictEqual({ expression: null, file: null })
    },
  )

  it('never takes a license file from outside of the project', async () => {
    await writeFiles(directory, {
      'plugin/package.json': {
        ...manifest,
        license: 'SEE LICENSE IN ../terms.md',
      },
      'plugin/docs/attribute-removal.md': '',
      'plugin/index.js': '',
      'terms.md': 'Terms',
    })

    let project = await loadProject({ root: path.join(directory, 'plugin') })

    expect(project.license).toStrictEqual({ expression: null, file: null })
  })

  it('has no license without one in package.json', async () => {
    await writePlugin({
      'package.json': { ...manifest, license: 'UNLICENSED' },
      'license.md': 'All rights reserved.',
    })

    let project = await loadProject({ root: directory })

    expect(project.license).toBeNull()
  })

  it('rejects a namespace that is not a Mootant name', async () => {
    await writePlugin({
      'moopress.config.js':
        "export default { plugin: { namespace: 'React' } }\n",
    })

    await expect(loadProject({ root: directory })).rejects.toThrow(
      'moopress.config.js: plugin.namespace must be lowercase letters and digits joined by hyphens, such as react, not React.',
    )
  })

  it('checks the configured site and base', async () => {
    await writePlugin({
      'moopress.config.js': "export default { site: 'mootant.org' }\n",
    })

    await expect(loadProject({ root: directory })).rejects.toThrow(
      'moopress.config.js: site must be an absolute URL, not mootant.org.',
    )
  })

  it('names homepage of package.json in the error of its path', async () => {
    await writePlugin({
      'package.json': {
        ...manifest,
        homepage: 'https://example.com/my plugin/',
      },
    })

    await expect(loadProject({ root: directory })).rejects.toThrow(
      'package.json: homepage must have a path without spaces or non-ASCII letters, such as https://example.com/react/, not https://example.com/my plugin/. If it is not the address of the site, set site in moopress.config.ts.',
    )
  })

  it('names the configuration file in the error of the entry', async () => {
    await writePlugin({
      'package.json': { ...manifest, exports: './dist/index.js' },
      'moopress.config.mjs': 'export default {}\n',
    })

    await expect(loadProject({ root: directory })).rejects.toThrow(
      'Cannot find the plugin entry ./dist/index.js from package.json. Build the plugin first, or set plugin.entry in moopress.config.mjs to its source, such as ./index.ts.',
    )
  })

  it('names the configuration file in the error of the repository', async () => {
    await writePlugin({
      'moopress.config.mjs': "export default { repository: 'acme' }\n",
    })

    await expect(loadProject({ root: directory })).rejects.toThrow(
      'moopress.config.mjs: repository must be a GitHub repository, such as https://github.com/owner/name,',
    )
  })

  it('names moopress.config.ts in errors without a configuration file', async () => {
    await writePlugin()
    await rm(path.join(directory, 'index.js'))

    await expect(loadProject({ root: directory })).rejects.toThrow(
      'Cannot find the plugin entry ./index.js from package.json. Build the plugin first, or set plugin.entry in moopress.config.ts to its source, such as ./index.ts.',
    )
  })

  it('loads a plugin without a docs directory, which may have presets alone', async () => {
    await writePlugin({
      'moopress.config.mts': "export default { docs: 'pages' }\n",
    })

    await expect(loadProject({ root: directory })).resolves.toMatchObject({
      documentationDirectory: path.join(directory, 'pages'),
    })
  })

  it('uses the directory that .moopress leads to when it is a link', async () => {
    await writePlugin({ 'caches/site/readme.md': '' })
    await symlink(
      path.join(directory, 'caches', 'site'),
      path.join(directory, '.moopress'),
      'junction',
    )

    await expect(loadProject({ root: directory })).resolves.toMatchObject({
      outputDirectory: path.join(directory, '.moopress', 'dist'),
      cacheDirectory: path.join(directory, 'caches', 'site'),
    })
  })

  it('rejects an output directory that holds the project', async () => {
    await writePlugin({
      'moopress.config.js': "export default { outDir: 'docs' }\n",
    })

    await expect(loadProject({ root: directory })).rejects.toThrow(
      `The output directory ${path.join(directory, 'docs')} would hold or replace files of the project`,
    )
  })

  it('rejects an output directory with the files that the package publishes', async () => {
    await writePlugin({
      'package.json': { ...manifest, exports: './dist/index.js' },
      'moopress.config.js': "export default { outDir: 'dist' }\n",
    })

    await expect(loadProject({ root: directory })).rejects.toThrow(
      `The output directory ${path.join(directory, 'dist')} would hold or replace dist/index.js, which exports of package.json names`,
    )
  })

  it('asks for a description', async () => {
    await writePlugin({
      'package.json': { name: '@mootant/plugin-react', main: './index.js' },
    })

    await expect(loadProject({ root: directory })).rejects.toThrow(
      'Describe the plugin in description of package.json or of moopress.config.ts.',
    )
  })

  it('takes the description from the configuration', async () => {
    await writePlugin({
      'package.json': { name: '@mootant/plugin-react', main: './index.js' },
      'moopress.config.js': "export default { description: 'React' }\n",
    })

    let project = await loadProject({ root: directory })

    expect(project.description).toBe('React')
    expect(project.package.description).toBeNull()
  })
})
