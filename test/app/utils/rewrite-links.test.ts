import { describe, expect, it } from 'vitest'
import path from 'node:path'

import type { LinkOptions } from '../../../app/utils/resolve-link'

import { rewriteLinks } from '../../../app/utils/rewrite-links'

/**
 * Root of the plugin in these tests.
 */
const ROOT = path.resolve('/projects/plugin-example')

/**
 * A mutator page of the plugin.
 */
const PAGE = path.join(ROOT, 'docs', 'await-removal.md')

/**
 * Files of the plugin on GitHub.
 */
const BLOB_URL = 'https://github.com/mootantjs/plugin-example/blob/main/'

/**
 * Files of the plugin on GitHub, for images.
 */
const RAW_URL = 'https://github.com/mootantjs/plugin-example/raw/main/'

/**
 * Places of a plugin with a repository, a changelog and a contributing guide.
 */
const OPTIONS: LinkOptions = {
  repository: { blobUrl: BLOB_URL, rawUrl: RAW_URL, directory: '' },
  getPageUrl: page => `https://example.mootant.org/${page}.md`,
  contributingFile: path.join(ROOT, 'contributing.md'),
  documentationDirectory: path.join(ROOT, 'docs'),
  changelogFile: path.join(ROOT, 'changelog.md'),
  hasSiteIds: false,
  root: ROOT,
  base: '/',
}

/**
 * Byte order mark, which some editors put at the start of a file.
 */
const BYTE_ORDER_MARK = '\u{FEFF}'

/**
 * Places of a plugin without a repository.
 */
const WITHOUT_REPOSITORY: LinkOptions = { ...OPTIONS, repository: null }

