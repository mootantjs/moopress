import type * as FileSystem from 'node:fs/promises'

import {
  writeFile,
  readFile,
  readdir,
  symlink,
  rename,
  chmod,
  lstat,
  mkdir,
  open,
  rm,
} from 'node:fs/promises'
import {
  beforeEach,
  afterEach,
  afterAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { setTimeout } from 'node:timers/promises'
import { build as buildAstro } from 'astro'
import { existsSync } from 'node:fs'
import path from 'node:path'

import { checkComponentPaths } from '../../../core/astro/check-component-paths'
import { listFiles } from '../../../core/project/list-files'
import { hashFile } from '../../../core/project/hash-file'
import { buildQuietly } from '../../helpers/build-quietly'
import { copyFixture } from '../../helpers/copy-fixture'
import { writeFiles } from '../../helpers/write-files'
import { build } from '../../../core/commands/build'

vi.mock(import('astro'), { spy: true })
vi.mock(import('node:fs/promises'), { spy: true })
vi.mock(import('../../../core/astro/check-component-paths'), { spy: true })

/**
 * Byte order mark, which editors on Windows may put at the start of a file.
 */
const BYTE_ORDER_MARK = '\u{FEFF}'

/**
 * Copies of the fixtures that the tests built.
 */
let copies: string[] = []

/**
 * Makes the next build of Astro write a site. As a real build, it first removes
 * everything that the directory holds, also behind a link.
 *
 * @param files - Text of each file of the site, by its path.
 * @param interrupt - What someone else does while Astro runs.
 */
function prepareBuild(
  files: Record<string, string>,
  interrupt?: () => Promise<void>,
): void {
  vi.mocked(buildAstro).mockImplementationOnce(async config => {
    let site = config.outDir!
    await mkdir(site, { recursive: true })
    let entries = await readdir(site)
    await Promise.all(
      entries.map(entry =>
        rm(path.join(site, entry), { recursive: true, force: true }),
      ),
    )
    await interrupt?.()
    await writeFiles(site, files)
  })
}

/**
 * Reads the files of a directory.
 *
 * @param directory - Absolute path of the directory.
 * @returns Text of each file, by its path.
 */
async function readFiles(directory: string): Promise<Record<string, string>> {
  let files = await listFiles(directory)
  let texts = await Promise.all(
    files.map(file => readFile(path.join(directory, file), 'utf8')),
  )
  return Object.fromEntries(files.map((file, index) => [file, texts[index]!]))
}

/**
 * Lists the files of a built site that a test expects, and whether each one
 * exists.
 *
 * @param directory - Directory of the built site.
 * @param files - Paths of the files in the site.
 * @returns Whether each file exists, by its path.
 */
function checkFiles(
  directory: string,
  files: string[],
): Record<string, boolean> {
  return Object.fromEntries(
    files.map(file => [file, existsSync(path.join(directory, file))]),
  )
}

/**
 * Describes the files of a built site as the record of a build does.
 *
 * @param directory - Directory of the built site.
 * @returns Hash and path of each file.
 */
async function describeFiles(directory: string): Promise<string[]> {
  let files = await listFiles(directory)
  return Promise.all(files.map(file => hashFile(directory, file)))
}

/**
 * Opening tags of the links of a page.
 */
const LINK_TAG = /<a\s[^>]*>/gu

/**
 * Attributes of a link or an image that the tests read.
 */
const ATTRIBUTES = {
  track: /\sdata-track="(?<value>[^"]*)"/u,
  class: /\sclass="(?<value>[^"]*)"/u,
  href: /\shref="(?<value>[^"]*)"/u,
  src: /\ssrc="(?<value>[^"]*)"/u,
}

/**
 * Lists the links of a page.
 *
 * @param html - HTML of the page.
 * @returns Address, classes and analytics event of each link.
 */
function listLinks(
  html: string,
): { track: string | null; classes: string[]; href: string }[] {
  return [...html.matchAll(LINK_TAG)].map(([tag]) => ({
    classes: (ATTRIBUTES.class.exec(tag)?.groups?.['value'] ?? '')
      .split(' ')
      .filter(Boolean),
    track: ATTRIBUTES.track.exec(tag)?.groups?.['value'] ?? null,
    href: ATTRIBUTES.href.exec(tag)?.groups?.['value'] ?? '',
  }))
}

