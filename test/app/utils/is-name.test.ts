import { describe, expect, it } from 'vitest'

import { isName } from '../../../app/utils/is-name'

describe('isName', () => {
  it.each(['react', 'react-native', 'vue3', 'a', 'a-1'])('accepts %s', name => {
    expect(isName(name)).toBe(true)
  })

  it.each(['', 'React', '3d', '-react', 'react-', 'react--dom', 'react_dom'])(
    'rejects %j',
    name => {
      expect(isName(name)).toBe(false)
    },
  )
})