describe('rewriteLinks', () => {
  it('changes inline links and keeps their text and titles', () => {
    expect(
      rewriteLinks(
        'See [promise-all](./promise-all.md#changes) and [readme](../readme.md "Readme").\n',
        PAGE,
        OPTIONS,
      ),
    ).toBe(
      `See [promise-all](https://example.mootant.org/mutators/promise-all.md#changes) and [readme](${BLOB_URL}readme.md "Readme").\n`,
    )
  })

  it('leads links to the changelog and the contributing guide to their pages', () => {
    expect(
      rewriteLinks(
        '[log](../changelog.md#v1) and [guide](../contributing.md)',
        PAGE,
        OPTIONS,
      ),
    ).toBe(
      '[log](https://example.mootant.org/community/changelog.md#v1) and [guide](https://example.mootant.org/community/contributing.md)',
    )
  })

  it('changes links in tables and in angle brackets', () => {
    expect(
      rewriteLinks(
        '| Mutator | Source |\n| - | - |\n| [catch](catch-removal.md) | [index](<../index.ts>) |\n',
        PAGE,
        OPTIONS,
      ),
    ).toBe(
      `| Mutator | Source |\n| - | - |\n| [catch](https://example.mootant.org/mutators/catch-removal.md) | [index](<${BLOB_URL}index.ts>) |\n`,
    )
  })

  it('changes definitions and leads images to their files on GitHub', () => {
    expect(
      rewriteLinks(
        [
          'Read [the changes][log], see ![logo][logo] and ![flow](./images/flow.png "Flow").',
          '',
          '[log]: ../changelog.md',
          '[logo]: <../my logo.svg>',
          '',
        ].join('\n'),
        PAGE,
        OPTIONS,
      ),
    ).toBe(
      [
        `Read [the changes][log], see ![logo][logo] and ![flow](${RAW_URL}docs/images/flow.png "Flow").`,
        '',
        '[log]: https://example.mootant.org/community/changelog.md',
        `[logo]: <${RAW_URL}my%20logo.svg>`,
        '',
      ].join('\n'),
    )
  })

  it('reads footnotes as GitHub does', () => {
    expect(
      rewriteLinks(
        'Text[^1] and more[^n].\n\n[^1]: [a](./promise-all.md)\n\n[^n]: Deprecated\n',
        PAGE,
        OPTIONS,
      ),
    ).toBe(
      'Text[^1] and more[^n].\n\n[^1]: [a](https://example.mootant.org/mutators/promise-all.md)\n\n[^n]: Deprecated\n',
    )
  })

  it('keeps links in code, absolute links and absolute images', () => {
    let markdown = [
      'Inline `[x](../readme.md)` code, <https://mootant.org>, www.mootant.org,',
      'and ![logo](https://mootant.org/logo.png).',
      '',
      '```md',
      '[keep](../readme.md)',
      '```',
      '',
    ].join('\n')
    expect(rewriteLinks(markdown, PAGE, OPTIONS)).toBe(markdown)
  })

  it('changes addresses with escapes and character references', () => {
    expect(
      rewriteLinks(
        [
          'See [readme](../read\\_me.md), [index](../index&#46;ts "Index") and',
          '![flow](./flow&period;png).',
          '',
          '[page]: ./promise\\-all.md',
        ].join('\n'),
        PAGE,
        OPTIONS,
      ),
    ).toBe(
      [
        `See [readme](${BLOB_URL}read_me.md), [index](${BLOB_URL}index.ts "Index") and`,
        `![flow](${RAW_URL}docs/flow.png).`,
        '',
        '[page]: https://example.mootant.org/mutators/promise-all.md',
      ].join('\n'),
    )
  })

  it('finds the address next to text that looks like one', () => {
    expect(
      rewriteLinks(
        [
          '[`](a)`](./promise-all.md "](b)") [![flow](./flow.png)](./promise-all.md)',
          '[a](',
          './promise-all.md)',
          '',
          '[\\]: b]: ./promise-all.md',
        ].join('\n'),
        PAGE,
        OPTIONS,
      ),
    ).toBe(
      [
        `[\`](a)\`](https://example.mootant.org/mutators/promise-all.md "](b)") [![flow](${RAW_URL}docs/flow.png)](https://example.mootant.org/mutators/promise-all.md)`,
        '[a](',
        'https://example.mootant.org/mutators/promise-all.md)',
        '',
        '[\\]: b]: https://example.mootant.org/mutators/promise-all.md',
      ].join('\n'),
    )
  })

  it('writes addresses that Markdown reads as they are', () => {
    expect(
      rewriteLinks(
        [
          '[a](<../src/(a)/b).ts>) [b](<../a`b.ts?c=`d#\\\\e>) `f`',
          '[c](../a.ts?b=1&amp;copy;&c=2)',
          '',
          '| A |',
          '| - |',
          '| [d](../a.ts?b\\|c) |',
        ].join('\n'),
        PAGE,
        OPTIONS,
      ),
    ).toBe(
      [
        `[a](<${BLOB_URL}src/%28a%29/b%29.ts>) [b](<${BLOB_URL}a%60b.ts?c=%60d#%5Ce>) \`f\``,
        `[c](${BLOB_URL}a.ts?b=1&amp;copy;&c=2)`,
        '',
        '| A |',
        '| - |',
        `| [d](${BLOB_URL}a.ts?b%7Cc) |`,
      ].join('\n'),
    )
  })

  it('keeps the GitHub anchors of the changelog, since Markdown has no ids', () => {
    let fixture = path.resolve('test/fixtures/plugin')
    let options = {
      ...OPTIONS,
      changelogFile: path.join(fixture, 'changelog.md'),
      root: fixture,
    }

    expect(
      rewriteLinks(
        '[a](../changelog.md#v110)',
        path.join(fixture, 'docs', 'promise-all.md'),
        options,
      ),
    ).toBe('[a](https://example.mootant.org/community/changelog.md#v110)')
    expect(rewriteLinks('[a](#v110)', options.changelogFile, options)).toBe(
      '[a](#v110)',
    )
  })

  it('changes the addresses in raw HTML', () => {
    expect(
      rewriteLinks(
        [
          '<picture>',
          '  <source srcset="./dark.png 1x, ./dark@2x.png 2x">',
          '  <img src=\'./light.png\' width="300">',
          '</picture>',
          '',
          'See <a href="./promise-all.md#changes">it</a> or <img src=a.png> or',
          '`<a href="./promise-all.md">`.',
          '',
          '```html',
          '<a href="./promise-all.md">',
          '```',
          '',
          '| A |',
          '| - |',
          '| <a href="../index.ts">B</a> |',
        ].join('\n'),
        PAGE,
        OPTIONS,
      ),
    ).toBe(
      [
        '<picture>',
        `  <source srcset="${RAW_URL}docs/dark.png 1x, ${RAW_URL}docs/dark%402x.png 2x">`,
        `  <img src="${RAW_URL}docs/light.png" width="300">`,
        '</picture>',
        '',
        `See <a href="https://example.mootant.org/mutators/promise-all.md#changes">it</a> or <img src="${RAW_URL}docs/a.png"> or`,
        '`<a href="./promise-all.md">`.',
        '',
        '```html',
        '<a href="./promise-all.md">',
        '```',
        '',
        '| A |',
        '| - |',
        `| <a href="${BLOB_URL}index.ts">B</a> |`,
      ].join('\n'),
    )
  })

  it('changes raw HTML on several lines of quotes and lists', () => {
    for (let lineEnd of ['\n', '\r\n', '\r']) {
      expect(
        rewriteLinks(
          [
            '- > <p>',
            '  > <img',
            '  >   src="./a.png"',
            '  >',
            '',
            '> Text <a',
            '>   title="B"',
            '> href="./promise-all.md">b</a> <img srcset="./c.png,',
            '> ./d.png 2x">',
          ].join(lineEnd),
          PAGE,
          OPTIONS,
        ),
      ).toBe(
        [
          '- > <p>',
          '  > <img',
          '  >   src="./a.png"',
          '  >',
          '',
          '> Text <a',
          '>   title="B"',
          `> href="https://example.mootant.org/mutators/promise-all.md">b</a> <img srcset="${RAW_URL}docs/c.png, ${RAW_URL}docs/d.png 2x">`,
        ].join(lineEnd),
      )
    }
  })

  it('changes raw HTML after a tab that a list takes a part of', () => {
    expect(
      rewriteLinks(
        '- <p>\n\t<a href="./promise-all.md">a</a>\n  </p>',
        PAGE,
        OPTIONS,
      ),
    ).toBe(
      '- <p>\n\t<a href="https://example.mootant.org/mutators/promise-all.md">a</a>\n  </p>',
    )
  })

  it('keeps images in raw HTML and drops href of links without a repository', () => {
    expect(
      rewriteLinks(
        'See <a class="b" href="../index.ts">it</a> <img src="./a.png">',
        PAGE,
        WITHOUT_REPOSITORY,
      ),
    ).toBe('See <a class="b">it</a> <img src="./a.png">')
  })

  it('turns links to other files into text without a repository', () => {
    expect(
      rewriteLinks(
        [
          '[a](../readme.md) [**b**](../index.ts "Index") [](../index.ts) [c](./promise-all.md)',
          '[d][readme] [readme][] [readme] [e][page] [f][missing] ![g](./flow.png)',
          '',
          '[readme]: ../readme.md',
          '> [readme]: ../index.ts',
          '[page]: ./promise-all.md',
          '',
        ].join('\n'),
        PAGE,
        WITHOUT_REPOSITORY,
      ),
    ).toBe(
      [
        'a **b**  [c](https://example.mootant.org/mutators/promise-all.md)',
        'd readme readme [e][page] [f][missing] g',
        '',
        '> ',
        '[page]: https://example.mootant.org/mutators/promise-all.md',
        '',
      ].join('\n'),
    )
  })

  it('turns images of the plugin into their text without a repository', () => {
    expect(
      rewriteLinks(
        [
          'See ![Timeline of the *timer*](./images/diagram.png "Diagram").',
          '![a](../logo.png) ![b][logo] ![c][] ![logo] ![d][web] ![](./empty.png)',
          '![out](../../other/logo.png) ![web](https://mootant.org/logo.png)',
          '![e](./e.png "](f)") ![g ![h][web]][logo] ![i [j](k) l](./i.png)',
          '',
          '[logo]: ./images/logo.png',
          '[c]: <./images/c.png>',
          '[web]: https://mootant.org/logo.png',
          '',
        ].join('\n'),
        PAGE,
        WITHOUT_REPOSITORY,
      ),
    ).toBe(
      [
        'See Timeline of the *timer*.',
        'a b c logo ![d][web] ',
        '![out](../../other/logo.png) ![web](https://mootant.org/logo.png)',
        'e g ![h][web] i [j](k) l',
        '',
        '[web]: https://mootant.org/logo.png',
        '',
      ].join('\n'),
    )
  })

  it('reads the first of the definitions with one label', () => {
    expect(
      rewriteLinks(
        '[a][b]\n\n[b]: ./promise-all.md\n[B]: ../index.ts\n',
        PAGE,
        WITHOUT_REPOSITORY,
      ),
    ).toBe(
      '[a][b]\n\n[b]: https://example.mootant.org/mutators/promise-all.md\n',
    )
  })

  it('removes the lines of definitions without an address', () => {
    expect(
      rewriteLinks(
        '[a][r]\r\n\r\n  [r]: ../readme.md  \r\n[s]: ../index.ts',
        PAGE,
        WITHOUT_REPOSITORY,
      ),
    ).toBe('a\r\n\r\n')
  })

  it('changes an image inside a link without an address', () => {
    expect(
      rewriteLinks(
        '[![flow](./flow.png)](../index.ts) [![a](https://a.b/c.png)](../index.ts)',
        PAGE,
        WITHOUT_REPOSITORY,
      ),
    ).toBe('flow ![a](https://a.b/c.png)')
  })

  it('keeps the byte order mark', () => {
    expect(
      rewriteLinks(`${BYTE_ORDER_MARK}[a](./promise-all.md)`, PAGE, OPTIONS),
    ).toBe(
      `${BYTE_ORDER_MARK}[a](https://example.mootant.org/mutators/promise-all.md)`,
    )
  })

  it('changes links after a byte order mark at the start of the file', () => {
    expect(
      rewriteLinks(
        `${BYTE_ORDER_MARK}> <a href="./promise-all.md">a</a>\n`,
        PAGE,
        OPTIONS,
      ),
    ).toBe(
      `${BYTE_ORDER_MARK}> <a href="https://example.mootant.org/mutators/promise-all.md">a</a>\n`,
    )
  })

  it('keeps an empty text', () => {
    expect(rewriteLinks('', PAGE, OPTIONS)).toBe('')
  })
})
