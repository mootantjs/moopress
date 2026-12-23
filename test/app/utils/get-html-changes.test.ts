import { describe, expect, it } from 'vitest'

import type { AddressResolver } from '../../../app/utils/get-html-changes'

import { getHtmlChanges } from '../../../app/utils/get-html-changes'
import { applyChanges } from '../../../app/utils/apply-changes'

/**
 * Resolver that puts relative images under `/raw/` and relative links under
 * `/site/`, except that links to TypeScript have no address.
 */
const RESOLVER: AddressResolver = {
  resolveLink: href => {
    if (href.endsWith('.ts')) {
      return null
    }
    return href.startsWith('./') ? href.replace('./', '/site/') : href
  },
  resolveImage: source =>
    source.startsWith('./') ? source.replace('./', '/raw/') : source,
}

/**
 * Applies the changes that `getHtmlChanges` finds.
 *
 * @param html - Raw HTML.
 * @param resolver - Fields of the resolver that differ.
 * @returns HTML with the new addresses.
 */
function changeHtml(
  html: string,
  resolver: Partial<AddressResolver> = {},
): string {
  return applyChanges(html, getHtmlChanges(html, { ...RESOLVER, ...resolver }))
}

describe('getHtmlChanges', () => {
  it('changes the addresses of links, images and videos', () => {
    expect(
      changeHtml(
        `<a class="x" href='./a.md'><img src=./b.png width="300"></a><video poster="./c.png" src=" ./d.mp4 ">`,
      ),
    ).toBe(
      `<a class="x" href="/site/a.md"><img src="/raw/b.png" width="300"></a><video poster="/raw/c.png" src="/raw/d.mp4">`,
    )
  })

  it('changes each image of srcset and writes them on one line', () => {
    expect(
      changeHtml(
        '<source srcset="./a.png, ./b,c.png 2x,\n  https://example.com/d.png 3x">',
      ),
    ).toBe(
      '<source srcset="/raw/a.png, /raw/b,c.png 2x, https://example.com/d.png 3x">',
    )
  })

  it('escapes new addresses and keeps the rest of the HTML', () => {
    expect(
      changeHtml(
        '<a href="./a.md?b=1&amp;c=%22" title="&quot;"> <b data-src="./a">',
      ),
    ).toBe(
      '<a href="/site/a.md?b=1&amp;c=%22" title="&quot;"> <b data-src="./a">',
    )
    expect(changeHtml(`<a href='./"a".md'>`)).toBe(
      '<a href="/site/&quot;a&quot;.md">',
    )
  })

  it('removes href of a link without an address', () => {
    expect(
      changeHtml(
        '<a href="./a.ts">A</a> <a id="b"\n  href="./b.ts" title="B">',
      ),
    ).toBe('<a>A</a> <a id="b" title="B">')
  })

  it('keeps images without an address', () => {
    let html = '<img src="./a.png" srcset="./b.png 2x, ./c.png 3x">'

    expect(changeHtml(html, { resolveImage: () => null })).toBe(html)
  })

  it('keeps the spelling of addresses that do not change', () => {
    let html = `<a HREF = https://example.com/?a&amp;b><source srcset='/a.png 1x,\n/b.png 2x'><img src=" /a.png ">`

    expect(getHtmlChanges(html, RESOLVER)).toStrictEqual([])
  })
})
