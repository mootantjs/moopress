import { describe, expect, it } from 'vitest'

import { getChangedRange } from '../../../core/markdown/get-changed-range'

describe('getChangedRange', () => {
  it('widens the change to whole operators', () => {
    expect(getChangedRange('a > b', 'a >= b')).toStrictEqual({
      suffix: ' b',
      prefix: 'a ',
      before: '>',
      after: '>=',
    })
  })

  it('takes division for operators', () => {
    expect(getChangedRange('a / 10 / b', 'a / 1 / b')).toStrictEqual({
      prefix: 'a / ',
      suffix: ' / b',
      before: '10',
      after: '1',
    })
  })

  it.each([
    ['/a/.test(b)', '!/a/.test(b)', '', '!'],
    ['/^a/', '/a/', '^', ''],
    ['/a+/', '/a*/', '+', '*'],
    ['/a/', '/aa/', '', 'a'],
    ['/aa/', '/a/', 'a', ''],
  ])('finds the exact change of %s -> %s', (original, mutant, ...changed) => {
    let { before, after } = getChangedRange(original, mutant)

    expect([before, after]).toStrictEqual(changed)
  })

  it('keeps the exact characters of a regular expression', () => {
    expect(getChangedRange('/ab+c/u', '/abc/u')).toStrictEqual({
      suffix: 'c/u',
      prefix: '/ab',
      before: '+',
      after: '',
    })
    expect(getChangedRange('/a/u', '/a/u')).toStrictEqual({
      prefix: '/a/u',
      suffix: '',
      before: '',
      after: '',
    })
  })
})
