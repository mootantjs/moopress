import type { AstroIntegration } from 'astro'
import type { Plugin } from 'vite'

import { symlink, rm } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import path from 'node:path'

import type { ResolvedFathom } from '../../../core/project/types'

import {
  getAppDirectory,
  getPackageRoot,
} from '../../../core/astro/get-package-root'
import { createAstroConfig } from '../../../core/astro/create-astro-config'
import { resolveDependency } from '../../../core/astro/resolve-dependency'
import { createProject, PROJECT_ROOT } from '../../helpers/create-project'
import { createDirectory } from '../../helpers/create-directory'
import { writeFiles } from '../../helpers/write-files'

/**
 * Settings of Fathom with the defaults applied.
 */
let fathom: ResolvedFathom = {
  script: 'https://cdn-eu.usefathom.com/script.js',
  canonical: true,
  honorDnt: false,
  site: 'ABCDEFG',
  events: true,
  auto: true,
}

describe('createAstroConfig', () => {
  it('runs the app of Moopress from the cache of the project', () => {
    let config = createAstroConfig(
      createProject({
        outputDirectory: path.join(PROJECT_ROOT, 'site'),
        base: '/react/',
      }),
    )

    expect(config).toMatchObject({
      prefetch: { defaultStrategy: 'hover', prefetchAll: true },
      cacheDir: path.join(PROJECT_ROOT, '.moopress', 'cache'),
      build: { inlineStylesheets: 'always', format: 'file' },
      outDir: path.join(PROJECT_ROOT, '.moopress', 'dist'),
      publicDir: path.join(getAppDirectory(), 'public'),
      root: path.join(PROJECT_ROOT, '.moopress'),
      site: 'https://react.mootant.org/',
      devToolbar: { enabled: false },
      srcDir: getAppDirectory(),
      compressHTML: true,
      configFile: false,
      base: '/react/',
    })
    expect(config.markdown).toBeTypeOf('object')
  })

  it('serves a built site from the given directory', () => {
    let site = path.join(PROJECT_ROOT, 'site')

    expect(
      createAstroConfig(createProject(), { siteDirectory: site }).outDir,
    ).toBe(site)
  })

  it('serves the app, the design and the project to the server', () => {
    let { vite } = createAstroConfig(createProject())

    expect(vite?.server?.fs?.allow).toStrictEqual([
      PROJECT_ROOT,
      path.join(PROJECT_ROOT, 'docs'),
      getPackageRoot(),
      resolveDependency('@mootant/design'),
      resolveDependency('astro'),
    ])
    expect(vite?.ssr?.noExternal).toStrictEqual(['@mootant/design'])
    expect(vite?.css?.transformer).toBe('lightningcss')
    expect(
      (vite?.plugins as Plugin[]).map(plugin => plugin.name),
    ).toStrictEqual(['moopress:virtual-modules', 'moopress:local-modules'])
  })

  it('does not watch the file that would restart Astro', () => {
    let { vite } = createAstroConfig(createProject())

    expect(vite?.server?.watch?.ignored).toStrictEqual([
      path.join(PROJECT_ROOT, '.moopress', 'package.json'),
    ])
  })

  it('serves the packages of the workspace to the server', async () => {
    let workspace = await createDirectory('workspace')
    try {
      await writeFiles(workspace, {
        'packages/plugin/package.json': { name: 'mootant-plugin-timers' },
        'package.json': { workspaces: ['packages/*'] },
      })
      let root = path.join(workspace, 'packages', 'plugin')

      let { vite } = createAstroConfig(createProject({ root }))

      expect(vite?.server?.fs?.allow?.[0]).toBe(workspace)
    } finally {
      await rm(workspace, { recursive: true, force: true })
    }
  })

  it('serves the real directory of linked docs to the server', async () => {
    let directory = await createDirectory('docs')
    try {
      await writeFiles(directory, {
        'docs/timer-delay.md': '# Timer delay',
        'plugin/package.json': {},
      })
      let root = path.join(directory, 'plugin')
      let documentationDirectory = path.join(root, 'docs')
      await symlink(
        path.join(directory, 'docs'),
        documentationDirectory,
        'junction',
      )

      let { vite } = createAstroConfig(
        createProject({ documentationDirectory, root }),
      )

      expect(vite?.server?.fs?.allow?.slice(0, 2)).toStrictEqual([
        root,
        path.join(directory, 'docs'),
      ])
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })

  it('passes the settings of the server', () => {
    expect(createAstroConfig(createProject()).server).toStrictEqual({
      port: undefined,
      host: undefined,
      open: undefined,
    })
    expect(
      createAstroConfig(createProject(), { port: 3000, host: true, open: true })
        .server,
    ).toStrictEqual({ port: 3000, host: true, open: true })
  })

  it('adds the sitemap only when the address of the site is known', () => {
    /**
     * Lists the integrations of a project with or without a site.
     *
     * @param site - Address of the deployed site, or null.
     * @returns Names of the integrations.
     */
    function listIntegrations(site: null | URL): string[] {
      let config = createAstroConfig(createProject({ site }))
      return (config.integrations as AstroIntegration[]).map(
        integration => integration.name,
      )
    }

    expect(
      listIntegrations(new URL('https://react.mootant.org/')),
    ).toStrictEqual(['moopress', '@astrojs/sitemap'])
    expect(listIntegrations(null)).toStrictEqual(['moopress'])
    expect(
      createAstroConfig(createProject({ site: null })).site,
    ).toBeUndefined()
  })

  it('allows the script of Fathom in the Content Security Policy', () => {
    expect(createAstroConfig(createProject()).security?.csp).toMatchObject({
      styleDirective: { resources: ["'self'", "'unsafe-inline'"] },
      scriptDirective: { resources: ["'self'"] },
    })
    expect(
      createAstroConfig(createProject({ analytics: { fathom } })).security?.csp,
    ).toMatchObject({
      scriptDirective: {
        resources: ["'self'", 'https://cdn-eu.usefathom.com'],
      },
    })
  })
})
