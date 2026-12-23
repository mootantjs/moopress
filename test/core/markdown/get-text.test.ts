import { describe, expect, it } from 'vitest'

import { getText } from '../../../core/markdown/get-text'

describe('getText', () => {
  it('joins the text of a node and the nodes under it', () => {
    expect(
      getText({
        children: [
          { value: 'With the mutant,', type: 'text' },
          { type: 'break' },
          {
            children: [{ value: 'lineTotal()', type: 'inlineCode' }],
            type: 'strong',
          },
        ],
        type: 'paragraph',
      }),
    ).toBe('With the mutant,lineTotal()')
  })
})
