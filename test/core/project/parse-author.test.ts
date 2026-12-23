import { describe, expect, it } from 'vitest'

import { getAuthorName, parseAuthor } from '../../../core/project/parse-author'

describe('parseAuthor', () => {
  it.each([
    {
      value: 'Example Author <author@example.com> (https://example.com)',
      expected: { url: 'https://example.com', name: 'Example Author' },
    },
    {
      expected: { url: 'https://example.com', name: 'Example Author' },
      value: '  Example Author  ( https://example.com )  ',
    },
    {
      expected: { name: 'Example Author', url: null },
      value: 'Example Author <author@example.com>',
    },
    {
      expected: { url: 'https://example.com', name: 'Example Author' },
      value: 'Example Author (https://example.com) (Example, Inc.)',
    },
    {
      expected: { name: 'Example Author', url: null },
      value: 'Example Author ()',
    },
    {
      expected: { name: 'Example Author', url: null },
      value: 'Example Author',
    },
  ])('reads $value', ({ expected, value }) => {
    expect(parseAuthor(value)).toStrictEqual(expected)
  })

  it.each(['<author@example.com> (https://example.com)', '  ', ''])(
    'finds no name in %o',
    value => {
      expect(parseAuthor(value).name).toBeNull()
    },
  )

  it.each([
    {
      expected: { url: 'https://example.com', name: null },
      value: 'author@example.com (https://example.com)',
    },
    {
      value: 'Example Author author@example.com (https://example.com)',
      expected: { url: 'https://example.com', name: 'Example Author' },
    },
    {
      expected: { name: 'Example Author', url: null },
      value: 'Example Author <author@example.com>',
    },
    { expected: { name: null, url: null }, value: 'author@example.com' },
  ])('leaves out the email of $value', ({ expected, value }) => {
    expect(parseAuthor(value)).toStrictEqual(expected)
  })
})

describe('getAuthorName', () => {
  it.each([
    ['  Example Author ', 'Example Author'],
    ['Example Author author@example.com', 'Example Author'],
    ['Example author@example.com Author', 'Example Author'],
    ['author@example.com Example Author', 'Example Author'],
    ['Example Author <author@example.com>', 'Example Author'],
    ['Example Author<author@example.com>', 'Example Author'],
    ['Example Author (author@example.com)', 'Example Author'],
    ['Example Author [author@example.com]', 'Example Author'],
    ['Example Author mailto:author@example.com', 'Example Author'],
    ["Example Author o'author@localhost", 'Example Author'],
  ])('leaves out the email of %s', (text, name) => {
    expect(getAuthorName(text)).toBe(name)
  })

  it.each([
    '@author',
    'Example Author (@author)',
    'Example Author @author@example.com',
    'Example Author https://example.com/@author',
    'Example Author (Example, Inc.)',
  ])('keeps %s, which has no email', text => {
    expect(getAuthorName(text)).toBe(text)
  })

  it.each(['author@example.com', '<author@example.com>', '  ', ''])(
    'finds no name in %o',
    text => {
      expect(getAuthorName(text)).toBeNull()
    },
  )
})
