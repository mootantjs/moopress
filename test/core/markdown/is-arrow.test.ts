import { describe, expect, it } from 'vitest'

import { isArrow } from '../../../core/markdown/is-arrow'

describe('isArrow', () => {
  it.each([' → ', '→', ' ->\n', '->'])('takes %j', value => {
    expect(isArrow({ type: 'text', value })).toBe(true)
  })

  it.each([
    undefined,
    { type: 'inlineCode', value: '→' },
    { type: 'element' },
    { value: ' now → ', type: 'text' },
    { type: 'text', value: '=>' },
    { type: 'text', value: '' },
  ])('refuses %o', node => {
    expect(isArrow(node)).toBe(false)
  })
})
