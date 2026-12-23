import { describe, expect, it } from 'vitest'

import { isVersion } from '../../../app/utils/is-version'

describe('isVersion', () => {
  it.each([
    '2.0.0',
    'v2.0.0',
    'V1.0',
    '[2.0.0] - 2026-03-01',
    '2.0.0 (2026-03-01)',
    '3.1.2 / 2022-01-27',
    '1.0.0-beta.1',
    'Version 4.0.0 (2018-01-28)',
    '🎉 v1.0.0',
    'Unreleased',
    '[Unreleased]',
    'unreleased changes',
  ])('takes "%s" for a release', title => {
    expect(isVersion(title)).toBe(true)
  })

  it.each([
    'Changelog',
    'Changelog 2.0.0',
    'CHANGELOG 6.x',
    'Migrate to 2.0.0',
    'Versions',
    'Features',
    '10 rules',
    '1. Fork the repository',
    'n.n.n / 2014-02-09',
    '',
  ])('does not take "%s" for a release', title => {
    expect(isVersion(title)).toBe(false)
  })
})
