import { describe, expect, it } from 'vitest'

import { getLicenseName } from '../../../app/utils/get-license-name'

describe('getLicenseName', () => {
  it('names a single license', () => {
    expect(getLicenseName('MIT')).toBe('the MIT License')
    expect(getLicenseName('GPL-2.0+')).toBe('the GPL-2.0+ License')
    expect(getLicenseName(' ( Apache-2.0 ) ')).toBe('the Apache-2.0 License')
  })

  it('names a license that is not an SPDX identifier', () => {
    expect(getLicenseName('MIT License')).toBe('the MIT License')
    expect(getLicenseName('Open Licence 2.0')).toBe('the Open Licence 2.0')
    expect(getLicenseName('Apache 2.0')).toBe('the Apache 2.0 License')
    expect(getLicenseName('Licensed-1.0')).toBe('the Licensed-1.0 License')
  })

  it('names a license with an exception as one license', () => {
    expect(getLicenseName('GPL-2.0-only WITH Classpath-exception-2.0')).toBe(
      'the GPL-2.0-only WITH Classpath-exception-2.0 License',
    )
  })

  it('names an expression of several licenses without outer parentheses', () => {
    expect(getLicenseName('(MIT OR Apache-2.0)')).toBe(
      'the MIT OR Apache-2.0 licenses',
    )
    expect(getLicenseName('MIT and Apache License 2.0')).toBe(
      'the MIT and Apache License 2.0 licenses',
    )
    expect(getLicenseName('MIT OR Apache-2.0')).toBe(
      'the MIT OR Apache-2.0 licenses',
    )
  })

  it('keeps the parentheses of the parts of an expression', () => {
    expect(getLicenseName('(MIT OR ISC) AND (Apache-2.0 OR ISC)')).toBe(
      'the (MIT OR ISC) AND (Apache-2.0 OR ISC) licenses',
    )
    expect(getLicenseName('((MIT OR ISC) AND Apache-2.0)')).toBe(
      'the ((MIT OR ISC) AND Apache-2.0) licenses',
    )
    expect(getLicenseName('(MIT OR ISC')).toBe('the (MIT OR ISC licenses')
  })

  it('names a license that only its file describes', () => {
    expect(getLicenseName(null)).toBe('the license')
    expect(getLicenseName('()')).toBe('the license')
    expect(getLicenseName('')).toBe('the license')
  })
})
