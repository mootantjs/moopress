import { describe, expect, it } from 'vitest'

import type { NavigationSection } from '../../../app/utils/get-navigation'

import { getAdjacentPages } from '../../../app/utils/get-adjacent-pages'

/**
 * Navigation of a site with the guide, two mutators and both community pages.
 */
const NAVIGATION: NavigationSection[] = [
  {
    links: [{ href: '/guide/getting-started', title: 'Getting started' }],
    href: '/guide/getting-started',
    title: 'Guide',
  },
  {
    links: [
      { href: '/mutators/await-removal', title: 'await-removal' },
      { href: '/mutators/promise-all', title: 'promise-all' },
    ],
    href: '/mutators',
    title: 'Mutators',
  },
  {
    links: [
      { href: '/community/contributing', title: 'Contributing' },
      { href: '/community/changelog', title: 'Changelog' },
    ],
    href: '/community',
    title: 'Community',
  },
]

describe('getAdjacentPages', () => {
  it('does not repeat a group that opens one of its pages', () => {
    expect(
      getAdjacentPages(NAVIGATION, '/guide/getting-started'),
    ).toStrictEqual({
      next: { href: '/mutators', title: 'Mutators' },
      previous: null,
    })
  })

  it('puts the page of a group before its pages', () => {
    expect(getAdjacentPages(NAVIGATION, '/mutators')).toStrictEqual({
      previous: { href: '/guide/getting-started', title: 'Getting started' },
      next: { href: '/mutators/await-removal', title: 'await-removal' },
    })
    expect(getAdjacentPages(NAVIGATION, '/community')).toStrictEqual({
      previous: { href: '/mutators/promise-all', title: 'promise-all' },
      next: { href: '/community/contributing', title: 'Contributing' },
    })
  })

  it('goes from the last mutator to the community pages', () => {
    expect(getAdjacentPages(NAVIGATION, '/mutators/promise-all')).toStrictEqual(
      {
        previous: { href: '/mutators/await-removal', title: 'await-removal' },
        next: { href: '/community', title: 'Community' },
      },
    )
  })

  it('has no next page on the last page', () => {
    expect(getAdjacentPages(NAVIGATION, '/community/changelog')).toStrictEqual({
      previous: { href: '/community/contributing', title: 'Contributing' },
      next: null,
    })
  })

  it('has no neighbors for a page outside the navigation', () => {
    expect(getAdjacentPages(NAVIGATION, '/')).toStrictEqual({
      previous: null,
      next: null,
    })
  })
})
