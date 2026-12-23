import { describe, expect, it } from 'vitest'

import type { ChangelogNode } from '../../../app/utils/clean-changelog'

import { levelReleases } from '../../../app/utils/level-releases'

/**
 * Levels of versions that the pages of a changelog move.
 */
const LEVELS = [1, 3, 4, 5, 6]

/**
 * Builds the headings of a changelog.
 *
 * @param lines - Headings as Markdown, such as `## v1.0.0`.
 * @returns Nodes at the top of the tree of the changelog.
 */
function getHeadings(lines: string[]): ChangelogNode[] {
  return lines.map(line => {
    let [marks, ...words] = line.split(' ')
    return {
      children: [{ value: words.join(' '), type: 'text' }],
      depth: marks!.length,
      type: 'heading',
    }
  })
}

/**
 * Moves the releases of a changelog.
 *
 * @param lines - Headings as Markdown.
 * @param levels - Levels of the versions to move.
 * @returns All headings after the move and the headings that moved.
 */
function move(
  lines: string[],
  levels: number[] = LEVELS,
): { headings: string[]; moved: string[] } {
  let headings = getHeadings(lines)
  let moved = levelReleases(headings, levels)
  return { headings: toLines(headings), moved: toLines(moved) }
}

/**
 * Writes headings as Markdown.
 *
 * @param headings - Nodes of the headings.
 * @returns Lines such as `## v1.0.0`.
 */
function toLines(headings: readonly ChangelogNode[]): string[] {
  return headings.map(
    ({ children, depth }) => `${'#'.repeat(depth!)} ${children![0]!.value}`,
  )
}

describe('levelReleases', () => {
  it('moves the versions of semantic-release and keeps their sections', () => {
    expect(
      move([
        '# 2.0.0 (2026-03-01)',
        '### Features',
        '#### Details',
        '## 1.1.1 (2026-02-01)',
        '### Bug Fixes',
        '# 1.1.0 (2026-01-01)',
      ]),
    ).toStrictEqual({
      headings: [
        '## 2.0.0 (2026-03-01)',
        '### Features',
        '#### Details',
        '## 1.1.1 (2026-02-01)',
        '### Bug Fixes',
        '## 1.1.0 (2026-01-01)',
      ],
      moved: ['## 2.0.0 (2026-03-01)', '## 1.1.0 (2026-01-01)'],
    })
  })

  it('moves the patches of standard-version out of the release above them', () => {
    expect(
      move([
        '# Changelog',
        '## 1.1.0',
        '### Features',
        '### 1.0.2',
        '### Bug Fixes',
      ]),
    ).toStrictEqual({
      headings: [
        '# Changelog',
        '## 1.1.0',
        '### Features',
        '## 1.0.2',
        '### Bug Fixes',
      ],
      moved: ['## 1.0.2'],
    })
  })

  it('starts the sections of a moved release at the third level', () => {
    expect(
      move([
        '# 2.0.0',
        '## Features',
        '### Details',
        '###### Notes',
        '# 1.0.0',
        '#### Fixes',
        '## 0.9.0',
        '#### Fixes',
        '### 0.8.0',
        '#### Fixes',
        '##### Details',
      ]).headings,
    ).toStrictEqual([
      '## 2.0.0',
      '### Features',
      '#### Details',
      '###### Notes',
      '## 1.0.0',
      '### Fixes',
      '## 0.9.0',
      '#### Fixes',
      '## 0.8.0',
      '### Fixes',
      '#### Details',
    ])
  })

  it('ends a release at a heading above its sections', () => {
    expect(
      move([
        '# 1.0.0',
        '### Features',
        '# Older releases',
        '## Notes',
        '### 0.9.0',
        '#### Features',
        '## Links',
        '#### More',
        '### 0.8.0',
        '# Archive',
        '#### Fixes',
      ]).headings,
    ).toStrictEqual([
      '## 1.0.0',
      '### Features',
      '# Older releases',
      '## Notes',
      '## 0.9.0',
      '### Features',
      '## Links',
      '#### More',
      '## 0.8.0',
      '# Archive',
      '#### Fixes',
    ])
  })

  it('moves only versions of the given levels', () => {
    expect(move(['# 2.0.0', '### 1.0.1'], [1])).toStrictEqual({
      headings: ['## 2.0.0', '### 1.0.1'],
      moved: ['## 2.0.0'],
    })
  })

  it('skips nodes that are not headings', () => {
    let nodes = [
      { value: '2.0.0', type: 'html' },
      { children: [{ value: '2.0.0', type: 'text' }], type: 'paragraph' },
    ]

    expect(levelReleases(nodes, LEVELS)).toStrictEqual([])
    expect(nodes[1]).not.toHaveProperty('depth')
  })
})
