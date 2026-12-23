import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import path from 'node:path'

import { getUniqueIds, numberIds } from '../../../app/utils/get-unique-ids'
import { resolveDependency } from '../../../core/astro/resolve-dependency'

/**
 * Directories with the components of the pages: those of the site and those of
 * `@mootant/design`.
 */
let directories = [
  path.resolve(import.meta.dirname, '../../../app'),
  path.join(resolveDependency('@mootant/design'), 'components'),
]

/**
 * Lists the ids that the components of the pages name in their markup.
 *
 * @returns Such as `main-content`, without ids that depend on data.
 */
function getTemplateIds(): string[] {
  return directories.flatMap(directory =>
    readdirSync(directory, { encoding: 'utf8', recursive: true })
      .filter(file => file.endsWith('.astro'))
      .flatMap(file =>
        [
          ...readFileSync(path.join(directory, file), 'utf8').matchAll(
            /\sid="(?<id>[^"]+)"/gu,
          ),
        ].map(match => match.groups!['id']!),
      ),
  )
}

describe('getUniqueIds', () => {
  it('keeps ids that differ', () => {
    expect(getUniqueIds(['changes', 'configuration'])).toStrictEqual([
      'changes',
      'configuration',
    ])
  })

  it('numbers repeated ids as GitHub does', () => {
    expect(
      getUniqueIds(['v1-fixes', 'v1-fixes', 'v1-fixes-1', 'v1-fixes']),
    ).toStrictEqual(['v1-fixes', 'v1-fixes-1', 'v1-fixes-1-1', 'v1-fixes-2'])
  })

  it('names headings without letters and leaves the ids of the others', () => {
    expect(getUniqueIds(['', 'section', '', 'changes'])).toStrictEqual([
      'section-1',
      'section',
      'section-2',
      'changes',
    ])
    expect(getUniqueIds([''])).toStrictEqual(['section'])
    expect(getUniqueIds([''], ['section'])).toStrictEqual(['section-1'])
  })

  it('numbers ids that the page has and leaves the ids of the others', () => {
    expect(
      getUniqueIds(['setup', 'setup', 'setup-2'], ['setup', 'usage']),
    ).toStrictEqual(['setup-3', 'setup-1', 'setup-2'])
    expect(getUniqueIds(['usage'], ['setup', 'usage'])).toStrictEqual([
      'usage-1',
    ])
  })

  it('never gives an id of the template of the pages', () => {
    let ids = [
      ...getTemplateIds(),
      'docs-search-results',
      'footnote-label',
      'docs-search',
    ]

    expect(ids).toContain('main-content')
    expect(ids).toContain('mootant-navigation')
    expect(getUniqueIds([...new Set(ids)])).toStrictEqual(
      [...new Set(ids)].map(id => `${id}-1`),
    )
  })
})

describe('numberIds', () => {
  it('numbers repeated ids, also when a number makes an id that exists', () => {
    expect(numberIds(['a', 'a', 'a-1', 'a', ''])).toStrictEqual([
      'a',
      'a-1',
      'a-1-1',
      'a-2',
      '',
    ])
  })
})
