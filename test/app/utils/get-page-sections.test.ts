import { describe, expect, it } from 'vitest'

import type { SitePage } from '../../../app/utils/get-site-pages'

import { getPageSections } from '../../../app/utils/get-page-sections'

/**
 * Home page, a guide and two mutator pages, in the order of the navigation.
 */
let pages: SitePage[] = [
  { description: 'Async mutators.', title: 'Home', section: null, path: '' },
  {
    description: 'Install the plugin.',
    path: 'guide/getting-started',
    title: 'Getting started',
    section: 'Guide',
  },
  {
    description: 'Every mutator.',
    section: 'Mutators',
    title: 'Mutators',
    path: 'mutators',
  },
  {
    path: 'mutators/await-removal',
    description: 'Removes await.',
    title: 'await-removal',
    section: 'Mutators',
  },
]

describe('getPageSections', () => {
  it('lists the Markdown of each page by section, without the home page', () => {
    expect(
      getPageSections(pages, {
        site: 'https://example.mootant.org/',
        base: '/',
      }),
    ).toStrictEqual([
      {
        list: '- [Getting started](https://example.mootant.org/guide/getting-started.md): Install the plugin.',
        title: 'Guide',
      },
      {
        list: [
          '- [Mutators](https://example.mootant.org/mutators.md): Every mutator.',
          '- [await-removal](https://example.mootant.org/mutators/await-removal.md): Removes await.',
        ].join('\n'),
        title: 'Mutators',
      },
    ])
  })

  it('keeps the title and the description of a page in its item', () => {
    let [section] = getPageSections(
      [
        {
          description: 'Removes [x] from\n\n- a list.',
          path: 'mutators/index',
          section: 'Mutators',
          title: 'Remove ]',
        },
      ],
      { site: null, base: '/' },
    )

    expect(section!.list).toBe(
      '- [Remove \\]](/mutators/index.md): Removes \\[x\\] from - a list.',
    )
  })

  it('links the paths under the base without an address of the site', () => {
    expect(
      getPageSections(pages.slice(0, 2), { base: '/docs/', site: null }),
    ).toStrictEqual([
      {
        list: '- [Getting started](/docs/guide/getting-started.md): Install the plugin.',
        title: 'Guide',
      },
    ])
  })
})
