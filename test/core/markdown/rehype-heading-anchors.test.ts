import type { RemarkPlugin } from '@astrojs/markdown-remark'

import { rehypeHeadingIds } from '@astrojs/markdown-remark'
import { describe, expect, it } from 'vitest'

import type { MarkdownNode } from '../../../core/markdown/markdown-node'

import { rehypeHeadingAnchors } from '../../../core/markdown/rehype-heading-anchors'
import { createRenderer } from '../../helpers/create-renderer'

/**
 * Gives every heading the id `custom` before `rehypeHeadingIds` collects the
 * headings, as plugins of the Markdown tree can.
 *
 * @returns Transformer that sets the ids.
 */
let remarkCustomIds: RemarkPlugin = () => tree => {
  for (let node of (tree as { children: MarkdownNode[] }).children) {
    node.data = { hProperties: { id: 'custom' } }
  }
}

describe('rehypeHeadingAnchors', () => {
  it('puts a link next to second and third level headings', async () => {
    let render = await createRenderer({
      rehypePlugins: [rehypeHeadingIds, rehypeHeadingAnchors],
    })

    await expect(
      render('# Title\n\n## The `finally` option\n\n### Details\n\n#### More'),
    ).resolves.toMatchObject({
      html: [
        '<h1 id="title">Title</h1>',
        '<div class="heading"><h2 id="the-finally-option">The <code>finally</code> option</h2><a aria-label="Link to The finally option" class="heading-anchor" href="#the-finally-option"><svg icon="hash"/></a></div>',
        '<div class="heading"><h3 id="details">Details</h3><a aria-label="Link to Details" class="heading-anchor" href="#details"><svg icon="hash"/></a></div>',
        '<h4 id="more">More</h4>',
      ].join('\n'),
    })
  })

  it('names a link by the id of a heading that Astro has not collected', async () => {
    let render = await createRenderer({
      rehypePlugins: [rehypeHeadingAnchors],
      remarkPlugins: [remarkCustomIds],
    })

    await expect(render('## Options')).resolves.toMatchObject({
      html: '<div class="heading"><h2 id="custom">Options</h2><a aria-label="Link to custom" class="heading-anchor" href="#custom"><svg icon="hash"/></a></div>',
    })
  })

  it('leaves headings without ids as they are', async () => {
    let render = await createRenderer({
      rehypePlugins: [rehypeHeadingAnchors],
    })

    await expect(render('## Options')).resolves.toMatchObject({
      html: '<h2 id="options">Options</h2>',
    })
  })
})
