import { describe, expect, it } from 'vitest'

import { getNamespace } from '../../../core/project/get-namespace'

describe('getNamespace', () => {
  it.each([
    ['@mootant/plugin-react', 'react'],
    ['mootant-plugin-timers', 'timers'],
    ['@acme/mootant-plugin-react-native', 'react-native'],
    ['@mootant/plugin-vue3', 'vue3'],
  ])('takes the namespace of %s', (packageName, namespace) => {
    expect(getNamespace(packageName)).toBe(namespace)
  })

  it.each([
    'mootant',
    'plugin-react',
    '@mootant/design',
    '@mootant/plugin-',
    '@mootant/plugin-React',
    'mootant-plugin-react--dom',
    '@acme/mootant-plugin-3d',
    '@acme/sub/mootant-plugin-react',
  ])('returns null for %s', packageName => {
    expect(getNamespace(packageName)).toBeNull()
  })
})
