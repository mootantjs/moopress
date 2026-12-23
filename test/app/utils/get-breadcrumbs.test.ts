import { describe, expect, it } from 'vitest'

import type { NavigationSection } from '../../../app/utils/get-navigation'

import { getBreadcrumbs } from '../../../app/utils/get-breadcrumbs'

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

describe('getBreadcrumbs', () => {
  it('links a page to the page of its group', () => {
    expect(getBreadcrumbs(NAVIGATION, '/mutators/promise-all')).toStrictEqual([
      { href: '/mutators', title: 'Mutators' },
      { title: 'promise-all' },
    ])
    expect(getBreadcrumbs(NAVIGATION, '/community/changelog')).toStrictEqual([
      { href: '/community', title: 'Community' },
      { title: 'Changelog' },
    ])
  })

  it('links a group that opens one of its pages to that page', () => {
    expect(getBreadcrumbs(NAVIGATION, '/guide/getting-started')).toStrictEqual([
      { href: '/guide/getting-started', title: 'Guide' },
      { title: 'Getting started' },
    ])
  })

  it('shows only the group on the page of the group', () => {
    expect(getBreadcrumbs(NAVIGATION, '/mutators')).toStrictEqual([
      { title: 'Mutators' },
    ])
    expect(getBreadcrumbs(NAVIGATION, '/community')).toStrictEqual([
      { title: 'Community' },
    ])
  })

  it('leaves out pages outside the navigation', () => {
    expect(getBreadcrumbs(NAVIGATION, '/')).toStrictEqual([])
  })
})
