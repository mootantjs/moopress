import { describe, expect, it } from 'vitest'
import path from 'node:path'

import { remarkRemoveTitle } from '../../../core/markdown/remark-remove-title'
import { remarkChangelog } from '../../../core/markdown/remark-changelog'
import { createRenderer } from '../../helpers/create-renderer'

/**
 * The changelog of the plugin.
 */
const CHANGELOG = path.resolve('/projects/plugin-example/changelog.md')

let render = await createRenderer({
  remarkPlugins: [
    remarkRemoveTitle,
    [remarkChangelog, { siteName: 'Mootant Example Plugin', file: CHANGELOG }],
  ],
})

describe('remarkChangelog', () => {
  it('renders a changelog of changelogen as mootant.org does', async () => {
    let markdown = [
      '# Changelog',
      '',
      '## v1.2.0',
      '',
      '[compare changes](https://github.com/o/r/compare/v1.1.0...v1.2.0)',
      '',
      '### 🚀 Features',
      '',
      '- ⚠️ Check the types of mutants ([18bdaf9](https://github.com/o/r/commit/18bdaf9))',
      '- Add 🎉 flags 🇺🇸, keys 1️⃣ and 👍🏽 tones to `🚀 code`',
      '',
      '#### ⚠️ Breaking Changes',
      '',
      '- ⚠️ Check the types of mutants',
      '',
      '### ❤️ Contributors',
      '',
      '- Example Author ([@example](https://github.com/example))',
    ].join('\n')

    let { headings, html } = await render(markdown, CHANGELOG)

    expect(html).toBe(
      [
        '<p>What’s new in Mootant Example Plugin, release by release.</p>',
        '<h2 id="v1.2.0">v1.2.0</h2>',
        '<p><a href="https://github.com/o/r/compare/v1.1.0...v1.2.0">compare changes</a></p>',
        '<h3 id="v1.2.0-features">Features</h3>',
        '<ul>',
        '<li>Breaking change: Check the types of mutants (<a href="https://github.com/o/r/commit/18bdaf9">18bdaf9</a>)</li>',
        '<li>Add  flags , keys  and  tones to <code>🚀 code</code></li>',
        '</ul>',
        '<h3 id="v1.2.0-breaking-changes">Breaking Changes</h3>',
        '<ul>',
        '<li>Breaking change: Check the types of mutants</li>',
        '</ul>',
        '<h3 id="v1.2.0-contributors">Contributors</h3>',
        '<ul>',
        '<li>Example Author (<a href="https://github.com/example">@example</a>)</li>',
        '</ul>',
      ].join('\n'),
    )
    expect(headings.map(({ depth, slug }) => `${depth} ${slug}`)).toStrictEqual(
      [
        '2 v1.2.0',
        '3 v1.2.0-features',
        '3 v1.2.0-breaking-changes',
        '3 v1.2.0-contributors',
      ],
    )
  })

  it('gives repeated sections and sections before the first release their own ids', async () => {
    let markdown = [
      '### Notes',
      '',
      '### Notes',
      '',
      '## v1.0.0',
      '',
      '### Breaking Changes',
      '',
      '#### Details ![Icon](https://example.com/icon.png)',
      '',
      '## v1.0.0',
    ].join('\n')

    let { html } = await render(markdown, CHANGELOG)

    expect(html).toBe(
      [
        '<p>What’s new in Mootant Example Plugin, release by release.</p>',
        '<h3 id="notes">Notes</h3>',
        '<h3 id="notes-1">Notes</h3>',
        '<h2 id="v1.0.0">v1.0.0</h2>',
        '<h3 id="v1.0.0-breaking-changes">Breaking Changes</h3>',
        '<h4 id="v1.0.0-details">Details <img src="https://example.com/icon.png" alt="Icon"></h4>',
        '<h2 id="v1.0.0-1">v1.0.0</h2>',
      ].join('\n'),
    )
  })

  it('renders a changelog of another format without errors', async () => {
    let markdown = [
      '# Changelog',
      '',
      'All notable changes to this project are documented here.',
      '',
      '## [1.0.0] - 2026-01-02',
      '',
      '### Added',
      '',
      '- The first mutator.',
    ].join('\n')

    let { html } = await render(markdown, CHANGELOG)

    expect(html).toBe(
      [
        '<p>What’s new in Mootant Example Plugin, release by release.</p>',
        '<p>All notable changes to this project are documented here.</p>',
        '<h2 id="1.0.0---2026-01-02">[1.0.0] - 2026-01-02</h2>',
        '<h3 id="1.0.0---2026-01-02-added">Added</h3>',
        '<ul>',
        '<li>The first mutator.</li>',
        '</ul>',
      ].join('\n'),
    )
  })

  it('keeps every version of semantic-release and standard-version', async () => {
    let markdown = [
      '# [2.0.0](https://github.com/o/r/compare/v1.1.0...v2.0.0) (2026-03-01)',
      '',
      '### Features',
      '',
      '- Add a mutator',
      '',
      '## [1.1.0](https://github.com/o/r/compare/v1.0.1...v1.1.0) (2026-02-01)',
      '',
      '### [1.0.1](https://github.com/o/r/compare/v1.0.0...v1.0.1) (2026-01-01)',
      '',
      '### Bug Fixes',
    ].join('\n')

    let { headings, html } = await render(markdown, CHANGELOG)

    expect(html).toMatch(
      /^<p>What’s new in Mootant Example Plugin, release by release\.<\/p>\n<h2 id="2\.0\.0-2026-03-01"><a href="https:\/\/github\.com\/o\/r\/compare\/v1\.1\.0\.\.\.v2\.0\.0">2\.0\.0<\/a> \(2026-03-01\)<\/h2>\n<h3/u,
    )
    expect(headings.map(({ depth, slug }) => `${depth} ${slug}`)).toStrictEqual(
      [
        '2 2.0.0-2026-03-01',
        '3 2.0.0-2026-03-01-features',
        '2 1.1.0-2026-02-01',
        '2 1.0.1-2026-01-01',
        '3 1.0.1-2026-01-01-bug-fixes',
      ],
    )
  })

  it('leaves the id of the title of the file to the title of the page', async () => {
    let { frontmatter, headings } = await render(
      '# Changelog\n\n## Changelog\n\n## v1.0.0',
      CHANGELOG,
    )

    expect(frontmatter['titleId']).toBe('changelog')
    expect(headings.map(({ slug }) => slug)).toStrictEqual([
      'changelog-1',
      'v1.0.0',
    ])
  })

  it('adds the line to a changelog without a title', async () => {
    let { html } = await render('## v1.0.0\n\nThe first release.', CHANGELOG)

    expect(html).toBe(
      [
        '<p>What’s new in Mootant Example Plugin, release by release.</p>',
        '<h2 id="v1.0.0">v1.0.0</h2>',
        '<p>The first release.</p>',
      ].join('\n'),
    )
  })

  it('keeps a first level heading after the title without an id', async () => {
    let { html } = await render('# Changelog\n\n# Older releases', CHANGELOG)

    expect(html).toBe(
      [
        '<p>What’s new in Mootant Example Plugin, release by release.</p>',
        '<h1 id="older-releases">Older releases</h1>',
      ].join('\n'),
    )
  })

  it('leaves other files as they are', async () => {
    let markdown = 'Notes 🚀\n\n## v1.0.0\n\n- ⚠️ Change'

    await expect(
      render(markdown, path.resolve('/projects/plugin-example/readme.md')),
    ).resolves.toMatchObject({
      html: '<p>Notes 🚀</p>\n<h2 id="v100">v1.0.0</h2>\n<ul>\n<li>⚠️ Change</li>\n</ul>',
    })
    await expect(render(markdown)).resolves.toMatchObject({
      html: '<p>Notes 🚀</p>\n<h2 id="v100">v1.0.0</h2>\n<ul>\n<li>⚠️ Change</li>\n</ul>',
    })
  })

  it('does nothing without a changelog', async () => {
    let renderWithout = await createRenderer({
      remarkPlugins: [[remarkChangelog, { siteName: 'Example', file: null }]],
    })

    await expect(
      renderWithout('# Changelog 🚀', CHANGELOG),
    ).resolves.toMatchObject({ html: '<h1 id="changelog-">Changelog 🚀</h1>' })
  })
})
