import { describe, expect, it } from 'vitest'

import { getNavigation } from '../../../app/utils/get-navigation'

describe('getNavigation', () => {
  it('lists the guide, the mutators by name and the community pages', () => {
    expect(
      getNavigation({
        mutators: [
          { title: 'promise-all', name: 'promise-all' },
          { title: 'await-removal', name: 'await-removal' },
        ],
        contributing: true,
        changelog: true,
        base: '/',
      }),
    ).toStrictEqual([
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
    ])
  })

  it('leaves out the community without its pages and keeps the base', () => {
    expect(
      getNavigation({
        mutators: [{ title: 'Timer delay', name: 'timer-delay' }],
        contributing: false,
        changelog: false,
        base: '/docs/',
      }),
    ).toStrictEqual([
      {
        links: [
          { href: '/docs/guide/getting-started', title: 'Getting started' },
        ],
        href: '/docs/guide/getting-started',
        title: 'Guide',
      },
      {
        links: [{ href: '/docs/mutators/timer-delay', title: 'Timer delay' }],
        href: '/docs/mutators',
        title: 'Mutators',
      },
    ])
  })

  it('leaves out the mutators of a plugin with presets alone', () => {
    let navigation = getNavigation({
      contributing: false,
      changelog: true,
      mutators: [],
      base: '/',
    })

    expect(navigation.map(section => section.title)).toStrictEqual([
      'Guide',
      'Community',
    ])
  })

  it('lists only the community pages the project has', () => {
    let withChangelog = getNavigation({
      contributing: false,
      changelog: true,
      mutators: [],
      base: '/',
    })
    let withContributing = getNavigation({
      contributing: true,
      changelog: false,
      mutators: [],
      base: '/',
    })

    expect(withChangelog.at(-1)).toStrictEqual({
      links: [{ href: '/community/changelog', title: 'Changelog' }],
      href: '/community',
      title: 'Community',
    })
    expect(withContributing.at(-1)).toStrictEqual({
      links: [{ href: '/community/contributing', title: 'Contributing' }],
      href: '/community',
      title: 'Community',
    })
  })
})