/**
 * Reads the records of the output directories of a project.
 *
 * @param root - Project directory.
 * @returns Content of `.moopress/outputs.json`.
 */
async function readRecords(root: string): Promise<unknown> {
  return JSON.parse(
    await readFile(path.join(root, '.moopress', 'outputs.json'), 'utf8'),
  )
}

/**
 * Copies a fixture for a test and removes the copy after the tests.
 *
 * @param name - Name of the fixture in `test/fixtures`.
 * @returns Absolute path of the copy.
 */
async function copy(name: string): Promise<string> {
  let root = await copyFixture(name)
  copies.push(root)
  return root
}

describe('build', () => {
  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.mocked(buildAstro).mockImplementation(buildQuietly)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    vi.mocked(buildAstro).mockReset()
  })

  afterAll(async () => {
    await Promise.all(
      copies.map(directory => rm(directory, { recursive: true, force: true })),
    )
  })

  it('builds the site of the example plugin on Netlify', async () => {
    vi.stubEnv('SITE_NAME', 'example-plugin')
    vi.stubEnv('NETLIFY', 'true')
    let root = await copy('plugin')

    let result = await build({ root })

    let outputDirectory = path.join(root, '.moopress', 'dist')
    expect(result).toStrictEqual({ outDir: outputDirectory })
    expect(
      checkFiles(outputDirectory, [
        'index.html',
        'guide/getting-started.html',
        'mutators.html',
        'mutators/await-removal.html',
        'mutators/catch-removal.html',
        'mutators/promise-all.html',
        'community.html',
        'community/contributing.html',
        'community/changelog.html',
        'robots.txt',
        '_headers',
        '_redirects',
        '.prerender',
      ]),
    ).toStrictEqual({
      'community/contributing.html': true,
      'mutators/await-removal.html': true,
      'mutators/catch-removal.html': true,
      'guide/getting-started.html': true,
      'mutators/promise-all.html': true,
      'community/changelog.html': true,
      'community.html': true,
      'mutators.html': true,
      '.prerender': false,
      'index.html': true,
      'robots.txt': true,
      _redirects: true,
      _headers: true,
    })
    expect(existsSync(path.join(root, '.moopress', 'outputs.json'))).toBe(false)
    await expect(
      readFile(path.join(outputDirectory, '_headers'), 'utf8'),
    ).resolves.toContain(
      "script-src 'self' https://cdn.usefathom.com 'unsafe-inline';",
    )
    await expect(
      readFile(path.join(outputDirectory, '_redirects'), 'utf8'),
    ).resolves.toContain(
      'https://example-plugin.netlify.app/* https://example.mootant.org/:splat 301!\n',
    )
    await expect(
      readFile(
        path.join(
          root,
          '.netlify/v1/edge-functions/moopress-markdown-negotiation.ts',
        ),
        'utf8',
      ),
    ).resolves.toContain('"example-plugin.netlify.app"')
    let missing = await readFile(path.join(outputDirectory, '404.html'), 'utf8')
    expect(missing).toContain(
      '<link type="text/markdown" href="https://example.mootant.org/404.md" rel="alternate">',
    )
    let home = await readFile(path.join(outputDirectory, 'index.html'), 'utf8')
    expect(home.replaceAll(/\s+/gu, ' ')).toMatch(
      /Copyright © \d{4} <a [^>]*href="https:\/\/example\.com"[^>]*> Example Author <\/a> & <a [^>]*> Contributors <\/a>/u,
    )
    expect(home).not.toContain('author@example.com')
    for (let tag of [
      '<meta content="Example Author" name="author">',
      '<link href="https://x.com/mootantjs" rel="me">',
      '<link href="https://mastodon.social/@mootantjs" rel="me">',
      '<meta content="@mootantjs" name="twitter:site">',
      '<meta content="@mootantjs@mastodon.social" name="fediverse:creator">',
    ]) {
      expect(home).toContain(tag)
    }
    expect(home).toContain('<title>Mootant Example Plugin</title>')
    expect(home).toContain(
      '<meta property="og:image:alt" content="Cover for Mootant Example Plugin">',
    )
    let page = await readFile(
      path.join(outputDirectory, 'mutators', 'await-removal.html'),
      'utf8',
    )
    let images = page.match(/<img\s[^>]*>/gu) ?? []
    expect(images).toHaveLength(2)
    expect(images[1]).toContain('alt="The same timeline, smaller"')
    expect(images[1]).toContain('width="300"')
    for (let image of images) {
      let source = ATTRIBUTES.src.exec(image)?.groups?.['value'] ?? ''
      expect(source).toMatch(/^\/_astro\//u)
      expect(existsSync(path.join(outputDirectory, source))).toBe(true)
    }
    let texts = Object.entries(await readFiles(outputDirectory))
    let local = [root, 'file://']
    expect(
      texts.filter(([, text]) => local.some(place => text.includes(place))),
    ).toStrictEqual([])
  }, 120_000)

  it('puts the slogan after the name in the title of the home page', async () => {
    let root = await copy('plugin')
    await writeFiles(root, {
      'moopress.config.ts':
        "export default { slogan: 'Mutation testing for async code' }\n",
    })

    let { outDir } = await build({ root })

    let home = await readFile(path.join(outDir, 'index.html'), 'utf8')
    let title = 'Mootant Example Plugin | Mutation testing for async code'
    expect(home).toContain(`<title>${title}</title>`)
    expect(home).toContain(`<meta property="og:title" content="${title}">`)
    expect(home).toContain(
      '<meta property="og:image:alt" content="Cover for Mutation testing for async code">',
    )
    let page = await readFile(
      path.join(outDir, 'mutators', 'promise-all.html'),
      'utf8',
    )
    expect(page).toContain(
      '<title>promise-all | Mootant Example Plugin</title>',
    )
  }, 120_000)

  it('shows the featured one of more than a row of mutators in a panel', async () => {
    let root = await copy('plugin')
    let plugin = await readFile(path.join(root, 'index.ts'), 'utf8')
    let page = await readFile(path.join(root, 'docs', 'promise-all.md'), 'utf8')
    await writeFiles(root, {
      'index.ts': plugin.replace(
        "'promise-all': promiseAll,",
        "'promise-all': promiseAll,\n    'promise-race': promiseAll,",
      ),
      'moopress.config.ts':
        "export default { plugin: { featuredMutator: 'promise-all' }, base: '/docs/' }\n",
      'docs/promise-race.md': page.replace(
        'title: promise-all',
        'title: promise-race',
      ),
    })

    let { outDir } = await build({ root })

    let home = await readFile(path.join(outDir, 'index.html'), 'utf8')
    let links = listLinks(home)
    expect(home).toContain('example/promise-all')
    expect(links.filter(link => link.classes.includes('name'))).toStrictEqual([
      { href: '/docs/mutators/promise-all', classes: ['name'], track: null },
    ])
    await expect(
      readFile(path.join(outDir, 'guide', 'getting-started.md'), 'utf8'),
    ).resolves.toContain('such as `example/promise-all`.')
    expect(links.filter(link => link.classes.includes('badge'))).toStrictEqual(
      ['await-removal', 'catch-removal', 'promise-all', 'promise-race'].map(
        name => ({
          classes: ['badge', 'primary', 'card-link'],
          href: `/docs/mutators/${name}`,
          track: null,
        }),
      ),
    )
    expect(
      links.find(link => link.track === 'mutators: opened from home')?.href,
    ).toBe('/docs/mutators')
  }, 120_000)

  it('builds a plugin with presets alone, without docs and a page of mutators', async () => {
    let root = await copy('minimal')
    await rm(path.join(root, 'docs'), { recursive: true })
    await writeFiles(root, {
      'index.js': [
        "let strict = { description: 'Every mutator.', extends: ['strict'] }",
        '',
        'export default { presets: { strict }, mutators: {} }',
        '',
      ].join('\n'),
    })

    let { outDir } = await build({ root })

    expect(
      checkFiles(outDir, ['guide/getting-started.html', 'mutators.html']),
    ).toStrictEqual({
      'guide/getting-started.html': true,
      'mutators.html': false,
    })
    let home = await readFile(path.join(outDir, 'index.html'), 'utf8')
    expect(home).toContain('A preset is a ready set of mutators and settings.')
    expect(home).not.toContain('href="/docs/mutators"')
  }, 120_000)

  it('builds a plugin under a path from another directory into a copy', async () => {
    let root = await copy('minimal')
    let outputDirectory = path.join(root, 'site')
    let current = process.cwd()
    process.chdir(path.join(root, 'docs'))

    try {
      let result = await build({ outDir: outputDirectory, root })

      expect(result).toStrictEqual({ outDir: outputDirectory })
      expect(process.cwd()).toBe(path.join(root, 'docs'))
    } finally {
      process.chdir(current)
    }
    expect(
      checkFiles(outputDirectory, [
        'index.html',
        'guide/getting-started.html',
        'mutators/timer-delay.html',
        'community.html',
        'community/changelog.html',
        'robots.txt',
      ]),
    ).toStrictEqual({
      'guide/getting-started.html': true,
      'mutators/timer-delay.html': true,
      'community/changelog.html': false,
      'community.html': false,
      'robots.txt': false,
      'index.html': true,
    })
    await expect(readdir(path.join(root, 'docs'))).resolves.toStrictEqual([
      'timer-delay.md',
    ])
    let home = await readFile(path.join(outputDirectory, 'index.html'), 'utf8')
    expect(home).toContain('Released under')
    expect(home).not.toContain('Copyright')
    await expect(readRecords(root)).resolves.toStrictEqual([
      { files: await describeFiles(outputDirectory), directory: 'site' },
    ])
  }, 120_000)

  it('builds a plugin whose package.json starts with a byte order mark', async () => {
    let root = await copy('minimal')
    let file = path.join(root, 'package.json')
    await writeFile(file, `${BYTE_ORDER_MARK}${await readFile(file, 'utf8')}`)

    let result = await build({ root })

    expect(existsSync(path.join(result.outDir, 'index.html'))).toBe(true)
    await expect(
      readFile(path.join(root, '.moopress', 'package.json'), 'utf8'),
    ).resolves.toMatch(/"type": "module"/u)
  }, 120_000)

  it('builds the project in the current directory by default', async () => {
    let root = await copy('minimal')
    vi.spyOn(process, 'cwd').mockReturnValue(root)
    vi.mocked(buildAstro).mockResolvedValueOnce()

    await expect(build()).resolves.toStrictEqual({
      outDir: path.join(root, '.moopress', 'dist'),
    })
    expect(buildAstro).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        outDir: path.join(root, '.moopress', 'dist'),
        root: path.join(root, '.moopress'),
        base: '/docs/',
      }),
    )
  })

  it('builds from the project root when the current directory does not hold the site', async () => {
    let root = await copy('minimal')
    let elsewhere = path.join(root, 'docs')
    vi.spyOn(process, 'cwd').mockReturnValue(elsewhere)
    let chdirSpy = vi.spyOn(process, 'chdir').mockImplementation(() => {})
    vi.mocked(buildAstro).mockImplementationOnce(() => {
      expect(chdirSpy.mock.calls).toStrictEqual([[root]])
      return Promise.resolve()
    })

    await build({ root })

    expect(buildAstro).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ root: path.join(root, '.moopress') }),
    )
    expect(chdirSpy.mock.calls).toStrictEqual([[root], [elsewhere]])
  })

  it('comes back to the current directory when the build fails', async () => {
    let root = await copy('minimal')
    let elsewhere = path.join(root, 'docs')
    vi.spyOn(process, 'cwd').mockReturnValue(elsewhere)
    let chdirSpy = vi.spyOn(process, 'chdir').mockImplementation(() => {})
    let error = new Error('Cannot render the page.')
    vi.mocked(buildAstro).mockRejectedValueOnce(error)

    await expect(build({ root })).rejects.toBe(error)
    expect(chdirSpy.mock.calls).toStrictEqual([[root], [elsewhere]])
  })

  it('runs builds one after another', async () => {
    let first = await copy('minimal')
    let second = await copy('minimal')
    let release = Promise.withResolvers<undefined>()
    let error = new Error('Cannot render the page.')
    let started: string[] = []
    vi.mocked(buildAstro)
      .mockImplementationOnce(async config => {
        started.push(config.root!)
        await release.promise
        throw error
      })
      .mockImplementationOnce(config => {
        started.push(config.root!)
        return Promise.resolve()
      })

    let builds = [build({ root: first }), build({ root: second })]
    await vi.waitFor(() => {
      expect(started).toHaveLength(1)
    })
    await setTimeout(50)

    expect(started).toStrictEqual([path.join(first, '.moopress')])

    release.resolve(undefined)

    await expect(builds[0]).rejects.toBe(error)
    await expect(builds[1]).resolves.toStrictEqual({
      outDir: path.join(second, '.moopress', 'dist'),
    })
    expect(started).toStrictEqual([
      path.join(first, '.moopress'),
      path.join(second, '.moopress'),
    ])
  })

  it('reads relative paths from the directory where the build was called', async () => {
    let first = await copy('minimal')
    let second = await copy('minimal')
    let start = path.join(path.dirname(first), 'scripts')
    let directory = start
    let release = Promise.withResolvers<undefined>()
    let roots: string[] = []
    vi.spyOn(process, 'cwd').mockImplementation(() => directory)
    vi.spyOn(process, 'chdir').mockImplementation((next: string) => {
      directory = next
    })
    vi.mocked(buildAstro).mockImplementation(async config => {
      roots.push(config.root!)
      if (roots.length === 1) {
        await release.promise
      }
    })

    let firstBuild = build({ root: path.join('..', path.basename(first)) })
    await vi.waitFor(() => {
      expect(directory).toBe(first)
    })
    let secondBuild = build({ root: path.join('..', path.basename(second)) })
    release.resolve(undefined)
    await Promise.all([firstBuild, secondBuild])

    expect(roots).toStrictEqual([
      path.join(first, '.moopress'),
      path.join(second, '.moopress'),
    ])
    expect(directory).toBe(start)
  })

  it('runs in the production mode, whatever the mode of the process', async () => {
    let root = await copy('minimal')
    await writeFiles(root, {
      'moopress.config.js':
        "export default { base: '/' + process.env.NODE_ENV + '/' }\n",
    })
    let modes: (undefined | string)[] = []
    vi.mocked(buildAstro).mockImplementationOnce(config => {
      modes.push(config.base, process.env['NODE_ENV'])
      return Promise.resolve()
    })

    await build({ root })

    expect(modes).toStrictEqual(['/production/', 'production'])
  })

  it('checks the place of the components before it writes anything', async () => {
    let root = await copy('minimal')
    let error = new Error('Moopress cannot build a project here.')
    vi.mocked(checkComponentPaths).mockImplementationOnce(() => {
      throw error
    })

    await expect(build({ root })).rejects.toBe(error)

    expect(checkComponentPaths).toHaveBeenLastCalledWith(
      path.join(root, '.moopress'),
    )
    expect(buildAstro).not.toHaveBeenCalled()
    expect(existsSync(path.join(root, '.moopress'))).toBe(false)
  })

  it.each([
    ['an empty directory', 'site'],
    ['a new directory', path.join('public', 'docs', 'site')],
  ])('builds the site several times into %s', async (_name, directory) => {
    let root = await copy('minimal')
    let site = path.join(root, directory)
    await mkdir(path.join(root, 'site'))
    prepareBuild({ 'stale/page.html': 'stale', 'index.html': 'first' })
    await build({ outDir: site, root })
    await writeFiles(site, { 'stale/.DS_Store': '', '.DS_Store': '' })
    prepareBuild({ 'index.html': 'second' })

    await build({ outDir: site, root })

    await expect(readdir(site)).resolves.toStrictEqual(['index.html'])
    await expect(readFiles(site)).resolves.toStrictEqual({
      'index.html': 'second',
    })
    await expect(readRecords(root)).resolves.toStrictEqual([
      { files: await describeFiles(site), directory },
    ])

    prepareBuild({ 'guide/page.html': 'guide', 'index.html': 'second' })

    await build({ outDir: site, root })

    await expect(readFiles(site)).resolves.toStrictEqual({
      'guide/page.html': 'guide',
      'index.html': 'second',
    })
  })

  it('reads one built file at a time, so many files do not exceed the limit of open files', async () => {
    let root = await copy('minimal')
    let built = path.join(root, '.moopress', 'dist')
    let fileSystem =
      await vi.importActual<typeof FileSystem>('node:fs/promises')
    let reads = 0
    let most = 0
    vi.mocked(readFile).mockImplementation(async (...options) => {
      let [file] = options
      let isBuilt = typeof file === 'string' && file.startsWith(built)
      reads += isBuilt ? 1 : 0
      most = Math.max(most, reads)
      let content = await fileSystem.readFile(...options)
      reads -= isBuilt ? 1 : 0
      return content
    })
    prepareBuild({ 'about.html': 'about', 'index.html': 'home' })

    await build({ outDir: path.join(root, 'site'), root })

    vi.mocked(readFile).mockReset()
    expect(most).toBe(1)
  })

  it('keeps a file that appears in an empty directory while Astro runs', async () => {
    let root = await copy('minimal')
    let site = path.join(root, 'site')
    await mkdir(site)
    prepareBuild({ 'index.html': 'page' }, () =>
      writeFiles(site, { 'new.txt': 'mine' }),
    )

    await expect(build({ outDir: site, root })).rejects.toThrow(
      `The output directory ${site} is not empty, and Moopress replaces only a directory it built.`,
    )

    await expect(readFiles(site)).resolves.toStrictEqual({ 'new.txt': 'mine' })
    await expect(
      readFiles(path.join(root, '.moopress', 'dist')),
    ).resolves.toStrictEqual({ 'index.html': 'page' })
    expect(existsSync(path.join(root, '.moopress', 'outputs.json'))).toBe(false)
  })

  it('keeps files that appear or change in the site before while Astro runs', async () => {
    let root = await copy('minimal')
    let site = path.join(root, 'site')
    prepareBuild({ 'mutators/old.html': 'old', 'index.html': 'old' })
    await build({ outDir: site, root })
    let records = await readRecords(root)
    prepareBuild({ 'index.html': 'new' }, () =>
      writeFiles(site, { 'mutators/new.txt': 'mine', 'index.html': 'mine' }),
    )

    await expect(build({ outDir: site, root })).rejects.toThrow(
      `The output directory ${site} holds files that Moopress did not write or that have changed since, such as index.html and mutators/new.txt.`,
    )

    await expect(readFiles(site)).resolves.toStrictEqual({
      'mutators/new.txt': 'mine',
      'mutators/old.html': 'old',
      'index.html': 'mine',
    })
    await expect(readRecords(root)).resolves.toStrictEqual(records)
  })

  it('keeps files that appear after the last check', async () => {
    let root = await copy('minimal')
    let site = path.join(root, 'site')
    let fileSystem =
      await vi.importActual<typeof FileSystem>('node:fs/promises')
    prepareBuild({ 'mutators/old.html': 'old', 'index.html': 'old' })
    await build({ outDir: site, root })
    prepareBuild({ 'about.html': 'new', 'index.html': 'new' })
    /* The list of the files takes its place right before the copy. */
    vi.mocked(rename).mockImplementationOnce(async (from, to) => {
      await writeFiles(site, {
        'mutators/new.txt': 'mine',
        'about.html': 'mine',
      })
      await fileSystem.rename(from, to)
    })

    await expect(build({ outDir: site, root })).rejects.toMatchObject({
      message: `Cannot copy the site to ${site}, so the site there may be incomplete. The whole site is in ${path.join('.moopress', 'dist')}.`,
      cause: expect.objectContaining({ code: 'EEXIST' }),
    })

    await expect(readFiles(site)).resolves.toStrictEqual({
      'mutators/new.txt': 'mine',
      'about.html': 'mine',
    })
    await expect(
      readFiles(path.join(root, '.moopress', 'dist')),
    ).resolves.toStrictEqual({ 'about.html': 'new', 'index.html': 'new' })
  })

  it('replaces what a copy that failed left', async () => {
    let root = await copy('minimal')
    let site = path.join(root, 'site')
    let built = path.join(root, '.moopress', 'dist')
    let fileSystem =
      await vi.importActual<typeof FileSystem>('node:fs/promises')
    prepareBuild({ 'stale/page.html': 'stale', 'index.html': 'first' })
    await build({ outDir: site, root })
    let first = await describeFiles(built)
    prepareBuild({ 'index.html': 'second', 'about.html': 'about' })
    vi.mocked(open).mockImplementation(async (...options) => {
      let file = await fileSystem.open(...options)
      if (options[0] === path.join(site, 'index.html')) {
        /* Nothing can be written to a file without a descriptor. */
        vi.spyOn(file, 'fd', 'get').mockReturnValueOnce(-1)
      }
      return file
    })

    await expect(build({ outDir: site, root })).rejects.toThrow(
      `Cannot copy the site to ${site}`,
    )

    vi.mocked(open).mockReset()
    await expect(readFiles(site)).resolves.toStrictEqual({
      'about.html': 'about',
      'index.html': '',
    })
    await expect(readRecords(root)).resolves.toStrictEqual([
      { files: [...first, ...(await describeFiles(built))], directory: 'site' },
    ])

    prepareBuild({ 'index.html': 'third' })
    await build({ outDir: site, root })

    await expect(readFiles(site)).resolves.toStrictEqual({
      'index.html': 'third',
    })
  })

  it('keeps the site before when it may not write there', async ({ skip }) => {
    skip(process.getuid?.() === 0, 'The root user may write to any directory.')
    let root = await copy('minimal')
    let site = path.join(root, 'site')
    prepareBuild({ 'mutators/page.html': 'first', 'index.html': 'first' })
    await build({ outDir: site, root })
    await chmod(site, 0o555)
    prepareBuild({ 'index.html': 'second' })

    try {
      await expect(build({ outDir: site, root })).rejects.toMatchObject({
        message: `Cannot copy the site to ${site}, so the site there may be incomplete. The whole site is in ${path.join('.moopress', 'dist')}.`,
        cause: expect.objectContaining({ code: 'EACCES' }),
      })
    } finally {
      await chmod(site, 0o755)
    }
    await expect(readFiles(site)).resolves.toStrictEqual({
      'mutators/page.html': 'first',
      'index.html': 'first',
    })

    prepareBuild({ 'index.html': 'third' })
    await build({ outDir: site, root })

    await expect(readFiles(site)).resolves.toStrictEqual({
      'index.html': 'third',
    })
  })

  it('refuses files that someone put into a directory it built', async () => {
    let root = await copy('minimal')
    let site = path.join(root, 'site')
    prepareBuild({ 'index.html': 'first' })
    await build({ outDir: site, root })
    await writeFiles(site, { 'notes.md': 'Mine' })

    await expect(build({ outDir: site, root })).rejects.toThrow(
      `The output directory ${site} holds files that Moopress did not write or that have changed since, such as notes.md.`,
    )
    expect(vi.mocked(buildAstro).mock.calls).toHaveLength(1)
    await expect(readFiles(site)).resolves.toStrictEqual({
      'index.html': 'first',
      'notes.md': 'Mine',
    })
  })

  it('refuses another file with the name of a file it wrote', async () => {
    let root = await copy('minimal')
    let site = path.join(root, 'site')
    prepareBuild({ 'index.html': 'first' })
    await build({ outDir: site, root })
    await rename(site, path.join(root, 'site-before'))
    await writeFiles(site, { 'index.html': 'Mine' })

    await expect(build({ outDir: site, root })).rejects.toThrow(
      'have changed since, such as index.html.',
    )
    expect(vi.mocked(buildAstro).mock.calls).toHaveLength(1)
    await expect(readFiles(site)).resolves.toStrictEqual({
      'index.html': 'Mine',
    })
  })

  it('refuses a directory with files that it did not build', async () => {
    let root = await copy('minimal')
    let distribution = path.join(root, 'dist')
    await writeFiles(distribution, { 'index.js': 'export {}' })

    await expect(build({ outDir: distribution, root })).rejects.toThrow(
      `The output directory ${distribution} is not empty, and Moopress replaces only a directory it built.`,
    )
    expect(buildAstro).not.toHaveBeenCalled()
    await expect(readdir(distribution)).resolves.toStrictEqual(['index.js'])
  })

  it('copies the site to the directory that a link leads to', async () => {
    let root = await copy('minimal')
    let site = path.join(root, 'site')
    let shared = path.join(root, 'public')
    await mkdir(shared)
    await symlink(shared, site)
    prepareBuild({ 'stale/page.html': 'stale', 'index.html': 'first' })
    await build({ outDir: site, root })
    prepareBuild({ 'index.html': 'second' })

    let result = await build({ outDir: site, root })

    expect(result).toStrictEqual({ outDir: site })
    expect((await lstat(site)).isSymbolicLink()).toBe(true)
    await expect(readdir(shared)).resolves.toStrictEqual(['index.html'])
    await expect(readFiles(shared)).resolves.toStrictEqual({
      'index.html': 'second',
    })
    await expect(readRecords(root)).resolves.toStrictEqual([
      { files: await describeFiles(shared), directory: 'public' },
    ])
  })

  it('copies nothing when a link leads to .moopress/dist', async () => {
    let root = await copy('minimal')
    let built = path.join(root, '.moopress', 'dist')
    await mkdir(built, { recursive: true })
    await symlink(built, path.join(root, 'site'))
    prepareBuild({ 'index.html': 'page' })

    await build({ outDir: path.join(root, 'site'), root })

    await expect(readFiles(built)).resolves.toStrictEqual({
      'index.html': 'page',
    })
    expect(existsSync(path.join(root, '.moopress', 'outputs.json'))).toBe(false)
  })

  describe('with .moopress/dist that is a link', () => {
    let root = ''
    let shared = ''

    beforeEach(async () => {
      root = await copy('minimal')
      shared = path.join(root, 'shared')
      await mkdir(shared)
      await mkdir(path.join(root, '.moopress'))
      await symlink(shared, path.join(root, '.moopress', 'dist'))
    })

    it('keeps the files that the link leads to', async () => {
      await writeFiles(shared, { 'photos/one.txt': 'mine', 'two.txt': 'mine' })
      let site = path.join(root, 'site')
      prepareBuild({ 'index.html': 'page' })

      await build({ outDir: site, root })

      await expect(readFiles(site)).resolves.toStrictEqual({
        'index.html': 'page',
      })
      await expect(build({ root })).rejects.toThrow(
        `The output directory ${path.join(root, '.moopress', 'dist')} is not empty, and Moopress replaces only a directory it built. Remove the directory or choose another one.`,
      )
      expect(vi.mocked(buildAstro).mock.calls).toHaveLength(1)
      await expect(readFiles(shared)).resolves.toStrictEqual({
        'photos/one.txt': 'mine',
        'two.txt': 'mine',
      })
    })

    it('copies the site there as to any output directory', async () => {
      prepareBuild({ 'stale/page.html': 'stale', 'index.html': 'first' })
      await build({ root })
      prepareBuild({ 'index.html': 'second' })

      let result = await build({ root })

      expect(result).toStrictEqual({
        outDir: path.join(root, '.moopress', 'dist'),
      })
      await expect(readdir(shared)).resolves.toStrictEqual(['index.html'])
      await expect(readFiles(shared)).resolves.toStrictEqual({
        'index.html': 'second',
      })

      prepareBuild({ 'index.html': 'third' }, () =>
        writeFiles(shared, { 'new.txt': 'mine' }),
      )

      await expect(build({ root })).rejects.toThrow('such as new.txt.')
      await expect(readFiles(shared)).resolves.toStrictEqual({
        'index.html': 'second',
        'new.txt': 'mine',
      })
    })

    it('builds the site only in a directory of its own', async () => {
      let link = path.join(root, '.moopress', '.dist')
      await writeFiles(shared, { 'photo.txt': 'mine' })
      await symlink(shared, link)
      prepareBuild({ 'index.html': 'page' })

      await build({ outDir: path.join(root, 'site'), root })

      await expect(readFiles(shared)).resolves.toStrictEqual({
        'photo.txt': 'mine',
      })
      await expect(readFiles(link)).resolves.toStrictEqual({
        'index.html': 'page',
      })
    })
  })

  it('keeps a repository in .moopress/dist', async () => {
    let root = await copy('minimal')
    let built = path.join(root, '.moopress', 'dist')
    let files = { '.git/HEAD': 'ref: refs/heads/main', 'index.html': 'before' }
    await writeFiles(built, files)
    prepareBuild({ 'index.html': 'page' })

    await build({ outDir: path.join(root, 'site'), root })

    await expect(readFiles(built)).resolves.toStrictEqual(files)
    await expect(readFiles(path.join(root, 'site'))).resolves.toStrictEqual({
      'index.html': 'page',
    })
    await expect(build({ root })).rejects.toThrow('it holds .git.')
  })

  it('refuses .moopress/node_modules that is a link', async () => {
    let root = await copy('minimal')
    let modules = path.join(root, 'modules')
    let link = path.join(root, '.moopress', 'node_modules')
    await writeFiles(modules, { 'astro/package.json': 'mine' })
    await mkdir(path.join(root, '.moopress'))
    await symlink(modules, link)

    await expect(build({ root })).rejects.toThrow(`${link} is a link`)
    expect(buildAstro).not.toHaveBeenCalled()
    await expect(readFiles(modules)).resolves.toStrictEqual({
      'astro/package.json': 'mine',
    })
  })
})
