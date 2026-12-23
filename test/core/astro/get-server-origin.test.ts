import { describe, expect, it } from 'vitest'

import { getServerOrigin } from '../../../core/astro/get-server-origin'

describe('getServerOrigin', () => {
  it.each([
    ['127.0.0.1', 'http://127.0.0.1:4321'],
    ['::ffff:127.0.0.1', 'http://127.0.0.1:4321'],
    ['::1', 'http://[::1]:4321'],
    ['::ffff:abcd', 'http://[::ffff:abcd]:4321'],
    ['::ffff:1234:5678', 'http://[::ffff:1234:5678]:4321'],
    [undefined, 'http://localhost:4321'],
  ])('reaches a server on %s', (localAddress, origin) => {
    expect(getServerOrigin({ localPort: 4321, localAddress })).toBe(origin)
  })
})
