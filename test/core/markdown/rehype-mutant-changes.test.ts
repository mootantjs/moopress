import type { RehypePlugin } from '@astrojs/markdown-remark'

import { describe, expect, it } from 'vitest'

import { rehypeMutantChanges } from '../../../core/markdown/rehype-mutant-changes'
import { createRenderer } from '../../helpers/create-renderer'

/**
 * Takes the children of the first inline code of a page away, as no parser
 * does, so a test can check that the marks do without them.
 *
 * @returns Transformer of the HTML tree.
 */
let rehypeEmptyCode: RehypePlugin = () => tree => {
  let [paragraph] = tree.children
  if (paragraph?.type === 'element') {
    Reflect.deleteProperty(paragraph.children[0]!, 'children')
  }
}

/**
 * Gives the first element of a page an ID, as another plugin may do.
 *
 * @returns Transformer of the HTML tree.
 */
let rehypeAddId: RehypePlugin = () => tree => {
  let [element] = tree.children
  if (element?.type === 'element') {
    element.properties.id = 'first'
  }
}

let render = await createRenderer({ rehypePlugins: [rehypeMutantChanges] })

describe('rehypeMutantChanges', () => {
  it('marks pairs of inline code joined by an arrow', async () => {
    let { html } = await render(
      [
        '`depth > 0` → `depth >= 0`, `await save()` → `save()` and',
        '`/ab+c/u` → `/abc/u`.',
      ].join('\n'),
    )

    expect(html).toBe(
      [
        '<p><code>depth <del>></del> 0</code> → <code>depth <ins>>=</ins> 0</code>, <code><del>await </del>save()</code> → <code>save()</code> and',
        '<code>/ab<del>+</del>c/u</code> → <code>/abc/u</code>.</p>',
      ].join('\n'),
    )
  })

  it('marks a pair joined by an arrow in ASCII', async () => {
    await expect(render('`a + b` -> `a - b`')).resolves.toMatchObject({
      html: '<p><code>a <del>+</del> b</code> -> <code>a <ins>-</ins> b</code></p>',
    })
  })

  it('leaves code without a pair as it is', async () => {
    let markdown = [
      '`a` and `b`, `a` →, `a` → b, [`a`](https://mootant.org) → `b`,',
      '`a` → [`b`](https://mootant.org), *a* → *b* and `a`',
      '',
      '`a` →',
    ].join('\n')

    await expect(render(markdown)).resolves.toStrictEqual(
      await (
        await createRenderer()
      )(markdown),
    )
  })

  it('marks only the first pair of a chain', async () => {
    await expect(render('`a + b` → `a - b` → `a * b`')).resolves.toMatchObject({
      html: '<p><code>a <del>+</del> b</code> → <code>a <ins>-</ins> b</code> → <code>a * b</code></p>',
    })
  })

  it('leaves raw HTML and comments next to an arrow as they are', async () => {
    let markdown = [
      '`a` → <em>b</em>, a<br>→<br>b, `a`<!-- c --> → `b` and <code>a</code> → `b`',
      '',
      '| Code | Note |',
      '| --- | --- |',
      '| <code>a &#124;&#124; b</code> → <code>a</code> | `x` |',
    ].join('\n')

    let { html } = await render(markdown)

    expect(html).toBe(
      [
        '<p><code>a</code> → <em>b</em>, a<br>→<br>b, <code>a</code><!-- c --> → <code>b</code> and <code>a</code> → <code>b</code></p>',
        '<table>',
        '<thead>',
        '<tr>',
        '<th>Code</th>',
        '<th>Note</th>',
        '</tr>',
        '</thead>',
        '<tbody>',
        '<tr>',
        '<td><code>a || b</code> → <code>a</code></td>',
        '<td><code>x</code></td>',
        '</tr>',
        '</tbody>',
        '</table>',
      ].join('\n'),
    )
  })

  it('skips code elements without children', async () => {
    let renderEmpty = await createRenderer({
      rehypePlugins: [rehypeEmptyCode, rehypeMutantChanges],
    })

    await expect(renderEmpty('`a` → `b`')).resolves.toMatchObject({
      html: '<p><code></code> → <code>b</code></p>',
    })
  })

  it('marks the rows of a table with Code and Mutant columns', async () => {
    let { html } = await render(
      [
        '| Code | Mutants | Note |',
        '| --- | --- | --- |',
        '| `a + b` | `a - b`, `a` | `x` → `y` |',
        '| none | `a` | |',
      ].join('\n'),
    )

    expect(html).toBe(
      [
        '<table class="changes">',
        '<thead>',
        '<tr>',
        '<th>Code</th>',
        '<th>Mutants</th>',
        '<th>Note</th>',
        '</tr>',
        '</thead>',
        '<tbody>',
        '<tr>',
        '<td><code>a <del>+</del> b</code></td>',
        '<td><code>a <ins>-</ins> b</code>, <code>a</code></td>',
        '<td><code><del>x</del></code> → <code><ins>y</ins></code></td>',
        '</tr>',
        '<tr>',
        '<td>none</td>',
        '<td><code>a</code></td>',
        '<td></td>',
        '</tr>',
        '</tbody>',
        '</table>',
      ].join('\n'),
    )
  })

  it('compares a pair in the Mutant column with itself, not with the code', async () => {
    let { html } = await render(
      [
        '| Code | Mutant |',
        '| --- | --- |',
        '| `inside(d, a)` | `a` → `d ? NaN : a` |',
        "| `between(a, '[]')` | `'[]'` -> `'(]'` and `'[]'` → `'[)'` |",
        '| `a + b` | `a` → `b`, `a - b` |',
      ].join('\n'),
    )

    expect(html.match(/<td>.*<\/td>/gu)).toStrictEqual([
      '<td><code>inside(d, a)</code></td>',
      '<td><code>a</code> → <code><ins>d ? NaN : </ins>a</code></td>',
      "<td><code>between(a, '[]')</code></td>",
      "<td><code>'<del>[</del>]'</code> -> <code>'<ins>(</ins>]'</code> and <code>'[<del>]</del>'</code> → <code>'[<ins>)</ins>'</code></td>",
      '<td><code>a <del>+</del> b</code></td>',
      '<td><code><del>a</del></code> → <code><ins>b</ins></code>, <code>a <ins>-</ins> b</code></td>',
    ])
  })

  it('marks only the code in the cells of a table', async () => {
    let renderWithId = await createRenderer({
      rehypePlugins: [rehypeAddId, rehypeMutantChanges],
    })

    let { html } = await renderWithId(
      [
        '| Code | Mutant |',
        '| --- | --- |',
        '| *any* `a + b` | [first](https://mootant.org) `a - b` |',
      ].join('\n'),
    )

    expect(html).toContain('<table id="first" class="changes">')
    expect(html).toContain(
      '<td><em>any</em> <code>a <del>+</del> b</code></td>',
    )
    expect(html).toContain(
      '<td><a href="https://mootant.org">first</a> <code>a <ins>-</ins> b</code></td>',
    )
  })

  it('leaves other tables unmarked and skipped changes untouched', async () => {
    let markdown = [
      '| Code | Result |',
      '| --- | --- |',
      '| `a + b` | `a - b` → `a` |',
      '',
      '| Mutant | Code |',
      '| --- | --- |',
      '',
      '| Mutant | Note |',
      '| --- | --- |',
      '',
      '| Reason | Example | Rule |',
      '| --- | --- | --- |',
      '| Not a promise | `await 1` → `1` | `equivalent`, heuristic |',
    ].join('\n')

    let { html } = await render(markdown)

    expect(html).toBe(
      [
        '<table>',
        '<thead>',
        '<tr>',
        '<th>Code</th>',
        '<th>Result</th>',
        '</tr>',
        '</thead>',
        '<tbody>',
        '<tr>',
        '<td><code>a + b</code></td>',
        '<td><code>a<del> - b</del></code> → <code>a</code></td>',
        '</tr>',
        '</tbody>',
        '</table>',
        '<table class="changes">',
        '<thead>',
        '<tr>',
        '<th>Mutant</th>',
        '<th>Code</th>',
        '</tr>',
        '</thead>',
        '</table>',
        '<table>',
        '<thead>',
        '<tr>',
        '<th>Mutant</th>',
        '<th>Note</th>',
        '</tr>',
        '</thead>',
        '</table>',
        '<table>',
        '<thead>',
        '<tr>',
        '<th>Reason</th>',
        '<th>Example</th>',
        '<th>Rule</th>',
        '</tr>',
        '</thead>',
        '<tbody>',
        '<tr>',
        '<td>Not a promise</td>',
        '<td><code>await 1</code> → <code>1</code></td>',
        '<td><code>equivalent</code>, heuristic</td>',
        '</tr>',
        '</tbody>',
        '</table>',
      ].join('\n'),
    )
  })

  it('compares no line of a mutant that replaces several lines', async () => {
    let renderCode = await createRenderer({
      rehypePlugins: [rehypeMutantChanges],
      highlight: true,
    })

    let { html } = await renderCode(
      [
        '```ts',
        'save( // [!code --]',
        '  draft, // [!code --]',
        ') // [!code --]',
        'save() // [!code ++]',
        'let a = 1 // [!code --]',
        'let a = 2 // [!code ++]',
        '```',
      ].join('\n'),
    )

    expect(html.match(/<(?<tag>del|ins)>.*?<\/\k<tag>>/gu)).toStrictEqual([
      '<del><span>1</span></del>',
      '<ins><span>2</span></ins>',
    ])
  })

  it('marks the - and + lines of a code block', async () => {
    let renderCode = await createRenderer({
      rehypePlugins: [rehypeMutantChanges],
      highlight: true,
    })

    let { html } = await renderCode(
      [
        '```ts',
        'let total = price * quantity // [!code --]',
        'let total = price / quantity // [!code ++]',
        'if (depth > 0) return // [!code --]',
        'let a = 1',
        'return items.filter(Boolean) // [!code --]',
        'return items // [!code ++]',
        'let a = 1 // [!code --]',
        'const a = 1 // [!code ++]',
        "log('ok') // [!code --]",
        "log('') // [!code ++]",
        'let b = 2',
        'let b = 3 // [!code ++]',
        'return // [!code --]',
        '```',
      ].join('\n'),
    )

    expect(html).toBe(
      [
        '<pre class="astro-code css-variables has-diff" tabindex="0" data-language="ts"><code><span class="line diff remove"><span>let</span><span> total = price </span><del><span>*</span></del><span> quantity </span></span>',
        '<span class="line diff add"><span>let</span><span> total = price </span><ins><span>/</span></ins><span> quantity </span></span>',
        '<span class="line diff remove"><span>if</span><span> (depth > 0) </span><span>return</span></span>',
        '<span class="line"><span>let</span><span> a = 1</span></span>',
        '<span class="line diff remove"><span>return</span><span> items</span><del><span>.filter(Boolean)</span></del><span> </span></span>',
        '<span class="line diff add"><span>return</span><span> items </span></span>',
        '<span class="line diff remove"><del><span>let</span></del><span> a = 1 </span></span>',
        '<span class="line diff add"><ins><span>const</span></ins><span> a = 1 </span></span>',
        '<span class="line diff remove"><span>log(</span><span>\'</span><del><span>ok</span></del><span>\'</span><span>) </span></span>',
        '<span class="line diff add"><span>log(</span><span>\'\'</span><span>) </span></span>',
        '<span class="line"><span>let</span><span> b = 2</span></span>',
        '<span class="line diff add"><span>let</span><span> b = 3 </span></span>',
        '<span class="line diff remove"><span>return</span></span></code></pre>',
      ].join('\n'),
    )
  })
})
