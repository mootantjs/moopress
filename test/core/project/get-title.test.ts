import { describe, expect, it } from 'vitest'

import { getSiteName, getTitle } from '../../../core/project/get-title'

describe('getTitle', () => {
  it.each([
    ['react', 'React Plugin'],
    ['react-native', 'React Native Plugin'],
    ['vue3', 'Vue3 Plugin'],
  ])('names the plugin of the namespace %s', (namespace, title) => {
    expect(getTitle(namespace, '@mootant/plugin-react')).toBe(title)
  })

  it('takes the package name without a namespace', () => {
    expect(getTitle(null, 'acme-mutators')).toBe('acme-mutators')
  })
})

describe('getSiteName', () => {
  it.each([
    ['React Plugin', 'Mootant React Plugin'],
    ['acme-mutators', 'Mootant acme-mutators'],
    ['Mootantjs Mutators', 'Mootant Mootantjs Mutators'],
    ['ReactMootant Mutators', 'Mootant ReactMootant Mutators'],
  ])('puts Mootant before %s', (title, siteName) => {
    expect(getSiteName(title)).toBe(siteName)
  })

  it.each([
    'Mootant React Plugin',
    'React Plugin for MOOTANT',
    'mootant-timers',
  ])('keeps %s, which names Mootant', title => {
    expect(getSiteName(title)).toBe(title)
  })
})
