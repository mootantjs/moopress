import { fromMarkdown } from 'mdast-util-from-markdown'
import { gfmFromMarkdown } from 'mdast-util-gfm'
import { gfm } from 'micromark-extension-gfm'
import { describe, expect, it } from 'vitest'

import type { ChangelogNode } from '../../../app/utils/clean-changelog'

import { cleanChangelog } from '../../../app/utils/clean-changelog'

/**
 * Cleans a changelog and lists its headings.
 *
 * @param lines - Lines of the changelog.
 * @param titleId - Id of the title that the changelog has lost.
 * @returns Level, id and text of each heading, such as `2 v1.0.0 v1.0.0`.
 */
function clean(lines: string[], titleId?: string): string[] {
  let root = fromMarkdown(lines.join('\n\n'), {
    mdastExtensions: [gfmFromMarkdown()],
    extensions: [gfm()],
  }) as { children: ChangelogNode[] }
  cleanChangelog(root, titleId)
  return root.children
    .filter(({ type }) => type === 'heading')
    .map(
      ({ children, depth, data }) =>
        `${depth} ${String(data?.hProperties?.['id'])} ${getText(children)}`,
    )
}

/**
 * Joins the text of nodes.
 *
 * @param nodes - Children of a heading.
 * @returns Text of the nodes.
 */
function getText(nodes: ChangelogNode[] = []): string {
  return nodes.map(node => node.value ?? getText(node.children)).join('')
}

describe('cleanChangelog', () => {
  it('gives the headings of each release ids with its version', () => {
    expect(
      clean([
        '# Changelog',
        '## v1.2.0',
        '### 🚀 Features',
        '#### ⚠️ Breaking Changes',
        '### ❤️ Contributors',
        '## v1.1.0',
        '### 🚀 Features',
      ]),
    ).toStrictEqual([
      '1 undefined Changelog',
      '2 v1.2.0 v1.2.0',
      '3 v1.2.0-features Features',
      '3 v1.2.0-breaking-changes Breaking Changes',
      '3 v1.2.0-contributors Contributors',
      '2 v1.1.0 v1.1.0',
      '3 v1.1.0-features Features',
    ])
  })

  it('makes a second level heading of every version', () => {
    expect(
      clean([
        '# [2.0.0](https://github.com/o/r/compare/v1.1.0...v2.0.0) (2026-03-01)',
        '### Features',
        '## [1.1.0](https://github.com/o/r/compare/v1.0.2...v1.1.0) (2026-02-01)',
        '### Features',
        '### [1.0.2](https://github.com/o/r/compare/v1.0.1...v1.0.2) (2026-01-02)',
        '### Bug Fixes',
        '#### [1.0.1](https://github.com/o/r/compare/v1.0.0...v1.0.1) (2026-01-01)',
        '##### Bug Fixes',
      ]),
    ).toStrictEqual([
      '2 2.0.0-2026-03-01 2.0.0 (2026-03-01)',
      '3 2.0.0-2026-03-01-features Features',
      '2 1.1.0-2026-02-01 1.1.0 (2026-02-01)',
      '3 1.1.0-2026-02-01-features Features',
      '2 1.0.2-2026-01-02 1.0.2 (2026-01-02)',
      '3 1.0.2-2026-01-02-bug-fixes Bug Fixes',
      '2 1.0.1-2026-01-01 1.0.1 (2026-01-01)',
      '3 1.0.1-2026-01-01-bug-fixes Bug Fixes',
    ])
  })

  it('makes a section of the breaking changes in any letter case', () => {
    expect(
      clean([
        '## 2.0.0',
        '### Fixes',
        '#### ⚠ BREAKING CHANGES',
        '#### Notes',
        '## Breaking changes',
      ]),
    ).toStrictEqual([
      '2 2.0.0 2.0.0',
      '3 2.0.0-fixes Fixes',
      '3 2.0.0-breaking-changes BREAKING CHANGES',
      '4 2.0.0-notes Notes',
      '2 breaking-changes Breaking changes',
    ])
  })

  it('reads only headings and gives those before a version no prefix', () => {
    expect(
      clean([
        'Notes',
        '### Notes',
        '## ![New](https://example.com/new.svg) 1.1.0',
        '## [1.0.0] - 2026-01-02',
        '### Added',
      ]),
    ).toStrictEqual([
      '3 notes Notes',
      '2 1.1.0  1.1.0',
      '2 1.0.0---2026-01-02 [1.0.0] - 2026-01-02',
      '3 1.0.0---2026-01-02-added Added',
    ])
  })

  it('gives each heading an id of its own', () => {
    expect(
      clean([
        '# Changelog',
        '## v1',
        '### Fixes',
        '### Fixes',
        '### Fixes-1',
        '## 🚀',
        '### Fixes',
        '## Main content',
        '## Changelog',
        '## Changelog',
      ]),
    ).toStrictEqual([
      '1 undefined Changelog',
      '2 v1 v1',
      '3 v1-fixes Fixes',
      '3 v1-fixes-1 Fixes',
      '3 v1-fixes-1-1 Fixes-1',
      '2 section ',
      '3 fixes Fixes',
      '2 main-content-1 Main content',
      '2 changelog-2 Changelog',
      '2 changelog-1 Changelog',
    ])
  })

  it('leaves the ids of raw HTML to their elements', () => {
    expect(
      clean([
        '<a id="v1.1.0"></a>',
        '## v1.1.0',
        '### Fixes',
        '- Fix it <a id="v1.0.0-fixes"></a>',
        '## v1.0.0',
        '### Fixes',
        '`<a id="v0.9.0">`',
        '## v0.9.0',
      ]),
    ).toStrictEqual([
      '2 v1.1.0-1 v1.1.0',
      '3 v1.1.0-fixes Fixes',
      '2 v1.0.0 v1.0.0',
      '3 v1.0.0-fixes-1 Fixes',
      '2 v0.9.0 v0.9.0',
    ])
  })

  it('gives the same ids once the title is gone', () => {
    expect(clean(['## Notes', '## 1.0.0'], 'notes')).toStrictEqual([
      '2 notes-1 Notes',
      '2 1.0.0 1.0.0',
    ])
  })

  it('removes emoji from text, not from code and links', () => {
    let root = fromMarkdown(
      '- ⚠️ Add 🎉 flags to `🚀` ([🚀](https://example.com/🚀))\n- ⚠ Drop ⚠️ it\n\n⚠ Note',
    ) as { children: ChangelogNode[] }

    cleanChangelog(root)

    expect(root).toMatchObject({
      children: [
        {
          children: [
            {
              children: [
                {
                  children: [
                    { value: 'Breaking change: Add  flags to ' },
                    { value: '🚀' },
                    { value: ' (' },
                    {
                      url: 'https://example.com/🚀',
                      children: [{ value: '' }],
                    },
                    { value: ')' },
                  ],
                },
              ],
            },
            {
              children: [
                { children: [{ value: 'Breaking change: Drop  it' }] },
              ],
            },
          ],
        },
        { children: [{ value: 'Note' }] },
      ],
    })
  })
})
