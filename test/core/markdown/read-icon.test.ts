import { describe, expect, it } from 'vitest'

import { readIcon } from '../../../core/markdown/read-icon'

describe('readIcon', () => {
  it('reads an icon of the design as an element of the HTML tree', () => {
    let icon = readIcon('hash')

    expect(icon).toMatchObject({
      properties: {
        xmlns: 'http://www.w3.org/2000/svg',
        strokeLineJoin: 'round',
        stroke: 'currentColor',
        strokeLineCap: 'round',
        viewBox: '0 0 256 256',
        strokeWidth: '16',
        fill: 'none',
      },
      type: 'element',
      tagName: 'svg',
    })
    expect(
      icon.children
        ?.filter(child => child.type === 'element')
        .map(child => child.properties?.['d']),
    ).toStrictEqual([
      'M48,96H224',
      'M176,40L144,216',
      'M112,40L80,216',
      'M32,160H208',
    ])
  })
})
