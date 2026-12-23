import { describe, expect, it } from 'vitest'
import path from 'node:path'

import {
  getAppDirectory,
  getPackageRoot,
} from '../../../core/astro/get-package-root'

/**
 * Directory of the repository, which is the package.
 */
let root = path.resolve(import.meta.dirname, '../../..')

describe('getPackageRoot', () => {
  it('finds the directory of the package from the sources', () => {
    expect(getPackageRoot()).toBe(root)
    expect(getPackageRoot()).toBe(root)
  })
})

describe('getAppDirectory', () => {
  it('finds the app of the package', () => {
    expect(getAppDirectory()).toBe(path.join(root, 'app'))
  })
})
