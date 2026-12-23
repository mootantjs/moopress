import { rehypeShiki } from '@astrojs/markdown-remark'
import { describe, expect, it } from 'vitest'
import { shikiTheme } from '@mootant/design'

import { transformerMetaNotation } from '../../../core/markdown/transformer-meta-notation'
import { createRenderer } from '../../helpers/create-renderer'

let render = await createRenderer({
  rehypePlugins: [
    [
      rehypeShiki,
      { transformers: [transformerMetaNotation()], theme: shikiTheme },
    ],
  ],
})

describe('transformerMetaNotation', () => {
  it('marks removed and added lines inside JSX children', async () => {
    let markdown = [
      '```tsx remove=2 add=3',
      '<p>',
      "  {count > 0 && 'Items'}",
      "  {count >= 0 && 'Items'}",
      '</p>',
      '```',
    ].join('\n')

    let { html } = await render(markdown)

    expect(html).toBe(
      [
        '<pre class="astro-code css-variables has-diff" tabindex="0" data-language="tsx"><code><span class="line"><span>&#x3C;p></span></span>',
        '<span class="line diff remove"><span>  {count > 0 &#x26;&#x26; </span><span>\'Items\'</span><span>}</span></span>',
        '<span class="line diff add"><span>  {count >= 0 &#x26;&#x26; </span><span>\'Items\'</span><span>}</span></span>',
        '<span class="line"><span>&#x3C;/p></span></span></code></pre>',
      ].join('\n'),
    )
  })

  it('highlights lines of a template of Vue', async () => {
    let markdown = [
      '```vue highlight=1,3',
      '<template>',
      '  <p v-if="count > 0">Items</p>',
      '</template>',
      '```',
    ].join('\n')

    let { html } = await render(markdown)

    expect(html).toMatch(
      /^<pre class="astro-code css-variables has-highlighted"/u,
    )
    expect(html.match(/class="line[^"]*"/gu)).toStrictEqual([
      'class="line highlighted"',
      'class="line"',
      'class="line highlighted"',
    ])
  })

  it('joins the lines that the meta names more than once', async () => {
    let { html } = await render(
      '```ts highlight=1 remove=2 highlight=3\na()\nb()\nc()\n```',
    )

    expect(html).toMatch(
      /^<pre class="astro-code css-variables has-highlighted has-diff"/u,
    )
    expect(html.match(/class="line[^"]*"/gu)).toStrictEqual([
      'class="line highlighted"',
      'class="line diff remove"',
      'class="line highlighted"',
    ])
  })

  it('ignores other meta and code blocks without meta', async () => {
    let markdown = [
      '```ts title="remove=1" remove=x add=1x title=add=1 highlight=',
      'a()',
      '```',
      '',
      '```ts',
      'b()',
      '```',
      '',
      '```',
      'c()',
      '```',
    ].join('\n')

    let { html } = await render(markdown)

    expect(html).not.toMatch(/diff|has-|highlighted/u)
    expect(html.match(/class="line"/gu)).toHaveLength(3)
  })
})
