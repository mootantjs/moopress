import { describe, expect, it } from 'vitest'

import { addEntryName } from '../../../app/utils/add-entry-name'

describe('addEntryName', () => {
  it('puts the name before the message of an error', () => {
    let error = new TypeError('No token')

    expect(addEntryName(error, 'src/index.ts')).toBe(error)
    expect(error.message).toBe('Cannot load src/index.ts: No token')
  })

  it.each([
    {
      thrown: Object.assign(new TypeError('No token'), { message: '' }),
      given: 'an error without a message',
      message: 'TypeError',
    },
    {
      thrown: Object.assign(new Error('No token'), { message: 42 }),
      given: 'a message that is not a text',
      message: '42',
    },
    {
      thrown: new DOMException('No token', 'DataCloneError'),
      given: 'a message that has only a getter',
      message: 'No token',
    },
  ])('puts the name before the text for $given', ({ message, thrown }) => {
    addEntryName(thrown, 'index.js')

    expect(thrown.message).toBe(`Cannot load index.js: ${message}`)
  })

  it('names the entry once in an error that comes again', () => {
    let error = new Error('No token')

    addEntryName(error, 'index.js')
    addEntryName(error, 'index.js')

    expect(error.message).toBe('Cannot load index.js: No token')
  })

  it('leaves an error that nothing may change', () => {
    let error = Object.freeze(new Error('No token'))

    expect(addEntryName(error, 'index.js')).toBe(error)
    expect(error.message).toBe('No token')
  })

  it.each(['No token', null, undefined])('leaves the thrown %s', thrown => {
    expect(addEntryName(thrown, 'index.js')).toBe(thrown)
  })
})
