import { describe, expect, it } from 'vitest'

import { applyChanges } from '../../../app/utils/apply-changes'

describe('applyChanges', () => {
  it('replaces parts of a text in any order', () => {
    expect(
      applyChanges('one two three', [
        { text: 'first', start: 0, end: 3 },
        { text: 'third', start: 8, end: 13 },
        { start: 3, text: '', end: 7 },
      ]),
    ).toBe('first third')
  })

  it('keeps a text without changes', () => {
    expect(applyChanges('text', [])).toBe('text')
  })
})
