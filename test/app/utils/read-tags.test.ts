import { describe, expect, it } from 'vitest'

import { readTags } from '../../../app/utils/read-tags'

/**
 * Lists the tags of raw HTML as `readTags` reads them, with the source of each
 * attribute.
 *
 * @param html - Raw HTML.
 * @returns Source of each tag and the name, value and source of its attributes.
 */
function describeTags(html: string): unknown[] {
  return readTags(html).map(({ attributes, start, name, end }) => ({
    attributes: attributes.map(attribute => [
      attribute.name,
      attribute.value,
      html.slice(attribute.start, attribute.end),
    ]),
    source: html.slice(start, end),
    name,
  }))
}

describe('readTags', () => {
  it('reads attributes with quotes of both kinds and without quotes', () => {
    expect(
      describeTags(
        `<A HREF='./a.md' Class="one two">A</A> <img src = ./b.png width=300 alt="">`,
      ),
    ).toStrictEqual([
      {
        attributes: [
          ['href', './a.md', `HREF='./a.md'`],
          ['class', 'one two', 'Class="one two"'],
        ],
        source: `<A HREF='./a.md' Class="one two">`,
        name: 'a',
      },
      {
        attributes: [
          ['src', './b.png', 'src = ./b.png'],
          ['width', '300', 'width=300'],
          ['alt', '', 'alt=""'],
        ],
        source: '<img src = ./b.png width=300 alt="">',
        name: 'img',
      },
    ])
  })

  it('reads an attribute that starts with an equals sign', () => {
    expect(describeTags('<p => <p =a=b>')).toStrictEqual([
      { attributes: [['=', '', '=']], source: '<p =>', name: 'p' },
      { attributes: [['=a', 'b', '=a=b']], source: '<p =a=b>', name: 'p' },
    ])
  })

  it('decodes character references', () => {
    expect(readTags('<a href="./a&#46;md?b=1&amp;c=2&d">')).toStrictEqual([
      {
        attributes: [
          { value: './a.md?b=1&c=2&d', name: 'href', start: 3, end: 34 },
        ],
        name: 'a',
        start: 0,
        end: 35,
      },
    ])
  })

  it('skips comments, the text of scripts and unfinished tags', () => {
    let names = readTags(
      `<!-- <a href="a"> --><script>'<b>'</script><i title="<u>"></i><p id="`,
    ).map(tag => tag.name)

    expect(names).toStrictEqual(['script', 'i'])
  })

  it('reads parts of elements and templates', () => {
    let names = readTags(
      '</td><td><img></td></tr></table><template><video></video></template>',
    ).map(tag => tag.name)

    expect(names).toStrictEqual(['td', 'img', 'template', 'video'])
    expect(readTags('</p>')).toStrictEqual([])
  })

  it('reads a tag once when another element closes its element early', () => {
    let tags = describeTags('<a href="a"><div></a>text</div><p>more')

    expect(tags).toHaveLength(3)
    expect(tags).toContainEqual({
      attributes: [['href', 'a', 'href="a"']],
      source: '<a href="a">',
      name: 'a',
    })
  })
})
