import { describe, expect, it } from 'vitest'

import { removeTitle, findTitle } from '../../../app/utils/remove-title'

/**
 * Byte order mark, which some editors put at the start of a file.
 */
const BYTE_ORDER_MARK = '\u{FEFF}'

describe('removeTitle', () => {
  it('drops the title and the blank lines around it', () => {
    expect(removeTitle('# Changelog\n\n## v1.0.0\n')).toBe('## v1.0.0\n')
    expect(removeTitle('\n\n# Changelog\n\n\nText')).toBe('Text')
    expect(removeTitle('# Changelog #   \nText')).toBe('Text')
    expect(removeTitle('  # Changelog\n \t\nText')).toBe('Text')
  })

  it('drops a setext title', () => {
    expect(removeTitle('Changelog\n=========\n\nText')).toBe('Text')
    expect(removeTitle('Plugin\nchangelog\n===   \n\nText')).toBe('Text')
  })

  it('keeps the line endings and the indentation of the text', () => {
    expect(removeTitle('# Title\r\n\r\nText\r\n')).toBe('Text\r\n')
    expect(removeTitle('# Title\r\rText')).toBe('Text')
    expect(removeTitle('# Title\n\n    code\n')).toBe('    code\n')
    expect(removeTitle('# Title\n\n\tcode')).toBe('\tcode')
  })

  it('drops a title after a byte order mark', () => {
    expect(removeTitle(`${BYTE_ORDER_MARK}# Title\n\nText`)).toBe('Text')
    expect(removeTitle(`${BYTE_ORDER_MARK}Text`)).toBe(`${BYTE_ORDER_MARK}Text`)
  })

  it('drops a title after HTML comments and keeps the comments', () => {
    expect(
      removeTitle('<!-- markdownlint-disable MD025 -->\n\n# Title\n\nText\n'),
    ).toBe('<!-- markdownlint-disable MD025 -->\n\nText\n')
    expect(removeTitle('<!-- note -->\n# Title\n')).toBe('<!-- note -->\n')
    expect(removeTitle('<!---->\n# Title\n\nText')).toBe('<!---->\nText')
    expect(
      removeTitle('<!-- a --><!-- b -->\n<!--\n  c\n-->\nTitle\n===\n\nText'),
    ).toBe('<!-- a --><!-- b -->\n<!--\n  c\n-->\nText')
    expect(
      removeTitle(`${BYTE_ORDER_MARK}<!-- note -->\r\n\r\n# Title\r\nText`),
    ).toBe('<!-- note -->\r\n\r\nText')
  })

  it('returns nothing for a file with only a title', () => {
    expect(removeTitle('# Title')).toBe('')
    expect(removeTitle('# Title\n\n  ')).toBe('')
    expect(removeTitle('')).toBe('')
  })

  it('keeps a file that does not start with a title as it is', () => {
    for (let markdown of [
      '## v1.0.0\n\n# Title\n',
      'Text\n\n# Title\n',
      '<!-- note --> <div>\n\n# Title\n',
      '<div>\n\n# Title\n',
      '<div><!-- note -->\n\n# Title\n',
      '| Name |\n| --- |\n===\n',
      '<!-- note -->\n\n## Part\n',
      '<!-- note -->\n',
      '[link]: https://example.com\n# Title\n',
      '> # Title\n',
      '    # Title\n',
    ]) {
      expect(removeTitle(markdown)).toBe(markdown)
    }
  })

  it('keeps versions of the first level as second level headings', () => {
    expect(
      removeTitle(
        [
          '# [2.0.0](https://github.com/o/r/compare/v1.1.1...v2.0.0) (2026-03-01)',
          '',
          '### Features',
          '',
          '- Add `# 1.0.0`',
          '',
          '## 1.1.1',
          '',
          '#  1.1.0  #',
          '',
          'Text',
        ].join('\n'),
      ),
    ).toBe(
      [
        '## [2.0.0](https://github.com/o/r/compare/v1.1.1...v2.0.0) (2026-03-01)',
        '',
        '### Features',
        '',
        '- Add `# 1.0.0`',
        '',
        '## 1.1.1',
        '',
        '##  1.1.0  #',
        '',
        'Text',
      ].join('\n'),
    )
    expect(
      removeTitle('# Changelog\n\n# v2.0.0\n\n## Features\n\n# v1.0.0\n'),
    ).toBe('## v2.0.0\n\n### Features\n\n## v1.0.0\n')
    expect(removeTitle('# Changelog\n\n### 1.0.2\n')).toBe('### 1.0.2\n')
  })

  it('writes setext versions as second level headings', () => {
    expect(
      removeTitle('unreleased\n===\n\n2.0.0 /\r\n  2026-03-01\r\n====\r\nText'),
    ).toBe('## unreleased\n\n## 2.0.0 / 2026-03-01\r\nText')
    expect(removeTitle('1.0.0\n=====\n\nFeatures\n--------\n\nText')).toBe(
      '## 1.0.0\n\n### Features\n\nText',
    )
    expect(removeTitle('1.0.0\r=====\rText')).toBe('## 1.0.0\rText')
  })

  it('keeps a byte order mark before a version', () => {
    expect(removeTitle(`${BYTE_ORDER_MARK}# 1.0.0\n\nText`)).toBe(
      `${BYTE_ORDER_MARK}## 1.0.0\n\nText`,
    )
  })
})

describe('findTitle', () => {
  it('finds a first level heading after HTML comments', () => {
    let title = {
      children: [{ value: 'Changelog', type: 'text' }],
      type: 'heading',
      depth: 1,
    }

    expect(findTitle([title])).toBe(0)
    expect(findTitle([{ value: ' <!-- a --> ', type: 'html' }, title])).toBe(1)
    expect(findTitle([{ ...title, depth: 2 }])).toBe(-1)
    expect(findTitle([])).toBe(-1)
  })

  it('does not take a version for the title', () => {
    expect(
      findTitle([
        {
          children: [
            { value: '<a name="2.0.0">', type: 'html' },
            { children: [{ value: '2.0.0', type: 'text' }], type: 'link' },
            { value: ' (2026-03-01)', type: 'text' },
          ],
          type: 'heading',
          depth: 1,
        },
      ]),
    ).toBe(-1)
  })
})
