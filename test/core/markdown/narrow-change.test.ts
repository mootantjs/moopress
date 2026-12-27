import { describe, expect, it } from 'vitest'

import { narrowChange } from '../../../core/markdown/narrow-change'

/**
 * Narrows a change and prints the changed parts.
 *
 * @param original - Text before the change.
 * @param replacement - Text after the change.
 * @returns Changed parts of both texts.
 */
function narrow(original: string, replacement: string): [string, string] {
  let before = [...original]
  let after = [...replacement]
  let part = narrowChange(before, after)
  return [
    before.slice(part.start, part.originalEnd).join(''),
    after.slice(part.start, part.replacementEnd).join(''),
  ]
}

describe('narrowChange', () => {
  it.each([
    ['depth > 0', 'depth >= 0', '>', '>='],
    ['depth === 0', 'depth <= 0', '===', '<='],
    ['limit = 10', 'limit = 11', '10', '11'],
    ['a ?? b', 'a || b', '??', '||'],
    ['a.b', 'a?.b', '.', '?.'],
    ["'ok'", "''", 'ok', ''],
    ['ready', 'true', 'ready', 'true'],
    ['a ** b', 'a * b', '**', '*'],
    ['is', 'has', 'is', 'has'],
    ['10', '0', '10', '0'],
    ['x', 'x1', 'x', 'x1'],
    ['same', 'same', '', ''],
  ])('narrows %s -> %s to %s -> %s', (original, replacement, ...expected) => {
    expect(narrow(original, replacement)).toStrictEqual(expected)
  })

  it.each([
    ['isBefore(a, b)', '!isBefore(b, a)', 'isBefore(a, b)', '!isBefore(b, a)'],
    ['f(g(a)) + 1', 'h(k(b)) + 1', 'f(g(a))', 'h(k(b))'],
    ['f({ a }) + 1', 'g({ b }) + 1', 'f({ a })', 'g({ b })'],
    ['f([a, b])', 'g([b, a])', 'f([a, b])', 'g([b, a])'],
    ['f(g(a))', 'h(b)', 'f(g(a))', 'h(b)'],
  ])(
    'adds the closing brackets of %s -> %s whose opening ones differ',
    (original, replacement, ...expected) => {
      expect(narrow(original, replacement)).toStrictEqual(expected)
    },
  )

  it.each([
    ['date.setHours(0, 0)', 'date.setHours(0)', ', 0', ''],
    ['a.isBefore(b)', '!a.isAfter(b)', 'a.isBefore', '!a.isAfter'],
    ['f(a, c)', 'g(b, c)', 'f(a', 'g(b'],
    ['[f(a)]', '[g(b)]', 'f(a)', 'g(b)'],
    ['f(a)', 'b)', 'f(a', 'b'],
    ["'[]'", "'(]'", '[', '('],
  ])(
    'leaves out the other closing brackets of %s -> %s',
    (original, replacement, ...expected) => {
      expect(narrow(original, replacement)).toStrictEqual(expected)
    },
  )

  it('slides removed text to start and end between tokens', () => {
    expect(narrow('{ a: 1, b: 2, c: 3 }', '{ a: 1, c: 3 }')).toStrictEqual([
      'b: 2, ',
      '',
    ])
    expect(narrow('first(second)', 'first(x, second)')).toStrictEqual([
      '',
      'x, ',
    ])
    expect(narrow('(a, cat, car)', '(a, car)')).toStrictEqual(['cat, ', ''])
    expect(narrow('(a, car)', '(a, cat, car)')).toStrictEqual(['', 'cat, '])
  })

  it('slides removed text to the start or end of the range', () => {
    expect(narrow("a === 'x' || a === 'y'", "a === 'y'")).toStrictEqual([
      "a === 'x' || ",
      '',
    ])
    expect(narrow('x === undefined || x === 0', 'x === 0')).toStrictEqual([
      'x === undefined || ',
      '',
    ])
    expect(
      narrow(
        "error instanceof Error && error.name === 'E'",
        "error.name === 'E'",
      ),
    ).toStrictEqual(['error instanceof Error && ', ''])
    expect(narrow("a.refStyle === 'sha' && a.ref", 'a.ref')).toStrictEqual([
      "a.refStyle === 'sha' && ",
      '',
    ])
    expect(narrow("a === 'y' || a === 'x'", "a === 'y'")).toStrictEqual([
      " || a === 'x'",
      '',
    ])
    expect(narrow('b', 'b || b')).toStrictEqual(['', ' || b'])
  })

  it('slides removed text inside the given range only to its edges', () => {
    let before = [..."f(a === 'x' || a === 'y')"]
    let after = [..."f(a === 'y')"]

    expect(
      narrowChange(before, after, {
        replacementEnd: 11,
        originalEnd: 24,
        start: 2,
      }),
    ).toStrictEqual({ replacementEnd: 2, originalEnd: 15, start: 2 })
  })

  it('widens removed text that never lies between tokens', () => {
    expect(narrow('abcd', 'abd')).toStrictEqual(['abcd', 'abd'])
  })

  it.each<[[string, string, string, string], [number, number, number]]>([
    [
      ['x = ', 'a + b', 'a - b', ''],
      [6, 7, 7],
    ],
    [
      ['x = ', 'a + ', '', 'a'],
      [4, 8, 4],
    ],
    [
      ['x = ', '', 'a + ', 'a'],
      [4, 4, 8],
    ],
    [
      ['is', 'Ready', 'Ready', 'Now'],
      [7, 7, 7],
    ],
    [
      ['..', '.rest', '.rest', ''],
      [3, 3, 3],
    ],
    [
      ['x = ', 'a', 'b', ''],
      [4, 5, 5],
    ],
  ])(
    'narrows only inside the given range of %j',
    ([prefix, before, after, suffix], [start, originalEnd, replacementEnd]) => {
      let original = [...`${prefix}${before}${suffix}`]
      let replacement = [...`${prefix}${after}${suffix}`]

      expect(
        narrowChange(original, replacement, {
          replacementEnd: prefix.length + after.length,
          originalEnd: prefix.length + before.length,
          start: prefix.length,
        }),
      ).toStrictEqual({ replacementEnd, originalEnd, start })
    },
  )
})
