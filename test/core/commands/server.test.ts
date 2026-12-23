import { describe, expect, it } from 'vitest'

import { getServerUrl } from '../../../core/commands/server'

describe('getServerUrl', () => {
  it.each([
    [4321, '/', 'http://localhost:4321/'],
    [3000, '/react/', 'http://localhost:3000/react/'],
  ])('builds the address of port %i and base %s', (port, base, url) => {
    expect(getServerUrl(port, base)).toBe(url)
  })
})
