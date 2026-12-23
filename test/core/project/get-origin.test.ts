import { describe, expect, it } from 'vitest'

import { getOrigin } from '../../../core/project/get-origin'

describe('getOrigin', () => {
  it('keeps the scheme, the host and the port of an address', () => {
    expect(getOrigin('https://cdn.usefathom.com/script.js')).toBe(
      'https://cdn.usefathom.com',
    )
    expect(getOrigin('http://localhost:8080/script.js?v=1')).toBe(
      'http://localhost:8080',
    )
  })
})
