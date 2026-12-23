import { describe, expect, it } from 'vitest'

import { getPageUrls } from '../../../app/utils/get-page-urls'

describe('getPageUrls', () => {
  it.each(['/', '/react/'])(
    'builds the addresses of the home page at %s',
    base => {
      expect(getPageUrls(base, '')).toStrictEqual({
        image: `${base}open-graph.png`,
        markdown: `${base}index.md`,
        page: base,
      })
    },
  )

  it.each([
    [
      '/',
      'mutators/await-removal',
      {
        image: '/mutators/await-removal/open-graph.png',
        markdown: '/mutators/await-removal.md',
        page: '/mutators/await-removal',
      },
    ],
    [
      '/react/',
      'getting-started',
      {
        image: '/react/getting-started/open-graph.png',
        markdown: '/react/getting-started.md',
        page: '/react/getting-started',
      },
    ],
  ])('builds the addresses at %s of %s', (base, page, urls) => {
    expect(getPageUrls(base, page)).toStrictEqual(urls)
  })
})
