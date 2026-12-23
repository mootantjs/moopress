import { describe, expect, it } from 'vitest'

import { escapeHtml } from '../../../app/utils/escape-html'

describe('escapeHtml', () => {
  it('escapes the characters that end text or an attribute value', () => {
    expect(escapeHtml('<a href="x">Tom & "Jerry"</a>')).toBe(
      '&lt;a href=&quot;x&quot;&gt;Tom &amp; &quot;Jerry&quot;&lt;/a&gt;',
    )
  })

  it('escapes the ampersand of every entity once', () => {
    expect(escapeHtml('&lt; & &gt;')).toBe('&amp;lt; &amp; &amp;gt;')
  })

  it('keeps other text', () => {
    expect(escapeHtml("Removes await before a call's result")).toBe(
      "Removes await before a call's result",
    )
  })
})
