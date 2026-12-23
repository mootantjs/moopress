import { fromMarkdown } from 'mdast-util-from-markdown'
import { describe, expect, it } from 'vitest'

import { escapeMarkdown } from '../../../app/utils/escape-markdown'

describe('escapeMarkdown', () => {
  it.each([
    ['plain words', 'Removes await before a call.'],
    ['a bracket', 'Remove ]'],
    ['a link', 'See [docs](https://example.com).'],
    ['a backslash', 'Turns \\d into \\D, also \\] and \\\\.'],
    ['a tag', 'Removes <Suspense> and </b>.'],
  ])('keeps %s as the page shows it', (_, text) => {
    expect(
      fromMarkdown(`[${escapeMarkdown(text)}](./page.md)`).children,
    ).toMatchObject([
      {
        children: [
          {
            children: [{ type: 'text', value: text }],
            url: './page.md',
            type: 'link',
          },
        ],
        type: 'paragraph',
      },
    ])
  })

  it('leaves code between backticks as it is', () => {
    expect(escapeMarkdown('Turns `a[0]` and [b] into `\\d`.')).toBe(
      'Turns `a[0]` and \\[b\\] into `\\d`.',
    )
    expect(escapeMarkdown('Doubles ` and [')).toBe('Doubles ` and \\[')
  })

  it('writes the lines of the text on one line', () => {
    expect(escapeMarkdown('Changes the delay\n\n  of a timer.\n')).toBe(
      'Changes the delay of a timer.',
    )
  })
})
