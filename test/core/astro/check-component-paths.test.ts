import { describe, expect, it } from 'vitest'
import path from 'node:path'

import { checkComponentPaths } from '../../../core/astro/check-component-paths'
import { getPackageRoot } from '../../../core/astro/get-package-root'

/**
 * First directory of the path of the package, such as `Users` or `home`.
 */
let top = getPackageRoot().split('/', 2)[1]!

describe('checkComponentPaths', () => {
  it('accepts a project that shares a parent directory with Moopress', () => {
    expect(() => {
      checkComponentPaths(path.join(getPackageRoot(), '.moopress'))
    }).not.toThrow()
    expect(() => {
      checkComponentPaths(`/${top}/elsewhere/plugin/.moopress`)
    }).not.toThrow()
  })

  it('rejects a project that shares only the root of the file system', () => {
    let root = `/${top}-other/plugin/.moopress`

    expect(() => {
      checkComponentPaths(root)
    }).toThrow(
      `Moopress from ${path.join(getPackageRoot(), 'app')} cannot build a project in ${root}: they share no parent directory but the root of the file system. Install moopress in the project: npm install -D moopress.`,
    )
  })
})
