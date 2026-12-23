import { describe, expect, it } from 'vitest'

import { readOwnPackage } from '../../../core/astro/read-own-package'
import manifest from '../../../package.json' with { type: 'json' }

describe('readOwnPackage', () => {
  it('reads the version and the dependencies of Moopress', () => {
    let { dependencies, version } = readOwnPackage()
    expect(version).toBe(manifest.version)
    expect(dependencies).toStrictEqual(manifest.dependencies)
  })
})
