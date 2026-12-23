import { afterEach, describe, expect, it, vi } from 'vitest'

import { setEnvironment } from '../../../core/commands/set-environment'

describe('setEnvironment', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('replaces the mode of the process', () => {
    vi.stubEnv('NODE_ENV', 'production')
    setEnvironment('development')
    expect(process.env['NODE_ENV']).toBe('development')
  })

  it('turns off the reports and the update notice of Astro', () => {
    vi.stubEnv('ASTRO_DISABLE_UPDATE_CHECK', undefined)
    vi.stubEnv('ASTRO_TELEMETRY_DISABLED', undefined)
    setEnvironment('production')
    expect(process.env['ASTRO_DISABLE_UPDATE_CHECK']).toBe('true')
    expect(process.env['ASTRO_TELEMETRY_DISABLED']).toBe('1')
  })

  it('keeps the values that the user set', () => {
    vi.stubEnv('ASTRO_DISABLE_UPDATE_CHECK', 'false')
    vi.stubEnv('ASTRO_TELEMETRY_DISABLED', '0')
    setEnvironment('production')
    expect(process.env['ASTRO_DISABLE_UPDATE_CHECK']).toBe('false')
    expect(process.env['ASTRO_TELEMETRY_DISABLED']).toBe('0')
  })
})
