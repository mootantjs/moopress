import { fromMarkdown } from 'mdast-util-from-markdown'
import { gfmFromMarkdown } from 'mdast-util-gfm'
import { gfm } from 'micromark-extension-gfm'
import { describe, expect, it } from 'vitest'

import { toTable } from '../../../app/utils/to-table'

describe('toTable', () => {
  it('writes the header, the line under it and the rows', () => {
    expect(
      toTable(
        ['Mutator', 'Description'],
        [
          ['`await-removal`', 'Removes await before a call.'],
          ['`promise-all`', 'Replaces Promise.all.'],
        ],
      ),
    ).toBe(
      [
        '| Mutator | Description |',
        '| --- | --- |',
        '| `await-removal` | Removes await before a call. |',
        '| `promise-all` | Replaces Promise.all. |',
      ].join('\n'),
    )
  })

  it('escapes pipes in cells, also in code', () => {
    expect(toTable(['Code'], [['`a || b`']])).toBe(
      '| Code |\n| --- |\n| `a \\|\\| b` |',
    )
  })

  it.each([
    ['no backslash', 'a | b', 'a \\| b'],
    ['an escaped backslash', 'a \\\\| b', 'a \\\\\\| b'],
    ['a backslash in code', '`a\\|b`', '`a\\|b`'],
  ])('keeps a pipe after %s in its cell', (_, cell, escaped) => {
    let markdown = toTable(['Code', 'Next'], [[cell, 'c']])

    expect(markdown.split('\n', 3)[2]).toBe(`| ${escaped} | c |`)
    expect(
      fromMarkdown(markdown, {
        mdastExtensions: [gfmFromMarkdown()],
        extensions: [gfm()],
      }).children[0],
    ).toMatchObject({
      children: [{}, { children: [{}, { children: [{ value: 'c' }] }] }],
      type: 'table',
    })
  })

  it('leaves out the spaces around a cell', () => {
    expect(toTable(['Description'], [['Changes the delay. ']])).toBe(
      '| Description |\n| --- |\n| Changes the delay. |',
    )
  })
})
