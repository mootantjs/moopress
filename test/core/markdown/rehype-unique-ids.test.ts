import type { RemarkPlugin } from '@astrojs/markdown-remark'

import { rehypeHeadingIds } from '@astrojs/markdown-remark'
import { describe, expect, it } from 'vitest'

import type { MarkdownNode } from '../../../core/markdown/markdown-node'

import { remarkRemoveTitle } from '../../../core/markdown/remark-remove-title'
import { rehypeUniqueIds } from '../../../core/markdown/rehype-unique-ids'
import { createRenderer } from '../../helpers/create-renderer'

let render = await createRenderer({
  rehypePlugins: [rehypeUniqueIds, rehypeHeadingIds],
  remarkPlugins: [remarkRemoveTitle],
})

/**
 * Lists the ids that the headings of a page get.
 *
 * @param lines - Blocks of the page.
 * @returns Ids in the order of the page.
 */
async function getIds(lines: string[]): Promise<string[]> {
  let { headings } = await render(lines.join('\n\n'))
  return headings.map(({ slug }) => slug)
}

describe('rehypeUniqueIds', () => {
  it('gives ordinary headings the ids that Astro gives them', async () => {
    let markdown = [
      'Text with `code`.',
      '---',
      '## The `finally` option',
      '## What’s *new* in v1.0?',
      '## Setup',
      '> ## Setup',
      '- ### Setup 1',
      '## Use <kbd>Ctrl</kbd> <!-- note --> now',
      '## [Links](https://example.com) & ![images](./image.png)',
      '## 日本語、テスト',
    ].join('\n\n')
    let renderAsAstro = await createRenderer()

    let page = await render(markdown)

    expect(page).toStrictEqual(await renderAsAstro(markdown))
    expect(page.headings.map(({ slug }) => slug)).toStrictEqual([
      'the-finally-option',
      'whats-new-in-v10',
      'setup',
      'setup-1',
      'setup-1-1',
      'use-ctrl--now',
      'links--',
      '日本語テスト',
    ])
  })

  it('gives every heading a nonempty id that the page does not have', async () => {
    await expect(
      getIds(['## 🚀', '## Main content', '### 🚀', '## Main content']),
    ).resolves.toStrictEqual([
      'section',
      'main-content-2',
      'section-1',
      'main-content-1',
    ])
  })

  it('leaves the id of the dropped title to the heading of the page', async () => {
    await expect(
      getIds(['# Contributing', '## Setup', '## Contributing']),
    ).resolves.toStrictEqual(['setup', 'contributing-1'])
  })

  it('leaves the ids of raw HTML and footnotes to their elements', async () => {
    let { headings, html } = await render(
      [
        '<a id="usage"></a> <a name=\'faq\' ID=api>',
        '## Usage',
        '## API',
        '## Faq',
        '## Footnotes',
        "<h2 id='options'>Options</h2>",
        '### Options[^1]',
        '## User content fn 1',
        '[^1]: Note.',
      ].join('\n\n'),
    )

    expect(headings.map(({ slug }) => slug)).toStrictEqual([
      'usage-1',
      'api-1',
      'faq',
      'footnotes',
      'options1',
      'user-content-fn-1-1',
      'footnote-label',
    ])
    expect(html).toContain('<li id="user-content-fn-1">')
  })

  it('keeps the ids that other plugins gave', async () => {
    let remarkCustomIds: RemarkPlugin = () => tree => {
      let [heading] = (tree as { children: MarkdownNode[] }).children
      heading!.data = { hProperties: { id: 'v1.0.0' } }
    }
    let renderWithIds = await createRenderer({
      rehypePlugins: [rehypeUniqueIds, rehypeHeadingIds],
      remarkPlugins: [remarkCustomIds],
    })

    await expect(renderWithIds('## v1.0.0\n\n## v100')).resolves.toMatchObject({
      html: '<h2 id="v1.0.0">v1.0.0</h2>\n<h2 id="v100">v100</h2>',
    })
    await expect(
      renderWithIds('## 1.0.0\n\n> ## v1.0.0'),
    ).resolves.toMatchObject({
      headings: [{ slug: 'v1.0.0' }, { slug: 'v100' }],
    })
  })
})
