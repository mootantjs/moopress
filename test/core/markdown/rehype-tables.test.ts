import { describe, expect, it } from 'vitest'

import { rehypeTables } from '../../../core/markdown/rehype-tables'
import { createRenderer } from '../../helpers/create-renderer'

let render = await createRenderer({ rehypePlugins: [rehypeTables] })

describe('rehypeTables', () => {
  it('stacks the rows of wide tables and of tables with mutants', async () => {
    let { html } = await render(
      [
        '| Option | Type | |',
        '| --- | --- | --- |',
        '| `finally` | boolean | yes |',
        '',
        '| Code | Mutant |',
        '| --- | --- |',
        '| `a` | `b` |',
        '',
        '| Name | Value |',
        '| --- | --- |',
        '| a | b |',
      ].join('\n'),
    )

    expect(html).toBe(
      [
        '<table class="stacked" role="table">',
        '<thead role="rowgroup">',
        '<tr role="row">',
        '<th role="columnheader">Option</th>',
        '<th role="columnheader">Type</th>',
        '<th role="columnheader"></th>',
        '</tr>',
        '</thead>',
        '<tbody role="rowgroup">',
        '<tr role="row">',
        '<td role="cell" data-label="Option"><code>finally</code></td>',
        '<td role="cell" data-label="Type">boolean</td>',
        '<td role="cell">yes</td>',
        '</tr>',
        '</tbody>',
        '</table>',
        '<table class="stacked" role="table">',
        '<thead role="rowgroup">',
        '<tr role="row">',
        '<th role="columnheader">Code</th>',
        '<th role="columnheader">Mutant</th>',
        '</tr>',
        '</thead>',
        '<tbody role="rowgroup">',
        '<tr role="row">',
        '<td role="cell" data-label="Code"><code>a</code></td>',
        '<td role="cell" data-label="Mutant"><code>b</code></td>',
        '</tr>',
        '</tbody>',
        '</table>',
        '<table>',
        '<thead>',
        '<tr>',
        '<th>Name</th>',
        '<th>Value</th>',
        '</tr>',
        '</thead>',
        '<tbody>',
        '<tr>',
        '<td>a</td>',
        '<td>b</td>',
        '</tr>',
        '</tbody>',
        '</table>',
      ].join('\n'),
    )
  })

  it('keeps the alignment of the cells of a stacked table', async () => {
    let { html } = await render(
      '| a | b | c | d |\n| --- | --- | --- | ---: |\n| 1 | 2 | 3 | 4 |',
    )

    expect(html).toContain('<th align="right" role="columnheader">d</th>')
    expect(html).toContain(
      '<td align="right" role="cell" data-label="d">4</td>',
    )
  })

  it('turns a table of skipped changes into changes and reasons', async () => {
    let { html } = await render(
      [
        'Text with a table:',
        '',
        '| Reason | Example | Rule |',
        '| --- | --- | --- |',
        '| Not a promise | `await 1` → `1` | `equivalent`, heuristic |',
        '| Same as a removal by [array-element](https://mootant.org) | `[a]` → `[]` in `f([a])` | `duplicate`, duplicate |',
        '| Same value | `a` → `b` twice | `same`,equivalent |',
      ].join('\n'),
    )

    expect(html).toBe(
      [
        '<p>Text with a table:</p>',
        '<table class="skips stacked" role="table">',
        '<thead role="rowgroup">',
        '<tr role="row"><th role="columnheader">Change</th><th role="columnheader">Reason</th></tr>',
        '</thead>',
        '<tbody role="rowgroup">',
        '<tr role="row"><td role="cell" data-label="Change"><span class="skip-change"><code>await 1</code><span class="skip-arrow">→</span><code>1</code></span></td><td role="cell" data-label="Reason">Not a promise<span class="skip-rule"><span data-category="heuristic" class="category">heuristic</span><code>equivalent</code></span></td></tr>',
        '<tr role="row"><td role="cell" data-label="Change"><span class="skip-change"><code>[a]</code><span class="skip-arrow">→</span><code>[]</code><span class="skip-context"> in <code>f([a])</code></span></span></td><td role="cell" data-label="Reason">Same as a removal by <a href="https://mootant.org">array-element</a><span class="skip-rule"><span data-category="duplicate" class="category">duplicate</span><code>duplicate</code></span></td></tr>',
        '<tr role="row"><td role="cell" data-label="Change"><span class="skip-change"><code>a</code><span class="skip-arrow">→</span><code>b</code><span class="skip-context"> twice</span></span></td><td role="cell" data-label="Reason">Same value<span class="skip-rule"><span data-category="equivalent" class="category">equivalent</span><code>same</code></span></td></tr>',
        '</tbody>',
        '</table>',
      ].join('\n'),
    )
  })

  it.each([
    ['code before the arrow', '*a* → `b`', '`rule`, noise'],
    ['code after the arrow', '`a` → *b*', '`rule`, noise'],
    ['a mutant', '`a` →', '`rule`, noise'],
    ['an arrow', '`a` to `b`', '`rule`, noise'],
    ['text between the codes', '`a`**→**`b`', '`rule`, noise'],
    ['a category', '`a` → `b`', '`rule`'],
    ['a rule in code', '`a` → `b`', '**rule**, noise'],
    ['one category', '`a` → `b`', '`rule`, two words'],
    ['a comma after the rule', '`a` → `b`', '`rule` maybe, noise'],
  ])(
    'keeps the columns of skipped changes when a row lacks %s',
    async (_, example, rule) => {
      let { html } = await render(
        [
          '| Reason | Example | Rule |',
          '| --- | --- | --- |',
          '| First | `x` → `y` | `rule`, noise |',
          `| Second | ${example} | ${rule} |`,
        ].join('\n'),
      )

      expect(html).toContain(
        [
          '<table class="stacked" role="table">',
          '<thead role="rowgroup">',
          '<tr role="row">',
          '<th role="columnheader">Reason</th>',
          '<th role="columnheader">Example</th>',
          '<th role="columnheader">Rule</th>',
        ].join('\n'),
      )
      expect(html).toContain(
        '<td role="cell" data-label="Example"><code>x</code> → <code>y</code></td>',
      )
    },
  )

  it.each([
    ['a link', '[details](https://example.com)', '>details</a>'],
    ['a footnote', '[^1]', '<sup><a href="#user-content-fn-1"'],
    ['raw HTML', '<br>`other`, noise', '<br><code>other</code>, noise</td>'],
  ])(
    'keeps the columns of skipped changes with %s after a category',
    async (_, addition, expected) => {
      let { html } = await render(
        [
          '| Reason | Example | Rule |',
          '| --- | --- | --- |',
          `| Same value | \`a\` → \`b\` | \`rule\`, equivalent${addition} |`,
          '',
          '[^1]: Note.',
        ].join('\n'),
      )

      expect(html).toContain('<table class="stacked" role="table">')
      expect(html).toContain('<code>rule</code>, equivalent<')
      expect(html).toContain(expected)
    },
  )

  it('changes the head of a table of skipped changes without rows', async () => {
    let { html } = await render(
      '| Reason | Example | Rule |\n| --- | --- | --- |',
    )

    expect(html).toBe(
      [
        '<table class="skips stacked" role="table">',
        '<thead role="rowgroup">',
        '<tr role="row"><th role="columnheader">Change</th><th role="columnheader">Reason</th></tr>',
        '</thead>',
        '</table>',
      ].join('\n'),
    )
  })

  it('marks the categories of the table of categories', async () => {
    let { html } = await render(
      [
        '| Category | Meaning |',
        '| --- | --- |',
        '| equivalent | Same behavior |',
        '| **noise** | Not worth a test |',
      ].join('\n'),
    )

    expect(html).toBe(
      [
        '<table>',
        '<thead>',
        '<tr>',
        '<th>Category</th>',
        '<th>Meaning</th>',
        '</tr>',
        '</thead>',
        '<tbody>',
        '<tr>',
        '<td><span data-category="equivalent" class="category">equivalent</span></td>',
        '<td>Same behavior</td>',
        '</tr>',
        '<tr>',
        '<td><span data-category="noise" class="category"><strong>noise</strong></span></td>',
        '<td>Not worth a test</td>',
        '</tr>',
        '</tbody>',
        '</table>',
      ].join('\n'),
    )
  })
})
