import {
  beforeAll,
  afterEach,
  afterAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { writeFile, rm } from 'node:fs/promises'
import path from 'node:path'

import type { LinkOptions } from '../../../app/utils/resolve-link'

import {
  getDocumentationFile,
  resolvePageImage,
  resolveImage,
  resolveLink,
} from '../../../app/utils/resolve-link'
import { createDirectory } from '../../helpers/create-directory'

/**
 * Root of the plugin in these tests.
 */
const ROOT = path.resolve('/projects/plugin-example')

/**
 * A mutator page of the plugin.
 */
const PAGE = path.join(ROOT, 'docs', 'await-removal.md')

/**
 * Places of a plugin with a repository, a changelog and a contributing guide.
 */
const OPTIONS: LinkOptions = {
  repository: {
    blobUrl: 'https://github.com/mootantjs/plugin-example/blob/main/',
    rawUrl: 'https://github.com/mootantjs/plugin-example/raw/main/',
    directory: '',
  },
  contributingFile: path.join(ROOT, 'contributing.md'),
  documentationDirectory: path.join(ROOT, 'docs'),
  changelogFile: path.join(ROOT, 'changelog.md'),
  getPageUrl: page => `/docs/${page}.md`,
  hasSiteIds: true,
  base: '/docs/',
  root: ROOT,
}

/**
 * Files of the plugin on GitHub, for images.
 */
const { rawUrl: RAW_URL } = OPTIONS.repository!

/**
 * Places of the same plugin in a directory of a repository with other packages.
 */
const MONOREPO: LinkOptions = {
  ...OPTIONS,
  repository: {
    blobUrl:
      'https://github.com/mootantjs/plugins/blob/main/packages/my%20one/',
    rawUrl: 'https://github.com/mootantjs/plugins/raw/main/packages/my%20one/',
    directory: 'packages/my one',
  },
}

/**
 * Space that text editors put in place of a usual one.
 */
const NO_BREAK_SPACE = '\u{A0}'

/**
 * Changelog in the format of changelogen, with headings that GitHub and the
 * site name differently.
 */
const CHANGELOG = [
  '# Changelog',
  '',
  '## v1.1.0',
  '',
  '### 🚀 Enhancements',
  '',
  '- Add a mutator',
  '',
  '#### ⚠️ Breaking Changes',
  '',
  '- ⚠️  Rename the option',
  '',
  '## v1.0.0',
  '',
  '### 🚀 Enhancements',
  '',
  '- Add the plugin',
  '',
  '### Notes on `code`, <b>HTML</b> and naïve café',
  '',
  '### ![Icon](./icon.png) Icons',
  '',
  'Unstable',
  '',
  '### ~~Un~~stable',
  '',
  '### 🎉',
  '',
  '> ## Quoted',
  '',
  '### Quoted',
  '',
  '# Older releases',
].join('\n')

let directory = ''

/**
 * Places of a plugin in the temporary directory.
 *
 * @returns Options of the links of the plugin.
 */
function getOptions(): LinkOptions {
  return {
    ...OPTIONS,
    contributingFile: path.join(directory, 'contributing.md'),
    documentationDirectory: path.join(directory, 'docs'),
    changelogFile: path.join(directory, 'changelog.md'),
    root: directory,
  }
}

describe('resolveLink', () => {
  beforeAll(async () => {
    directory = await createDirectory('links')
    await writeFile(path.join(directory, 'changelog.md'), CHANGELOG)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  afterAll(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  it('leads a link to a mutator page to the page of the mutator', () => {
    expect(resolveLink('./promise-all.md#changes', PAGE, OPTIONS)).toBe(
      '/docs/mutators/promise-all.md#changes',
    )
    expect(resolveLink('promise-all.md?view=1', PAGE, OPTIONS)).toBe(
      '/docs/mutators/promise-all.md?view=1',
    )
  })

  it('leads links to the changelog and the contributing guide to their pages', () => {
    expect(resolveLink('../changelog.md#v1', PAGE, OPTIONS)).toBe(
      '/docs/community/changelog.md#v1',
    )
    expect(resolveLink('../changelog.md?a=1', PAGE, OPTIONS)).toBe(
      '/docs/community/changelog.md?a=1',
    )
    expect(resolveLink('../contributing.md?a=1#setup', PAGE, OPTIONS)).toBe(
      '/docs/community/contributing.md?a=1#setup',
    )
    expect(
      resolveLink('./contributing.md', OPTIONS.changelogFile!, OPTIONS),
    ).toBe('/docs/community/contributing.md')
  })

  it('leads the GitHub anchors of the changelog to the ids of its page', () => {
    let options = getOptions()
    let page = path.join(directory, 'docs', 'await-removal.md')
    let links = {
      '../changelog.md#notes-on-code-html-and-na%C3%AFve-caf%C3%A9':
        '#v1.0.0-notes-on-code-html-and-na%C3%AFve-caf%C3%A9',
      '../changelog.md#notes-on-code-html-and-naïve-café':
        '#v1.0.0-notes-on-code-html-and-na%C3%AFve-caf%C3%A9',
      '../changelog.md#%EF%B8%8F-breaking-changes': '#v1.1.0-breaking-changes',
      '../changelog.md#-enhancements-1': '#v1.0.0-enhancements',
      '../changelog.md#-enhancements': '#v1.1.0-enhancements',
      '../changelog.md#unstable': '#v1.0.0-unstable',
      '../changelog.md#quoted-1': '#v1.0.0-quoted',
      '../changelog.md#-icons': '#v1.0.0-icons',
      '../changelog.md#v110': '#v1.1.0',
      '../changelog.md#changelog': '',
      '../changelog.md': '',
    }

    for (let [href, hash] of Object.entries(links)) {
      expect(resolveLink(href, page, options)).toBe(
        `/docs/community/changelog.md${hash}`,
      )
    }
  })

  it('keeps other anchors of the changelog', () => {
    let options = getOptions()
    let page = path.join(directory, 'docs', 'await-removal.md')

    for (let hash of [
      '#quoted',
      '#older-releases',
      '#v1.1.0',
      '#unknown',
      '#%E0%A4%A',
    ]) {
      expect(resolveLink(`../changelog.md${hash}`, page, options)).toBe(
        `/docs/community/changelog.md${hash}`,
      )
    }

    expect(resolveLink('./promise-all.md#v110', page, options)).toBe(
      '/docs/mutators/promise-all.md#v110',
    )
  })

  it('leads the anchors inside the changelog to the ids of its page', () => {
    let options = getOptions()

    expect(resolveLink('#v110', options.changelogFile!, options)).toBe(
      '#v1.1.0',
    )
    expect(resolveLink('#changelog', options.changelogFile!, options)).toBe('#')
    expect(resolveLink('#naïve-café', options.changelogFile!, options)).toBe(
      '#naïve-café',
    )
    expect(resolveLink('#', options.changelogFile!, options)).toBe('#')
    expect(resolveLink('#v110', PAGE, options)).toBe('#v110')
  })

  it('keeps the GitHub anchors of the changelog for Markdown without ids', () => {
    let options = { ...getOptions(), hasSiteIds: false }
    let page = path.join(directory, 'docs', 'await-removal.md')

    expect(resolveLink('../changelog.md#v110', page, options)).toBe(
      '/docs/community/changelog.md#v110',
    )
    expect(resolveLink('#v110', options.changelogFile!, options)).toBe('#v110')
    expect(resolveLink('#changelog', options.changelogFile!, options)).toBe(
      '#changelog',
    )
  })

  it('reads the changelog again when it changes', async () => {
    let options = getOptions()
    let file = path.join(directory, 'changelog.md')

    expect(resolveLink('#v110', file, options)).toBe('#v1.1.0')
    await writeFile(file, '## v1.1.0-beta.1\n\n## v1.1.0')
    expect(resolveLink('#v110', file, options)).toBe('#v1.1.0')
    expect(resolveLink('#v110-beta1', file, options)).toBe('#v1.1.0-beta.1')
    await writeFile(file, CHANGELOG)
    expect(resolveLink('#v110-beta1', file, options)).toBe('#v110-beta1')
  })

  it('finds the title of a changelog after HTML comments', async () => {
    let options = getOptions()
    let file = path.join(directory, 'changelog.md')
    await writeFile(file, `<!-- Generated by changelogen -->\n\n${CHANGELOG}`)

    expect(resolveLink('#changelog', file, options)).toBe('#')
    expect(resolveLink('#v110', file, options)).toBe('#v1.1.0')
    await writeFile(file, CHANGELOG)
  })

  it('keeps the anchors of a changelog that cannot be read', () => {
    let options = { ...getOptions(), changelogFile: directory }

    expect(resolveLink('#v110', directory, options)).toBe('#v110')
  })

  it('leads a link to another file of the plugin to GitHub', () => {
    expect(resolveLink('../index.ts', PAGE, OPTIONS)).toBe(
      'https://github.com/mootantjs/plugin-example/blob/main/index.ts',
    )
    expect(resolveLink('./nested../page.md', PAGE, OPTIONS)).toBe(
      'https://github.com/mootantjs/plugin-example/blob/main/docs/nested../page.md',
    )
    expect(resolveLink('..', PAGE, OPTIONS)).toBe(
      'https://github.com/mootantjs/plugin-example/blob/main/',
    )
    expect(resolveLink('./', PAGE, OPTIONS)).toBe(
      'https://github.com/mootantjs/plugin-example/blob/main/docs',
    )
    expect(resolveLink('notes/a:b.md?plain=1#L2', PAGE, OPTIONS)).toBe(
      'https://github.com/mootantjs/plugin-example/blob/main/docs/notes/a%3Ab.md?plain=1#L2',
    )
  })

  it('resolves links from the root of the repository', () => {
    expect(resolveLink('/docs/promise-all.md#changes', PAGE, OPTIONS)).toBe(
      '/docs/mutators/promise-all.md#changes',
    )
    expect(resolveLink('/changelog.md', PAGE, OPTIONS)).toBe(
      '/docs/community/changelog.md',
    )
    expect(resolveLink('/src/index.ts', PAGE, OPTIONS)).toBe(
      'https://github.com/mootantjs/plugin-example/blob/main/src/index.ts',
    )
  })

  it('leads links to other packages of the repository to GitHub', () => {
    let links = {
      '../../other/my%20file.md#a':
        'https://github.com/mootantjs/plugins/blob/main/packages/other/my%20file.md#a',
      '../src/index.ts':
        'https://github.com/mootantjs/plugins/blob/main/packages/my%20one/src/index.ts',
      '../../../readme.md?plain=1':
        'https://github.com/mootantjs/plugins/blob/main/readme.md?plain=1',
      '/docs/promise-all.md':
        'https://github.com/mootantjs/plugins/blob/main/docs/promise-all.md',
      '/packages/my%20one/docs/promise-all.md': '/docs/mutators/promise-all.md',
      '/packages/my%20one/contributing.md': '/docs/community/contributing.md',
      '../../..': 'https://github.com/mootantjs/plugins/blob/main/',
      './promise-all.md': '/docs/mutators/promise-all.md',
    }

    for (let [href, url] of Object.entries(links)) {
      expect(resolveLink(href, PAGE, MONOREPO)).toBe(url)
    }
  })

  it('counts directories of the repository that the disk does not have', () => {
    let root = path.resolve('/plugin')
    let options = {
      ...MONOREPO,
      documentationDirectory: path.join(root, 'docs'),
      contributingFile: null,
      changelogFile: null,
      root,
    }

    expect(
      resolveLink('../../../readme.md', path.join(root, 'docs/a.md'), options),
    ).toBe('https://github.com/mootantjs/plugins/blob/main/readme.md')
  })

  it('finds the pages of a docs directory out of the plugin root', () => {
    let documentationDirectory = path.resolve(ROOT, '../../docs/example')
    let page = path.join(documentationDirectory, 'await-removal.md')
    let options = { ...MONOREPO, documentationDirectory }

    expect(resolveLink('./promise-all.md', page, options)).toBe(
      '/docs/mutators/promise-all.md',
    )
    expect(resolveLink('/docs/example/promise-all.md', PAGE, options)).toBe(
      '/docs/mutators/promise-all.md',
    )
    expect(resolveLink('./notes/a.md', page, options)).toBe(
      'https://github.com/mootantjs/plugins/blob/main/docs/example/notes/a.md',
    )
    expect(
      resolveLink('./promise-all.md', page, { ...options, repository: null }),
    ).toBe('/docs/mutators/promise-all.md')
  })

  it('keeps links from the root that name a page of the site', () => {
    for (let href of [
      '/',
      '/docs/',
      '/mutators',
      '/docs/mutators/promise-all?a=1#changes',
      '/mutators/promise-all#changes',
      '/guide/getting-started/',
      '/docs/community/changelog#v110',
    ]) {
      expect(resolveLink(href, PAGE, OPTIONS)).toBe(href)
    }

    expect(
      resolveLink('/mutators/promise-all', PAGE, {
        ...OPTIONS,
        base: '/mutators/',
      }),
    ).toBe('/mutators/promise-all')
    expect(resolveLink('/mutators/promise-all.ts', PAGE, OPTIONS)).toBe(
      'https://github.com/mootantjs/plugin-example/blob/main/mutators/promise-all.ts',
    )
    expect(resolveLink('/src/promises', PAGE, OPTIONS)).toBe(
      'https://github.com/mootantjs/plugin-example/blob/main/src/promises',
    )
    expect(resolveLink('../mutators', PAGE, OPTIONS)).toBe(
      'https://github.com/mootantjs/plugin-example/blob/main/mutators',
    )
  })

  it('reads a percent sign that is no escape as a part of the name', () => {
    expect(resolveLink('./100%.md', PAGE, OPTIONS)).toBe(
      '/docs/mutators/100%25.md',
    )
    expect(resolveLink('../100%%20of 5%.ts', PAGE, OPTIONS)).toBe(
      'https://github.com/mootantjs/plugin-example/blob/main/100%25%20of%205%25.ts',
    )
    expect(resolveLink('../caf%E9.ts', PAGE, OPTIONS)).toBe(
      'https://github.com/mootantjs/plugin-example/blob/main/caf%25E9.ts',
    )
  })

  it('gives no address to links to files without a repository', () => {
    let options = { ...OPTIONS, repository: null }

    expect(resolveLink('../index.ts', PAGE, options)).toBeNull()
    expect(resolveLink('/src/index.ts', PAGE, options)).toBeNull()
    expect(resolveLink('./promise-all.md', PAGE, options)).toBe(
      '/docs/mutators/promise-all.md',
    )
    expect(resolveLink('/docs/promise-all.md', PAGE, options)).toBe(
      '/docs/mutators/promise-all.md',
    )
  })

  it('leads links to files named as missing community pages to GitHub', () => {
    let options = { ...OPTIONS, contributingFile: null, changelogFile: null }

    expect(resolveLink('../changelog.md', PAGE, options)).toBe(
      'https://github.com/mootantjs/plugin-example/blob/main/changelog.md',
    )
    expect(resolveLink('../contributing.md', PAGE, options)).toBe(
      'https://github.com/mootantjs/plugin-example/blob/main/contributing.md',
    )
  })

  it.each(['/', '/work'])('resolves links the same in %s', current => {
    let changelog = path.join(ROOT, 'changelog.md')
    vi.spyOn(process, 'cwd').mockReturnValue(current)

    expect(resolveLink('../../issues', changelog, OPTIONS)).toBe(
      'https://github.com/mootantjs/plugin-example/issues',
    )
    expect(resolveLink('../../../../../issues/7#note', PAGE, MONOREPO)).toBe(
      'https://github.com/mootantjs/plugins/issues/7#note',
    )
    expect(resolvePageImage('../panel.png', PAGE, MONOREPO)).toBe(
      '../panel.png',
    )
    expect(resolveImage('../../logo.png', PAGE, MONOREPO)).toBe(
      'https://github.com/mootantjs/plugins/raw/main/packages/logo.png',
    )
  })

  it('leads a link above the repository to a page with any name', () => {
    expect(
      resolveLink('../../../parent/repo', path.join(ROOT, 'a.md'), OPTIONS),
    ).toBe('https://github.com/mootantjs/parent/repo')
  })

  it('leads links above the repository to the pages of GitHub', () => {
    let changelog = OPTIONS.changelogFile!

    expect(resolveLink('../../issues', changelog, OPTIONS)).toBe(
      'https://github.com/mootantjs/plugin-example/issues',
    )
    expect(resolveLink('../../compare/v1...v2', changelog, OPTIONS)).toBe(
      'https://github.com/mootantjs/plugin-example/compare/v1...v2',
    )
    expect(resolveLink('../../../../../issues/7#note', PAGE, MONOREPO)).toBe(
      'https://github.com/mootantjs/plugins/issues/7#note',
    )
  })

  it('keeps links out of a plugin without a repository', () => {
    let options = { ...OPTIONS, repository: null }

    for (let href of ['../../other/readme.md', '../..', '/../readme.md']) {
      expect(resolveLink(href, PAGE, options)).toBe(href)
    }
  })

  it('keeps absolute links and links inside the page', () => {
    for (let href of [
      'https://mootant.org/100%',
      `${NO_BREAK_SPACE}https://mootant.org/`,
      'HTTPS://mootant.org/',
      '//mootant.org/guide',
      'mailto:team@example.org',
      '#changes',
      '?tab=1',
      '',
    ]) {
      expect(resolveLink(href, PAGE, OPTIONS)).toBe(href)
    }
  })

  it('keeps links with an encoded slash', () => {
    expect(resolveLink('./a%2Fb.md', PAGE, OPTIONS)).toBe('./a%2Fb.md')
  })
})

describe('resolveImage', () => {
  it('leads a relative image of the plugin to GitHub', () => {
    expect(resolveImage('./images/flow.png', PAGE, OPTIONS)).toBe(
      `${RAW_URL}docs/images/flow.png`,
    )
    expect(resolveImage('../my chart.svg?v=1#a', PAGE, OPTIONS)).toBe(
      `${RAW_URL}my%20chart.svg?v=1#a`,
    )
    expect(resolveImage('./100%.png', PAGE, OPTIONS)).toBe(
      `${RAW_URL}docs/100%25.png`,
    )
  })

  it('leads an image from the root of the repository to GitHub', () => {
    expect(resolveImage('/assets/flow.png', PAGE, OPTIONS)).toBe(
      `${RAW_URL}assets/flow.png`,
    )
    expect(resolveImage('/mutators', PAGE, OPTIONS)).toBe(`${RAW_URL}mutators`)
    expect(resolveImage('/assets/flow.png', PAGE, MONOREPO)).toBe(
      'https://github.com/mootantjs/plugins/raw/main/assets/flow.png',
    )
    expect(resolveImage('../../other/flow.png', PAGE, MONOREPO)).toBe(
      'https://github.com/mootantjs/plugins/raw/main/packages/other/flow.png',
    )
  })

  it('keeps other images', () => {
    let withoutRepository = { ...OPTIONS, repository: null }

    for (let source of ['https://example.com/flow.png', 'a%2Fb.png']) {
      expect(resolveImage(source, PAGE, OPTIONS)).toBe(source)
      expect(resolveImage(source, PAGE, withoutRepository)).toBe(source)
    }

    expect(resolveImage('../../other/flow.png', PAGE, withoutRepository)).toBe(
      '../../other/flow.png',
    )
  })

  it('gives no address to an image of the plugin without a repository', () => {
    let withoutRepository = { ...OPTIONS, repository: null }

    expect(
      resolveImage('./images/flow.png', PAGE, withoutRepository),
    ).toBeNull()
    expect(resolveImage('../flow.png#a', PAGE, withoutRepository)).toBeNull()
    expect(resolveImage('/flow.png', PAGE, withoutRepository)).toBeNull()
  })
})

describe('resolvePageImage', () => {
  it('writes the path from the page to an image of the plugin', () => {
    let sources = {
      '/packages/my%20one/docs/images/a.png': './images/a.png',
      '../my chart.svg?raw=true#a': '../my%20chart.svg',
      './images/flow%402x.png': './images/flow@2x.png',
      '/packages/my%20one/logo.svg': '../logo.svg',
      './images/flow.png': './images/flow.png',
      'images/flow.png': './images/flow.png',
      './caf%E9.png': './caf%25E9.png',
      './100%.png': './100%25.png',
      './a:b.PNG': './a:b.PNG',
    }

    for (let [source, url] of Object.entries(sources)) {
      expect(resolvePageImage(source, PAGE, MONOREPO)).toBe(url)
    }
  })

  it('leads an image of another package of the repository to GitHub', () => {
    expect(resolvePageImage('/assets/logo.svg?v=1', PAGE, MONOREPO)).toBe(
      'https://github.com/mootantjs/plugins/raw/main/assets/logo.svg?v=1',
    )
    expect(resolvePageImage('../../other/100%.png', PAGE, MONOREPO)).toBe(
      'https://github.com/mootantjs/plugins/raw/main/packages/other/100%25.png',
    )
    expect(
      resolvePageImage('../../raw/v1/a.png', OPTIONS.changelogFile!, OPTIONS),
    ).toBe('https://github.com/mootantjs/plugin-example/raw/v1/a.png')
  })

  it('leads an image in a format that Astro does not read to GitHub', () => {
    let withoutRepository = { ...OPTIONS, repository: null }

    for (let file of ['a.png.ico', 'a.apng']) {
      expect(resolvePageImage(`./${file}`, PAGE, OPTIONS)).toBe(
        `${RAW_URL}docs/${file}`,
      )
    }
    expect(resolvePageImage('./a.ico', PAGE, withoutRepository)).toBe('./a.ico')
  })

  it('reads an image from the root of a plugin without a repository', () => {
    let withoutRepository = { ...OPTIONS, repository: null }

    expect(resolvePageImage('/assets/a.svg', PAGE, withoutRepository)).toBe(
      '../assets/a.svg',
    )
  })

  it('reads an image next to a page of docs out of the plugin root', () => {
    let documentationDirectory = path.resolve(ROOT, '../../docs/example')
    let page = path.join(documentationDirectory, 'await-removal.md')
    let options = { ...MONOREPO, documentationDirectory }

    expect(resolvePageImage('./images/a.png', page, options)).toBe(
      './images/a.png',
    )
    expect(
      resolvePageImage('./images/a.png', page, {
        ...options,
        repository: null,
      }),
    ).toBe('./images/a.png')
  })

  it('keeps other images but a percent sign that is no escape', () => {
    let withoutRepository = { ...OPTIONS, repository: null }
    let sources = {
      'https://example.com/100%.png?a=%20b':
        'https://example.com/100%25.png?a=%20b',
      'https://example.com/a.png': 'https://example.com/a.png',
      '../../other/100%.png': '../../other/100%25.png',
      'a%2Fb.png': 'a%2Fb.png',
    }

    for (let [source, url] of Object.entries(sources)) {
      expect(resolvePageImage(source, PAGE, withoutRepository)).toBe(url)
    }
  })
})

describe('getDocumentationFile', () => {
  it('names the page of the docs that a link leads to', () => {
    expect(getDocumentationFile('./nope.md#changes', PAGE, OPTIONS)).toBe(
      'nope.md',
    )
    expect(getDocumentationFile('/docs/100%.md', PAGE, OPTIONS)).toBe('100%.md')
    expect(
      getDocumentationFile(
        'docs/my%20page.md',
        OPTIONS.changelogFile!,
        OPTIONS,
      ),
    ).toBe('my page.md')
  })

  it('names no page for other links', () => {
    let options = { ...OPTIONS, documentationDirectory: ROOT }

    for (let href of [
      'https://example.com/docs/nope.md',
      '/mutators/nope',
      './notes/nope.md',
      '../nope.md',
      './nope.ts',
      '#nope.md',
    ]) {
      expect(getDocumentationFile(href, PAGE, OPTIONS)).toBeNull()
    }

    expect(getDocumentationFile('/changelog.md', PAGE, options)).toBeNull()
    expect(getDocumentationFile('/contributing.md', PAGE, options)).toBeNull()
  })
})
