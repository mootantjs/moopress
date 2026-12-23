import type { RemarkPlugin } from '@astrojs/markdown-remark'

import { describe, expect, it } from 'vitest'

import { remarkRemoveTitle } from '../../../core/markdown/remark-remove-title'
import { createRenderer } from '../../helpers/create-renderer'

/**
 * Gives a page data of its own, as its frontmatter and other plugins do.
 *
 * @returns Transformer that adds the data.
 */
let remarkAddData: RemarkPlugin = () => (_, file) => {
  file.data.astro = {
    ...file.data.astro,
    remoteImagePaths: ['https://example.com/a.png'],
    frontmatter: { title: 'Contributing guide' },
  }
}

let render = await createRenderer({ remarkPlugins: [remarkRemoveTitle] })

describe('remarkRemoveTitle', () => {
  it('drops the title of a page', async () => {
    await expect(
      render('# Contributing\n\nReport bugs.\n\n## Development'),
    ).resolves.toMatchObject({
      html: '<p>Report bugs.</p>\n<h2 id="development">Development</h2>',
    })
    await expect(render('Contributing\n===\n\nText')).resolves.toMatchObject({
      html: '<p>Text</p>',
    })
  })

  it('drops a title after HTML comments', async () => {
    await expect(
      render('<!-- markdownlint-disable MD025 -->\n\n# Title\n\nText'),
    ).resolves.toMatchObject({
      html: '<!-- markdownlint-disable MD025 -->\n<p>Text</p>',
    })
    await expect(
      render('<!-- generated -->\n<!-- note -->\n\n# Title\n\n# Other'),
    ).resolves.toMatchObject({
      html: '<!-- generated -->\n<!-- note -->\n<h1 id="other">Other</h1>',
    })
  })

  it('keeps headings that do not start the page or are not titles', async () => {
    await expect(render('Text\n\n# Title')).resolves.toMatchObject({
      html: '<p>Text</p>\n<h1 id="title">Title</h1>',
    })
    await expect(render('## Part\n\n# Title')).resolves.toMatchObject({
      html: '<h2 id="part">Part</h2>\n<h1 id="title">Title</h1>',
    })
    await expect(render('<div>Logo</div>\n\n# Title')).resolves.toMatchObject({
      html: '<div>Logo</div>\n<h1 id="title">Title</h1>',
    })
    await expect(render('')).resolves.toMatchObject({ html: '' })
  })

  it('passes the anchor of the title on GitHub to the page', async () => {
    await expect(
      render('# Contributing 🚀 to `it`\n\nText'),
    ).resolves.toMatchObject({
      frontmatter: { titleId: 'contributing--to-it' },
    })
    await expect(render('# Main content')).resolves.toMatchObject({
      frontmatter: { titleId: 'main-content-1' },
    })
    await expect(render('# 🚀')).resolves.toMatchObject({
      frontmatter: { titleId: 'section' },
    })
  })

  it('keeps the data that the page has', async () => {
    let renderWithData = await createRenderer({
      remarkPlugins: [remarkAddData, remarkRemoveTitle],
    })

    await expect(renderWithData('# Contributing')).resolves.toMatchObject({
      frontmatter: { title: 'Contributing guide', titleId: 'contributing' },
    })
  })

  it('passes no anchor of a page without a title', async () => {
    let { frontmatter } = await render('## Part\n\n# Title')

    expect(frontmatter).toStrictEqual({})
  })

  it('keeps a version at the start of the page as a second level heading', async () => {
    await expect(
      render(
        '# [2.0.0](https://example.com) (2026-03-01)\n\n## Notes\n\n# 1.0',
      ),
    ).resolves.toMatchObject({
      html: [
        '<h2 id="200-2026-03-01"><a href="https://example.com">2.0.0</a> (2026-03-01)</h2>',
        '<h3 id="notes">Notes</h3>',
        '<h2 id="10">1.0</h2>',
      ].join('\n'),
      frontmatter: {},
    })
  })
})
