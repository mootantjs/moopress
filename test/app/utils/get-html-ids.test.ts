import { fromMarkdown } from 'mdast-util-from-markdown'
import { describe, expect, it } from 'vitest'

import { getHtmlIds } from '../../../app/utils/get-html-ids'

describe('getHtmlIds', () => {
  it('lists the ids of raw HTML in a Markdown tree', () => {
    let tree = fromMarkdown(
      [
        '<a id="usage"></a>',
        "- Text <a name='faq' ID = api> and <b\nid='flags'>flags</b>",
        '<h2 id="options">Options</h2>\n<p id=""></p><p id="last"></p>',
        '`<a id="code">` data-id="text"',
      ].join('\n\n'),
    )

    expect(getHtmlIds(tree)).toStrictEqual([
      'usage',
      'api',
      'flags',
      'options',
      'last',
    ])
  })

  it('lists the ids of raw HTML in an HTML tree', () => {
    expect(
      getHtmlIds({
        children: [
          {
            children: [{ value: '<a id="usage">', type: 'raw' }],
            type: 'root',
          },
          { value: '<a id="text">', type: 'text' },
        ],
        type: 'root',
      }),
    ).toStrictEqual(['usage'])
  })
})
