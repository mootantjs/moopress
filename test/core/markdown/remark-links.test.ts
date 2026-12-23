import {
  afterEach,
  beforeAll,
  afterAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { rm } from 'node:fs/promises'
import path from 'node:path'

import type { LinkOptions } from '../../../core/markdown/remark-links'

import { remarkLinks } from '../../../core/markdown/remark-links'
import { createDirectory } from '../../helpers/create-directory'
import { createRenderer } from '../../helpers/create-renderer'
import { writeFiles } from '../../helpers/write-files'

/**
 * Root of the plugin in these tests.
 */
const ROOT = path.resolve('/projects/plugin-example')

/**
 * A mutator page of the plugin.
 */
const PAGE = path.join(ROOT, 'docs', 'await-removal.md')

/**
 * The changelog of the plugin.
 */
const CHANGELOG = path.join(ROOT, 'changelog.md')

/**
 * Plugin fixture, whose changelog the links to headings read.
 */
const FIXTURE = path.resolve('test/fixtures/plugin')

/**
 * Files of the plugin on GitHub.
 */
const BLOB_URL = 'https://github.com/mootantjs/plugin-example/blob/main/'

/**
 * Files of the plugin on GitHub, for images.
 */
const RAW_URL = 'https://github.com/mootantjs/plugin-example/raw/main/'

/**
 * Repository with the plugin in a directory of its own.
 */
const MONOREPO: LinkOptions['repository'] = {
  blobUrl: 'https://github.com/mootantjs/plugins/blob/main/packages/example/',
  rawUrl: 'https://github.com/mootantjs/plugins/raw/main/packages/example/',
  directory: 'packages/example',
}

/**
 * Prepares a renderer of the files of the plugin. The properties that Astro
 * gets for an image, which the HTML has as JSON, come as attributes in
 * alphabetical order after the word `astro`.
 *
 * @param options - Settings that differ from a plugin with a repository.
 * @returns Function that renders Markdown as the file at the given path when
 *   one is given.
 */
async function createLinkRenderer(
  options: Partial<LinkOptions>,
): Promise<(markdown: string, file?: string) => Promise<string>> {
  let render = await createRenderer({
    remarkPlugins: [
      [
        remarkLinks,
        {
          repository: { blobUrl: BLOB_URL, rawUrl: RAW_URL, directory: '' },
          contributingFile: path.join(ROOT, 'contributing.md'),
          documentationDirectory: path.join(ROOT, 'docs'),
          changelogFile: CHANGELOG,
          root: ROOT,
          base: '/',
          ...options,
        } satisfies LinkOptions,
      ],
    ],
  })
  return async (markdown, file) => {
    let { html } = await render(markdown, file)
    return html.replaceAll(
      /__ASTRO_IMAGE_="(?<json>[^"]*)"/gu,
      (_, json: string) => {
        let { index, ...properties } = JSON.parse(
          json.replaceAll('&#x22;', '"'),
        ) as Record<string, unknown>
        let attributes = Object.entries(properties)
          .map(([name, value]) => `${name}=${JSON.stringify(value)}`)
          .toSorted((first, second) => first.localeCompare(second))
        return ['astro', ...attributes].join(' ')
      },
    )
  }
}

/**
 * Renders Markdown with links as a file of the plugin.
 *
 * @param markdown - Markdown with links.
 * @param file - File the Markdown comes from, or nothing for none.
 * @param options - Settings that differ from a plugin with a repository.
 * @returns HTML of the Markdown.
 */
async function renderLinks(
  markdown: string,
  file: undefined | string,
  options: Partial<LinkOptions> = {},
): Promise<string> {
  let render = await createLinkRenderer(options)
  return render(markdown, file)
}

