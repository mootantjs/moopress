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
        viewBox: '0 0 24 24',
        strokeWidth: '1.25',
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
      'M0 0h24v24H0z',
      'M5 9l14 0',
      'M5 15l14 0',
      'M11 4l-4 16',
      'M17 4l-4 16',
    ])
  })
})
