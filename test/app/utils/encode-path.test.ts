import { describe, expect, it } from 'vitest'

import { encodePath } from '../../../app/utils/encode-path'

describe('encodePath', () => {
  it('keeps the slashes between segments', () => {
    expect(encodePath('packages/plugin-react/docs')).toBe(
      'packages/plugin-react/docs',
    )
  })

  it('encodes the characters that end a path', () => {
    expect(encodePath('release/#1/my file?.md')).toBe(
      'release/%231/my%20file%3F.md',
    )
  })

  it('keeps an empty path', () => {
    expect(encodePath('')).toBe('')
  })
})
