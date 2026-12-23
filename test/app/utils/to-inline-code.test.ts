import { describe, expect, it } from 'vitest'

import { toInlineCode } from '../../../app/utils/to-inline-code'

describe('toInlineCode', () => {
  it.each([
    ['plain text', 'react/effect-dependencies', '`react/effect-dependencies`'],
    ['backticks inside', 'a `b` c', '``a `b` c``'],
    ['a longer run of backticks later', 'a `b` ``c`` d', '```a `b` ``c`` d```'],
    ['a backtick at the start', '`a', '`` `a ``'],
    ['a backtick at the end', 'a``', '``` a`` ```'],
    ['a space at both ends', ' a ', '`  a  `'],
    ['a space at the start', ' a', '` a`'],
    ['a space at the end', 'a ', '`a `'],
    ['only spaces', '  ', '`  `'],
    ['several lines', 'if (a) {\n  b()\n\n}', '`if (a) { b() }`'],
    ['two spaces in a line', 'a  b', '`a  b`'],
  ])('writes code with %s', (_, text, markdown) => {
    expect(toInlineCode(text)).toBe(markdown)
  })
})
