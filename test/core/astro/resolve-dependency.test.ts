import { readFileSync, realpathSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import path from 'node:path'

import { resolveDependency } from '../../../core/astro/resolve-dependency'

/**
 * Directory of the repository, which is the package.
 */
let root = path.resolve(import.meta.dirname, '../../..')

describe('resolveDependency', () => {
  it.each(['astro', '@mootant/design', 'takumi-js'])(
    'finds the real directory of %s',
    name => {
      let directory = resolveDependency(name)

      expect(directory).toBe(
        realpathSync(path.join(root, 'node_modules', name)),
      )
      expect(
        JSON.parse(readFileSync(path.join(directory, 'package.json'), 'utf8')),
      ).toMatchObject({ name })
    },
  )

  it('asks to reinstall Moopress when a dependency is missing', () => {
    expect(() => resolveDependency('moopress-missing-dependency')).toThrow(
      'Cannot find moopress-missing-dependency. Reinstall moopress.',
    )
  })
})
