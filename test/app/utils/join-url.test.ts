import { describe, expect, it } from 'vitest'

import { joinUrl } from '../../../app/utils/join-url'

describe('joinUrl', () => {
  it.each([
    ['/', 'mutators/await-removal', '/mutators/await-removal'],
    ['/react/', 'mutators/await-removal', '/react/mutators/await-removal'],
    ['/react/', '', '/react/'],
  ])('joins %s and %j', (base, page, url) => {
    expect(joinUrl(base, page)).toBe(url)
  })
})
