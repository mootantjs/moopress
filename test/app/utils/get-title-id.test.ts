import { describe, expect, it } from 'vitest'

import type { TitleNode } from '../../../app/utils/remove-title'

import { getTitleId } from '../../../app/utils/get-title-id'

/**
 * Builds a heading.
 *
 * @param title - Text of the heading.
 * @param depth - Level of the heading.
 * @returns Node of the heading.
 */
function getHeading(title: string, depth: number): TitleNode {
  return {
    children: [{ value: title, type: 'text' }],
    type: 'heading',
    depth,
  }
}

describe('getTitleId', () => {
  it('gives the title of a file its anchor on GitHub', () => {
    expect(
      getTitleId([
        { value: '<!-- note -->', type: 'html' },
        getHeading('How to contribute?', 1),
        getHeading('Setup', 2),
      ]),
    ).toBe('how-to-contribute')
  })

  it('gives a title another id when the page has its anchor', () => {
    expect(getTitleId([getHeading('Main content', 1)])).toBe('main-content-1')
    expect(getTitleId([getHeading('🚀', 1)])).toBe('section')
  })

  it('finds no id without a title', () => {
    expect(getTitleId([getHeading('Setup', 2)])).toBeNull()
    expect(getTitleId([getHeading('1.0.0', 1)])).toBeNull()
    expect(getTitleId([])).toBeNull()
  })
})
