import {
  writeFile,
  readFile,
  readdir,
  symlink,
  lstat,
  mkdir,
  rm,
} from 'node:fs/promises'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import path from 'node:path'

import {
  writeNetlifyFiles,
  EDGE_FUNCTION,
} from '../../../core/netlify/write-netlify-files'
import { getAppDirectory } from '../../../core/astro/get-package-root'
import { createDirectory } from '../../helpers/create-directory'
import { createProject } from '../../helpers/create-project'

describe('writeNetlifyFiles', () => {
  let root = ''
  let site = ''

  beforeEach(async () => {
    vi.stubEnv('SITE_NAME', undefined)
    root = await createDirectory('netlify')
    site = path.join(root, '.moopress', 'dist')
    await mkdir(site, { recursive: true })
  })

  afterEach(async () => {
    vi.unstubAllEnvs()
    await rm(root, { recursive: true, force: true })
  })

  it('writes the headers, the redirects and the edge function', async () => {
    vi.stubEnv('SITE_NAME', 'plugin-react')

    await writeNetlifyFiles(
      createProject({
        analytics: {
          fathom: {
            script: 'https://cdn-eu.usefathom.com/script.js',
            canonical: true,
            honorDnt: false,
            site: 'ABCDEFG',
            events: true,
            auto: true,
          },
        },
        hosting: 'netlify',
        root,
      }),
      site,
    )

    let headers = await readFile(path.join(site, '_headers'), 'utf8')
    expect(headers).toContain(
      "script-src 'self' https://cdn-eu.usefathom.com 'unsafe-inline';",
    )
    expect(headers).toContain(
      '\n  Strict-Transport-Security: max-age=63072000; includeSubDomains; preload;\n',
    )
    await expect(readFile(path.join(site, '_redirects'), 'utf8')).resolves.toBe(
      [
        'https://plugin-react.netlify.app/* https://react.mootant.org/:splat 301!',
        '/guide /guide/getting-started 301',
        '',
      ].join('\n'),
    )
    let code = await readFile(path.join(root, EDGE_FUNCTION), 'utf8')
    expect(code).toContain(
      'NegotiationSettings = {\n  "redirectedHosts": [\n    "plugin-react.netlify.app"\n  ],\n  "base": "/"\n}\n',
    )
    expect(code).toMatch(/"generator": "moopress@\d+\.\d+\.\d+"/u)
    await expect(
      readdir(path.join(root, path.dirname(EDGE_FUNCTION))),
    ).resolves.toStrictEqual(['moopress-markdown-negotiation.ts'])
  })

  it('caches the icons and no other file next to them', async () => {
    let files = await readdir(path.join(getAppDirectory(), 'public'))

    await writeNetlifyFiles(createProject({ site: null, root }), site)

    let headers = await readFile(path.join(site, '_headers'), 'utf8')
    let paths = headers
      .split('\n\n')
      .filter(rule => rule.endsWith('\n  cache-control: max-age=86400'))
      .map(rule => rule.split('\n', 1)[0])
    expect(paths).toStrictEqual([
      '/apple-touch-icon.png',
      '/favicon-dark.ico',
      '/favicon-dark.svg',
      '/favicon-light.ico',
      '/favicon-light.svg',
      '/icon-192.png',
      '/icon-512.png',
    ])
    /* GitHub Pages drops the directory `_astro` without this file. */
    expect(files).toContain('.nojekyll')
    expect(headers).toContain(
      '\n  Strict-Transport-Security: max-age=63072000\n',
    )
  })

  it.each([
    ['off Netlify', undefined, 'https://react.mootant.org/'],
    ['on the address of the site', 'react', 'https://react.netlify.app/'],
    ['without the address of the site', 'react', null],
    ['for a site under a path', 'react', 'https://mootant.org/react/'],
  ])('redirects no host %s', async (_, name, address) => {
    vi.stubEnv('SITE_NAME', name)
    let url = address === null ? null : new URL(address)
    let base = url?.pathname ?? '/'

    await writeNetlifyFiles(
      createProject({ hosting: 'netlify', site: url, base, root }),
      site,
    )

    await expect(readFile(path.join(site, '_redirects'), 'utf8')).resolves.toBe(
      `/guide ${base}guide/getting-started 301\n`,
    )
    await expect(
      readFile(path.join(root, EDGE_FUNCTION), 'utf8'),
    ).resolves.toContain(
      'NegotiationSettings = {\n  "redirectedHosts": [],\n  "base": "/"\n}\n',
    )
  })

  it('replaces a link in place of the edge function, not its target', async () => {
    let other = path.join(root, 'other.ts')
    await writeFile(other, 'export {}\n')
    await mkdir(path.join(root, path.dirname(EDGE_FUNCTION)), {
      recursive: true,
    })
    await symlink(other, path.join(root, EDGE_FUNCTION))

    await writeNetlifyFiles(createProject({ hosting: 'netlify', root }), site)

    await expect(readFile(other, 'utf8')).resolves.toBe('export {}\n')
    let stats = await lstat(path.join(root, EDGE_FUNCTION))
    expect(stats.isFile()).toBe(true)
  })
})
