import remarkSectionize from 'remark-sectionize'
import { describe, expect, it } from 'vitest'
import path from 'node:path'

import { remarkChangelog } from '../../../core/markdown/remark-changelog'
import { rehypeChangelog } from '../../../core/markdown/rehype-changelog'
import { createRenderer } from '../../helpers/create-renderer'

/**
 * The changelog of the plugin.
 */
const CHANGELOG = path.resolve('/projects/plugin-example/changelog.md')

let render = await createRenderer({
  rehypePlugins: [[rehypeChangelog, { file: CHANGELOG }]],
  remarkPlugins: [remarkSectionize],
})

describe('rehypeChangelog', () => {
  it('composes a release as on the changelog of mootant.org', async () => {
    let markdown = [
      '# Changelog',
      '',
      '## v1.2.0',
      '',
      '[compare changes](https://github.com/o/r/compare/v1.1.0...v1.2.0)',
      '',
      '### Features',
      '',
      '- Breaking change: Check the types ([18bdaf9](https://github.com/o/r/commit/18bdaf9))',
      '- Add a mutator ([3b8e4ea](https://github.com/o/r/commit/3b8e4ea))',
      '- Add docs',
      '',
      '### Bug Fixes',
      '',
      '- Fix [#12](https://github.com/o/r/issues/12) (see [the commit](https://github.com/o/r/commit/6f482cb#diff))',
      '',
      '### Breaking Changes',
      '',
      '- Breaking change: Check the types ([18bdaf9](https://github.com/o/r/commit/18bdaf9))',
      '',
      '### Contributors',
      '',
      '- Example Author ([@example](https://github.com/example))',
    ].join('\n')

    let { html } = await render(markdown, CHANGELOG)

    expect(html).toBe(
      [
        '<section><h1 id="changelog">Changelog</h1><section class="release"><header class="release-header"><h2 id="v120">v1.2.0</h2><p class="release-compare"><a href="https://github.com/o/r/compare/v1.1.0...v1.2.0">Compare changes</a></p><ul class="release-summary"><li class="release-count release-count-features">2 features</li><li class="release-count release-count-fixes">1 fix</li><li class="release-count release-count-breaking">1 breaking change</li></ul></header><section class="release-category release-breaking callout"><h3 id="breaking-changes"><svg icon="alert-triangle" class="release-icon" aria-hidden="true"/>Breaking Changes</h3><ul class="release-changes">',
        '<li>Check the types <a href="https://github.com/o/r/commit/18bdaf9" class="release-commit" aria-label="View commit 18bdaf9"><code>18bdaf9</code></a></li>',
        '</ul></section><section class="release-category release-features"><h3 id="features"><svg icon="rocket" class="release-icon" aria-hidden="true"/>Features</h3><ul class="release-changes">',
        '',
        '<li>Add a mutator <a href="https://github.com/o/r/commit/3b8e4ea" class="release-commit" aria-label="View commit 3b8e4ea"><code>3b8e4ea</code></a></li>',
        '<li>Add docs</li>',
        '</ul></section><section class="release-category release-fixes"><h3 id="bug-fixes"><svg icon="bug" class="release-icon" aria-hidden="true"/>Bug Fixes</h3><ul class="release-changes">',
        '<li>Fix <a href="https://github.com/o/r/issues/12">#12</a> (see <a href="https://github.com/o/r/commit/6f482cb#diff" class="release-commit" aria-label="View commit the commit">the commit</a>)</li>',
        '</ul></section><section class="release-category release-contributors"><h3 id="contributors">Contributors</h3><ul class="release-changes">',
        '<li>Example Author (<a href="https://github.com/example">@example</a>)</li>',
        '</ul></section></section></section>',
      ].join('\n'),
    )
  })

  it('keeps breaking changes that come first and counts in plural', async () => {
    let markdown = [
      '## v1.0.0',
      '',
      '### Breaking Changes',
      '',
      '- Breaking change: Rename options',
      '',
      '  More details.',
      '',
      '- **Remove** the old API',
      '',
      '### Initial Release',
      '',
      '- [896bf0d](https://github.com/o/r/commit/896bf0d) First version',
      '',
      '### Performance Improvements',
      '',
      '- Cache results ([c21834b](https://github.com/o/r/commit/c21834b)',
      '- Skip work in https://github.com/o/r/commit/abcdef1',
    ].join('\n')

    let { html } = await render(markdown, CHANGELOG)

    expect(html).toBe(
      [
        '<section class="release"><header class="release-header"><h2 id="v100">v1.0.0</h2><ul class="release-summary"><li class="release-count release-count-performance">2 performance improvements</li><li class="release-count release-count-breaking">2 breaking changes</li></ul></header><section class="release-category release-breaking callout"><h3 id="breaking-changes"><svg icon="alert-triangle" class="release-icon" aria-hidden="true"/>Breaking Changes</h3><ul class="release-changes">',
        '<li>',
        '<p>Rename options</p>',
        '<p>More details.</p>',
        '</li>',
        '<li>',
        '<p><strong>Remove</strong> the old API</p>',
        '</li>',
        '</ul></section><section class="release-category release-initial"><h3 id="initial-release"><svg icon="flame" class="release-icon" aria-hidden="true"/>Initial Release</h3><ul class="release-changes">',
        '<li><a href="https://github.com/o/r/commit/896bf0d" class="release-commit" aria-label="View commit 896bf0d"><code>896bf0d</code></a> First version</li>',
        '</ul></section><section class="release-category release-performance"><h3 id="performance-improvements"><svg icon="car" class="release-icon" aria-hidden="true"/>Performance Improvements</h3><ul class="release-changes">',
        '<li>Cache results (<a href="https://github.com/o/r/commit/c21834b" class="release-commit" aria-label="View commit c21834b"><code>c21834b</code></a></li>',
        '<li>Skip work in <a href="https://github.com/o/r/commit/abcdef1" class="release-commit" aria-label="View commit https://github.com/o/r/commit/abcdef1">https://github.com/o/r/commit/abcdef1</a></li>',
        '</ul></section></section>',
      ].join('\n'),
    )
  })

  it('recognizes the titles of changelogen and lists each breaking change once', async () => {
    let markdown = [
      '## v1.1.0',
      '',
      '### Enhancements',
      '',
      '- **options:** Rename the option ([#12](https://github.com/o/r/pull/12))',
      '- Add a mutator ([#13](https://github.com/o/r/pull/13))',
      '',
      '### Performance',
      '',
      '- Breaking change: Drop the cache',
      '- Cache results',
      '',
      '### Fixes',
      '',
      '- Keep await ([#14](https://github.com/o/r/pull/14))',
      '- Rename the option ([#12](https://github.com/o/r/pull/12))',
      '',
      '### Notes',
      '',
      '- Breaking change: Drop the cache',
      '',
      '### Breaking Changes',
      '',
      '- **options:** Rename the option ([#12](https://github.com/o/r/pull/12))',
      '- Breaking change: Drop the cache',
    ].join('\n')

    let { html } = await render(markdown, CHANGELOG)

    expect(html).toBe(
      [
        '<section class="release"><header class="release-header"><h2 id="v110">v1.1.0</h2><ul class="release-summary"><li class="release-count release-count-features">1 feature</li><li class="release-count release-count-fixes">2 fixes</li><li class="release-count release-count-performance">1 performance improvement</li><li class="release-count release-count-breaking">2 breaking changes</li></ul></header><section class="release-category release-breaking callout"><h3 id="breaking-changes"><svg icon="alert-triangle" class="release-icon" aria-hidden="true"/>Breaking Changes</h3><ul class="release-changes">',
        '<li><strong>options:</strong> Rename the option (<a href="https://github.com/o/r/pull/12">#12</a>)</li>',
        '<li>Drop the cache</li>',
        '</ul></section><section class="release-category release-features"><h3 id="enhancements"><svg icon="rocket" class="release-icon" aria-hidden="true"/>Enhancements</h3><ul class="release-changes">',
        '',
        '<li>Add a mutator (<a href="https://github.com/o/r/pull/13">#13</a>)</li>',
        '</ul></section><section class="release-category release-performance"><h3 id="performance"><svg icon="car" class="release-icon" aria-hidden="true"/>Performance</h3><ul class="release-changes">',
        '',
        '<li>Cache results</li>',
        '</ul></section><section class="release-category release-fixes"><h3 id="fixes"><svg icon="bug" class="release-icon" aria-hidden="true"/>Fixes</h3><ul class="release-changes">',
        '<li>Keep await (<a href="https://github.com/o/r/pull/14">#14</a>)</li>',
        '<li>Rename the option (<a href="https://github.com/o/r/pull/12">#12</a>)</li>',
        '</ul></section></section>',
      ].join('\n'),
    )
  })

  it('leaves out a section whose changes are all among the breaking changes', async () => {
    let { headings, html } = await render(
      [
        '## v2.0.0',
        '### Features',
        '- Breaking change: Drop the cache',
        '### Bug Fixes',
        '- Breaking change: Stop on errors\n- Fix it',
        '### Breaking Changes',
        '- Breaking change: Drop the cache\n- Breaking change: Stop on errors',
      ].join('\n\n'),
      CHANGELOG,
    )

    expect(html).toBe(
      [
        '<section class="release"><header class="release-header"><h2 id="v200">v2.0.0</h2><ul class="release-summary"><li class="release-count release-count-fixes">1 fix</li><li class="release-count release-count-breaking">2 breaking changes</li></ul></header><section class="release-category release-breaking callout"><h3 id="breaking-changes"><svg icon="alert-triangle" class="release-icon" aria-hidden="true"/>Breaking Changes</h3><ul class="release-changes">',
        '<li>Drop the cache</li>',
        '<li>Stop on errors</li>',
        '</ul></section><section class="release-category release-fixes"><h3 id="bug-fixes"><svg icon="bug" class="release-icon" aria-hidden="true"/>Bug Fixes</h3><ul class="release-changes">',
        '',
        '<li>Fix it</li>',
        '</ul></section></section>',
      ].join('\n'),
    )
    expect(headings.map(({ text }) => text)).toStrictEqual([
      'v2.0.0',
      'Breaking Changes',
      'Bug Fixes',
    ])
  })

  it('puts the breaking changes first when the first section goes away', async () => {
    let { headings } = await render(
      [
        '## v2.0.0',
        '### Features',
        '- Drop the cache',
        '### Bug Fixes',
        '- Fix it',
        '### Breaking Changes',
        '- Drop the cache',
        '### Contributors',
        '- Example Author',
      ].join('\n\n'),
      CHANGELOG,
    )

    expect(headings.map(({ text }) => text)).toStrictEqual([
      'v2.0.0',
      'Breaking Changes',
      'Bug Fixes',
      'Contributors',
    ])
  })

  it('compares changes by their text and links, whatever their layout', async () => {
    let { html } = await render(
      [
        '## v2.0.0',
        '### Features',
        '- Breaking change:Drop the cache\n- Rename it ([docs](https://example.com/a))\n- Stop on errors',
        '### Breaking Changes',
        '- Breaking change:Drop the cache',
        '- Rename it ([docs](https://example.com/b))',
        '- Breaking change: Stop on errors',
        '-',
        '- <kbd>Esc</kbd> closes it',
      ].join('\n\n'),
      CHANGELOG,
    )

    expect(html).toContain(
      '<li class="release-count release-count-features">1 feature</li><li class="release-count release-count-breaking">5 breaking changes</li>',
    )
    expect(html).toContain(
      '<li>Rename it (<a href="https://example.com/a">docs</a>)</li>\n\n</ul></section></section>',
    )
    expect(html).toContain('<p>Drop the cache</p>')
  })

  it('keeps the rest of a section whose list is among the breaking changes', async () => {
    let { html } = await render(
      [
        '## v2.0.0',
        '### Features',
        'Thanks to everyone.',
        '- Drop the cache',
        '### Notes',
        '- Drop the cache',
        '<details>More</details>',
        '### Fixes',
        '- Drop the cache',
        '#### Details',
        '### Other',
        '### Breaking Changes',
        '- Drop the cache',
      ].join('\n\n'),
      CHANGELOG,
    )

    expect(html).toContain('Features</h3><p>Thanks to everyone.</p></section>')
    expect(html).toContain('Notes</h3><details>More</details></section>')
    expect(html).toContain(
      'Fixes</h3><section><h4 id="details">Details</h4></section></section>',
    )
    expect(html).toContain('<h3 id="other">Other</h3></section>')
    expect(html.match(/<ul class="release-changes">/gu)).toHaveLength(1)
  })

  it('keeps raw HTML outside the sections', async () => {
    let { html } = await render(
      '## v1.0.0\n\n<a name="v1"></a>\n\n<!-- note -->\n\n### Fixes\n\n- Fix it',
      CHANGELOG,
    )

    expect(html).toContain(
      '</header><p><a name="v1"></a></p><!-- note --><section class="release-category release-fixes">',
    )
  })

  it('recognizes titles in any letter case and with an icon', async () => {
    let renderClean = await createRenderer({
      remarkPlugins: [
        [remarkChangelog, { siteName: 'Mootant Example', file: CHANGELOG }],
        remarkSectionize,
      ],
      rehypePlugins: [[rehypeChangelog, { file: CHANGELOG }]],
    })

    let { html } = await renderClean(
      [
        '## 2.0.0',
        '### ⚠ BREAKING CHANGES',
        '- Drop the cache',
        '### features',
        '- Add a mutator',
        '### 🐛 Bug fixes',
        '- Fix it',
      ].join('\n\n'),
      CHANGELOG,
    )

    expect(html).toContain(
      '<ul class="release-summary"><li class="release-count release-count-features">1 feature</li><li class="release-count release-count-fixes">1 fix</li><li class="release-count release-count-breaking">1 breaking change</li></ul>',
    )
    expect(html).toContain(
      '</header><section class="release-category release-breaking callout"><h3 id="2.0.0-breaking-changes">',
    )
  })

  it('counts the changes of a numbered list and keeps their labels', async () => {
    let { html } = await render(
      '## v2.0.0\n\n### Features\n\n1. Breaking change: Drop it\n2. Add docs',
      CHANGELOG,
    )

    expect(html).toBe(
      [
        '<section class="release"><header class="release-header"><h2 id="v200">v2.0.0</h2><ul class="release-summary"><li class="release-count release-count-features">2 features</li></ul></header><section class="release-category release-features"><h3 id="features"><svg icon="rocket" class="release-icon" aria-hidden="true"/>Features</h3><ol class="release-changes">',
        '<li>Breaking change: Drop it</li>',
        '<li>Add docs</li>',
        '</ol></section></section>',
      ].join('\n'),
    )
  })

  it('takes only the link of the comparison from its paragraph', async () => {
    let { html } = await render(
      '## v2.0.0\n\n**Full [changelog](https://example.com)**: [v1.0.0...v2.0.0](https://github.com/o/r/compare/v1.0.0...v2.0.0)',
      CHANGELOG,
    )

    expect(html).toContain(
      '<p class="release-compare"><strong>Full <a href="https://example.com">changelog</a></strong>: <a href="https://github.com/o/r/compare/v1.0.0...v2.0.0">Compare changes</a></p>',
    )
  })

  it('marks only links to a commit', async () => {
    let { html } = await render(
      [
        '## v2.0.0',
        [
          '- [ABCDEF1](https://github.com/o/r/commit/ABCDEF1)',
          '- [abcdef1](https://github.com/o/r/commit/abcdef1/checks)',
          '- [abcdef1 and docs](https://github.com/o/r/commit/abcdef1)',
          '- Skip ([abcdef1](https://github.com/o/r/commit/abcdef1) and docs)',
        ].join('\n'),
      ].join('\n\n'),
      CHANGELOG,
    )

    expect(html).toContain(
      [
        '<li><a href="https://github.com/o/r/commit/ABCDEF1" class="release-commit" aria-label="View commit ABCDEF1"><code>ABCDEF1</code></a></li>',
        '<li><a href="https://github.com/o/r/commit/abcdef1/checks">abcdef1</a></li>',
        '<li><a href="https://github.com/o/r/commit/abcdef1" class="release-commit" aria-label="View commit abcdef1 and docs">abcdef1 and docs</a></li>',
        '<li>Skip (<a href="https://github.com/o/r/commit/abcdef1" class="release-commit" aria-label="View commit abcdef1"><code>abcdef1</code></a> and docs)</li>',
      ].join('\n'),
    )
  })

  it('composes releases of other formats without icons or counts', async () => {
    let markdown = [
      '## [1.0.0] - 2026-01-02',
      '',
      'See [the guide](https://example.com/guide).',
      '',
      '### Added',
      '',
      '- The first mutator.',
      '',
      '## v0.1.0',
      '',
      '#### Notes',
      '',
      'Text.',
    ].join('\n')

    let { html } = await render(markdown, CHANGELOG)

    expect(html).toBe(
      [
        '<section class="release"><header class="release-header"><h2 id="100---2026-01-02">[1.0.0] - 2026-01-02</h2></header><p>See <a href="https://example.com/guide">the guide</a>.</p><section class="release-category"><h3 id="added">Added</h3><ul class="release-changes">',
        '<li>The first mutator.</li>',
        '</ul></section></section>',
        '<section class="release"><header class="release-header"><h2 id="v010">v0.1.0</h2></header><section class="release-category"><h4 id="notes">Notes</h4><p>Text.</p></section></section>',
      ].join('\n'),
    )
  })

  it('leaves other files as they are', async () => {
    let markdown = '## v1.0.0\n\n### Features\n\n- Add a mutator'
    let renderAsIs = await createRenderer({
      remarkPlugins: [remarkSectionize],
    })
    let expected = await renderAsIs(markdown)

    await expect(
      render(markdown, path.resolve('/projects/plugin-example/readme.md')),
    ).resolves.toStrictEqual(expected)
    await expect(render(markdown)).resolves.toStrictEqual(expected)
  })
})
