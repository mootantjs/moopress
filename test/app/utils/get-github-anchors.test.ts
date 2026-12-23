import { describe, expect, it } from 'vitest'

import {
  getGitHubAnchors,
  getGitHubText,
} from '../../../app/utils/get-github-anchors'

describe('getGitHubAnchors', () => {
  it('drops punctuation and emoji and turns spaces into hyphens', () => {
    expect(
      getGitHubAnchors(['v1.1.0', '🚀 Features', 'snake_case?']),
    ).toStrictEqual(['v110', '-features', 'snake_case'])
  })

  it('numbers repeated anchors', () => {
    expect(
      getGitHubAnchors(['Fixes', 'Fixes', 'Fixes 1', 'Fixes']),
    ).toStrictEqual(['fixes', 'fixes-1', 'fixes-1-1', 'fixes-2'])
  })
})

describe('getGitHubText', () => {
  it('joins the text of the children without raw HTML', () => {
    expect(
      getGitHubText({
        children: [
          { value: '<a name="top">', type: 'html' },
          { value: 'Use ', type: 'text' },
          { type: 'inlineCode', value: 'off' },
          { value: '</a>', type: 'html' },
          { type: 'break' },
        ],
        type: 'heading',
      }),
    ).toBe('Use off')
  })
})
