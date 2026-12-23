import { describe, expect, it } from 'vitest'

import { defineConfig } from '../../core/define-config'

describe('defineConfig', () => {
  it('returns the configuration unchanged', () => {
    let config = { analytics: { fathom: { site: 'ABCDEFG' } }, title: 'Docs' }

    expect(defineConfig(config)).toBe(config)
  })
})
