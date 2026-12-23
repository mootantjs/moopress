import { describe, expect, it } from 'vitest'

import { toImportName } from '../../../app/utils/to-import-name'

describe('toImportName', () => {
  it('names a default export after the namespace', () => {
    expect(toImportName(null, 'react')).toBe('react')
    expect(toImportName(null, 'react-native')).toBe('reactNative')
    expect(toImportName(null, 'vue-3-sfc')).toBe('vue3Sfc')
  })

  it('keeps the name of a named export', () => {
    expect(toImportName('reactPlugin', 'react')).toBe('reactPlugin')
    expect(toImportName('$timers_2', 'timers')).toBe('$timers_2')
    expect(toImportName('élan', 'timers')).toBe('élan')
    expect(toImportName('t', 'timers')).toBe('t')
  })

  it('adds Plugin to the words that a module cannot import', () => {
    let words =
      'arguments await break case catch class const continue debugger default delete do else enum eval export extends false finally for function if implements import in instanceof interface let new null package private protected public return static super switch this throw true try typeof var void while with yield'.split(
        ' ',
      )

    expect(words.map(word => toImportName(null, word))).toStrictEqual(
      words.map(word => `${word}Plugin`),
    )
    expect(toImportName('enum', 'timers')).toBe('enumPlugin')
  })

  it('keeps the words that only TypeScript or a part of the syntax reserves', () => {
    let words = ['as', 'async', 'from', 'get', 'of', 'set', 'string', 'type']

    expect(words.map(word => toImportName(null, word))).toStrictEqual(words)
  })

  it('keeps the word that the configuration imports from Mootant free', () => {
    expect(toImportName(null, 'define-config')).toBe('defineConfigPlugin')
    expect(toImportName('defineConfig', 'timers')).toBe('defineConfigPlugin')
  })

  it.each(['react-native', '3d', 'my plugin', ''])(
    'names the export %j, which is no JavaScript name, after the namespace',
    name => {
      expect(toImportName(name, 'react-native')).toBe('reactNative')
      expect(toImportName(name, 'enum')).toBe('enumPlugin')
    },
  )
})