describe('remarkLinks', () => {
  it('links mutator pages to their pages on the site', async () => {
    await expect(
      renderLinks(
        '[a](./promise-all.md) [b](promise-all.md#options) [c](catch-removal.md?tab=1#top) [d](./await-removal.md)',
        PAGE,
        { base: '/react/' },
      ),
    ).resolves.toBe(
      '<p><a href="/react/mutators/promise-all">a</a> <a href="/react/mutators/promise-all#options">b</a> <a href="/react/mutators/catch-removal?tab=1#top">c</a> <a href="/react/mutators/await-removal">d</a></p>',
    )
  })

  it('links mutator pages from the changelog in the root', async () => {
    await expect(
      renderLinks(
        '[a](docs/promise-all.md) [b](./docs/promise-all.md#options)',
        CHANGELOG,
      ),
    ).resolves.toBe(
      '<p><a href="/mutators/promise-all">a</a> <a href="/mutators/promise-all#options">b</a></p>',
    )
  })

  it('links the changelog and the contributing guide to their pages', async () => {
    await expect(
      renderLinks(
        '[a](../changelog.md#v1.0.0) [b](../contributing.md?tab=1#development)',
        PAGE,
        { base: '/docs/' },
      ),
    ).resolves.toBe(
      '<p><a href="/docs/community/changelog#v1.0.0">a</a> <a href="/docs/community/contributing?tab=1#development">b</a></p>',
    )
  })

  it('leads the GitHub anchors of the changelog to the ids of its page', async () => {
    let options = {
      documentationDirectory: path.join(FIXTURE, 'docs'),
      changelogFile: path.join(FIXTURE, 'changelog.md'),
      root: FIXTURE,
    }

    await expect(
      renderLinks(
        '[a](../changelog.md#v110) [b](../changelog.md#-features-1) [c](../changelog.md#changelog)',
        path.join(FIXTURE, 'docs', 'promise-all.md'),
        options,
      ),
    ).resolves.toBe(
      '<p><a href="/community/changelog#v1.1.0">a</a> <a href="/community/changelog#v1.1.0-features">b</a> <a href="/community/changelog">c</a></p>',
    )
    await expect(
      renderLinks(
        '[a](#v120) [b](#changelog) [c](#v1.2.0) [d](#)',
        options.changelogFile,
        options,
      ),
    ).resolves.toBe(
      '<p><a href="#v1.2.0">a</a> <a href="#">b</a> <a href="#v1.2.0">c</a> <a href="#">d</a></p>',
    )
  })

  it('links other files of the plugin to GitHub', async () => {
    await expect(
      renderLinks(
        [
          '[a](../readme.md) [b](../index.ts) [c](nested/guide.md)',
          '[d](../) [e](<../src/my file.ts>) [f](../src/a%23b.ts?plain=1#L2)',
          '[g](./images/flow.png) [h](./)',
        ].join('\n'),
        PAGE,
      ),
    ).resolves.toBe(
      [
        `<p><a href="${BLOB_URL}readme.md">a</a> <a href="${BLOB_URL}index.ts">b</a> <a href="${BLOB_URL}docs/nested/guide.md">c</a>`,
        `<a href="${BLOB_URL}">d</a> <a href="${BLOB_URL}src/my%20file.ts">e</a> <a href="${BLOB_URL}src/a%23b.ts?plain=1#L2">f</a>`,
        `<a href="${BLOB_URL}docs/images/flow.png">g</a> <a href="${BLOB_URL}docs">h</a></p>`,
      ].join('\n'),
    )
    await expect(renderLinks('[a](./readme.md)', CHANGELOG)).resolves.toBe(
      `<p><a href="${BLOB_URL}readme.md">a</a></p>`,
    )
  })

  it('turns links to other files into text without a repository', async () => {
    await expect(
      renderLinks(
        [
          '[a](../readme.md) [**b**](../index.ts) [](../index.ts) [c](./promise-all.md)',
          '[d][readme] [readme][] [readme] [e][page] [f][missing]',
          '',
          '> [readme]: ../readme.md',
          '',
          '[page]: ./promise-all.md',
        ].join('\n'),
        PAGE,
        { repository: null },
      ),
    ).resolves.toBe(
      [
        '<p>a <strong>b</strong>  <a href="/mutators/promise-all">c</a>',
        'd readme readme <a href="/mutators/promise-all">e</a> [f][missing]</p>',
        '<blockquote>',
        '</blockquote>',
      ].join('\n'),
    )
  })

  it('leads a link and an image with one definition to their own places', async () => {
    let markdown = [
      '[![a][flow]][Flow] ![b][flow]',
      '',
      '[flow]: ./flow.png "Flow"',
      '[flow]: ./other.png',
    ].join('\n')
    let images = [
      '<img astro alt="a" src="./flow.png" title="Flow">',
      '<img astro alt="b" src="./flow.png" title="Flow">',
    ]

    await expect(renderLinks(markdown, PAGE)).resolves.toBe(
      `<p><a href="${BLOB_URL}docs/flow.png" title="Flow">${images[0]}</a> ${images[1]}</p>`,
    )
    await expect(
      renderLinks(markdown, PAGE, { repository: null }),
    ).resolves.toBe(`<p>${images.join(' ')}</p>`)
  })

  it('links a file named as the changelog to GitHub when there is none', async () => {
    await expect(
      renderLinks('[a](../changelog.md)', PAGE, { changelogFile: null }),
    ).resolves.toBe(`<p><a href="${BLOB_URL}changelog.md">a</a></p>`)
  })

  it('links from the root of the repository and to its other packages', async () => {
    await expect(
      renderLinks(
        [
          '[a](/packages/example/docs/promise-all.md#options)',
          '[b](/docs/guide.md)',
          '[c](../../../readme.md)',
          '[d](/react/mutators/promise-all)',
          '[e](../../../../../issues)',
        ].join('\n'),
        PAGE,
        { repository: MONOREPO, base: '/react/' },
      ),
    ).resolves.toBe(
      [
        '<p><a href="/react/mutators/promise-all#options">a</a>',
        '<a href="https://github.com/mootantjs/plugins/blob/main/docs/guide.md">b</a>',
        '<a href="https://github.com/mootantjs/plugins/blob/main/readme.md">c</a>',
        '<a href="/react/mutators/promise-all">d</a>',
        '<a href="https://github.com/mootantjs/plugins/issues">e</a></p>',
      ].join('\n'),
    )
  })

  it('keeps absolute links and links inside the page', async () => {
    let links = [
      'https://mootant.org/mutators#skipped-changes',
      'mailto:to@example.com',
      '/guide/getting-started',
      '//cdn.example.com/script.js',
      '#changes',
      '?tab=1',
      'a%2Fb.md',
    ]

    await expect(
      renderLinks(links.map(link => `[a](${link})`).join(' '), PAGE),
    ).resolves.toBe(
      `<p>${links.map(link => `<a href="${link}">a</a>`).join(' ')}</p>`,
    )
  })

  it('gives Astro the images of the plugin and takes others from GitHub', async () => {
    await expect(
      renderLinks(
        [
          '![a](./a.png) ![b][b] ![c](/packages/example/c.svg?raw=true)',
          '![d](/assets/d.png) ![e](../../other/e.png) ![f](https://a.b/f.png)',
          '',
          '[b]: b.png',
        ].join('\n'),
        PAGE,
        { repository: MONOREPO },
      ),
    ).resolves.toBe(
      [
        '<p><img astro alt="a" src="./a.png"> <img astro alt="b" src="./b.png"> <img astro alt="c" src="../c.svg">',
        '<img src="https://github.com/mootantjs/plugins/raw/main/assets/d.png" alt="d"> <img src="https://github.com/mootantjs/plugins/raw/main/packages/other/e.png" alt="e"> <img src="https://a.b/f.png" alt="f"></p>',
      ].join('\n'),
    )
  })

  it('reads a percent sign that is no escape as a part of the address', async () => {
    await expect(
      renderLinks(
        [
          '![a](https://img.shields.io/badge/coverage-100%-green) ![b](./100%.png) ![c][c]',
          '[d](./100%.md) [e](../5%/a.ts) [f](https://a.b/100%)',
          '',
          '[c]: ../50%.png',
        ].join('\n'),
        PAGE,
      ),
    ).resolves.toBe(
      [
        '<p><img src="https://img.shields.io/badge/coverage-100%25-green" alt="a"> <img astro alt="b" src="./100%.png"> <img astro alt="c" src="../50%.png">',
        `<a href="/mutators/100%25">d</a> <a href="${BLOB_URL}5%25/a.ts">e</a> <a href="https://a.b/100%25">f</a></p>`,
      ].join('\n'),
    )
  })

  it('changes the addresses in raw HTML', async () => {
    await expect(
      renderLinks(
        [
          '<picture>',
          '  <source srcset="./dark.png 1x, ./dark-2.png 2x">',
          '  <img src="../light.png" alt="A">',
          '</picture>',
          '',
          'See <a href="./promise-all.md#options">it</a>, <a id="b" href=\'../index.ts\'>code</a>.',
        ].join('\n'),
        PAGE,
      ),
    ).resolves.toBe(
      [
        '<picture>',
        `  <source srcset="${RAW_URL}docs/dark.png 1x, ${RAW_URL}docs/dark-2.png 2x">`,
        `  <img src="${RAW_URL}light.png" alt="A">`,
        '</picture>',
        `<p>See <a href="/mutators/promise-all#options">it</a>, <a id="b" href="${BLOB_URL}index.ts">code</a>.</p>`,
      ].join('\n'),
    )
    await expect(
      renderLinks(
        'See <a id="b" href="../index.ts">code</a> and <video src="./a.mp4"></video>.',
        PAGE,
        { repository: null },
      ),
    ).resolves.toBe(
      '<p>See <a id="b">code</a> and <video src="./a.mp4"></video>.</p>',
    )
  })

  it('gives Astro an image of raw HTML with its attributes', async () => {
    await expect(
      renderLinks(
        [
          '  <img src="./a.png" alt="A &quot;b&quot;" class="wide" data-c="1">  ',
          '',
          'Text <img alt="" src=" /docs/a.png "> and <a href="https://a.b"><img src="b.png"></a>.',
        ].join('\n'),
        PAGE,
      ),
    ).resolves.toBe(
      [
        String.raw`<img astro alt="A \"b\"" class="wide" data-c="1" src="./a.png">`,
        '<p>Text <img astro alt="" src="./a.png"> and <a href="https://a.b"><img astro src="./b.png"></a>.</p>',
      ].join('\n'),
    )
  })

  it('keeps the size of an image of raw HTML', async () => {
    await expect(
      renderLinks(
        [
          '<img src="./a.png" width="300">',
          '<img src="./b.png" width="300px" height="50">',
          '<img src="./c.png" width="auto" height="50%">',
          '<img src="./c.png" width="0" height="-1">',
          '<img src="./d.png" width="50%" height="50">',
          '<img src="./e.png" width="50%" style="border: 0">',
          '<img src="./f.png" width="300" srcset="./g.png 2x">',
        ].join('\n\n'),
        PAGE,
      ),
    ).resolves.toBe(
      [
        '<img astro densities=[1,2] src="./a.png" width=300>',
        '<img astro densities=[1,2] height=50 src="./b.png" width=300>',
        '<img astro src="./c.png">',
        '<img astro src="./c.png">',
        '<img astro src="./d.png" style="width: 50%">',
        '<img astro src="./e.png" style="width: 50%; border: 0">',
        `<img astro src="./f.png" srcset="${RAW_URL}docs/g.png 2x" width=300>`,
      ].join('\n'),
    )
  })

  it('keeps an image of raw HTML that Astro does not copy', async () => {
    await expect(
      renderLinks(
        [
          '<img src="https://a.b/a.png" width="300">',
          '<img src="/assets/a.png" width="300">',
          '<img src="./a.ico">',
        ].join('\n\n'),
        PAGE,
        { repository: MONOREPO },
      ),
    ).resolves.toBe(
      [
        '<img src="https://a.b/a.png" width="300">',
        '<img src="https://github.com/mootantjs/plugins/raw/main/assets/a.png" width="300">',
        '<img src="https://github.com/mootantjs/plugins/raw/main/packages/example/docs/a.ico">',
      ].join('\n'),
    )
  })

  it('keeps an image of raw HTML without an address', async () => {
    let html = '<img alt="No address">'

    await expect(renderLinks(html, PAGE)).resolves.toBe(html)
    await expect(renderLinks(html, PAGE, { repository: null })).resolves.toBe(
      html,
    )
  })

  it('keeps the links of Markdown without a file', async () => {
    await expect(
      renderLinks('[a](./promise-all.md) [b](../readme.md)', undefined),
    ).resolves.toBe(
      '<p><a href="./promise-all.md">a</a> <a href="../readme.md">b</a></p>',
    )
  })

  describe('with the files of the docs', () => {
    let directory = ''

    beforeAll(async () => {
      directory = await createDirectory('docs')
      await writeFiles(directory, { 'docs/timer-delay.md': 'Text' })
    })

    afterEach(() => {
      vi.restoreAllMocks()
    })

    afterAll(async () => {
      await rm(directory, { recursive: true, force: true })
    })

    it('warns once about each page that the docs do not have', async () => {
      let warn = vi.spyOn(console, 'warn').mockReturnValue(undefined)
      let file = path.join(directory, 'docs', 'timer-delay.md')
      let name = path.relative('.', file)

      await expect(
        renderLinks(
          [
            '[a](./nope.md#a) [b](nope.md) [c][case] <a href="/docs/gone.md">d</a>',
            '[e](./timer-delay.md) [f](./notes/nope.md) [g](/mutators/nope)',
            '',
            '[case]: ./Timer-Delay.md',
          ].join('\n'),
          file,
          {
            documentationDirectory: path.join(directory, 'docs'),
            root: directory,
          },
        ),
      ).resolves.toContain('<a href="/mutators/nope#a">a</a>')
      expect(warn.mock.calls).toStrictEqual(
        [
          ['./nope.md#a', 'nope.md'],
          ['./Timer-Delay.md', 'Timer-Delay.md'],
          ['/docs/gone.md', 'gone.md'],
        ].map(([href, page]) => [
          `moopress: ${name}: The link ${href} leads to no page, because docs has no ${page}. Check the spelling and the letter case, or add the page.`,
        ]),
      )
    })

    it('finds a page that appears while the server runs', async () => {
      let warn = vi.spyOn(console, 'warn').mockReturnValue(undefined)
      let file = path.join(directory, 'changelog.md')
      let render = await createLinkRenderer({
        documentationDirectory: path.join(directory, 'docs'),
        root: directory,
      })

      await render('[a](docs/timer-order.md)', file)
      await writeFiles(directory, { 'docs/timer-order.md': 'Text' })
      await render('[a](docs/timer-order.md)', file)

      expect(warn).toHaveBeenCalledExactlyOnceWith(
        expect.stringContaining('The link docs/timer-order.md leads'),
      )
    })
  })
})
