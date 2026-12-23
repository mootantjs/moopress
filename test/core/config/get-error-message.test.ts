import { describe, expect, it } from 'vitest'

import { getErrorMessage } from '../../../core/config/get-error-message'

describe('getErrorMessage', () => {
  it('returns the message of an error', () => {
    expect(getErrorMessage(new TypeError('Cannot read the title.'))).toBe(
      'Cannot read the title.',
    )
  })

  it('names an error without a message', () => {
    let error = new TypeError('Cannot read the title.')
    error.message = ''

    expect(getErrorMessage(error)).toBe('TypeError')
  })

  it.each([
    {
      thrown: Object.assign(Object.create(null), { code: 1 }) as unknown,
      text: '[Object: null prototype] { code: 1 }',
      name: 'object without a prototype',
    },
    { thrown: 'No title', text: 'No title', name: 'string' },
    { thrown: undefined, text: 'undefined', name: 'undefined' },
    { thrown: null, text: 'null', name: 'null' },
    { name: 'number', text: '42', thrown: 42 },
  ])('describes a thrown $name', ({ thrown, text }) => {
    expect(getErrorMessage(thrown)).toBe(text)
  })
})
