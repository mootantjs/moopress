import { describe, expect, it } from 'vitest'

import { getFooterSections } from '../../../app/utils/get-footer-sections'

/**
 * Links to the docs of Mootant that open every footer.
 */
const MOOTANT = {
  links: [
    { href: 'https://mootant.org/guide/introduction', title: 'Introduction' },
    { href: 'https://mootant.org/advanced/plugins', title: 'Plugins' },
    { href: 'https://mootant.org/mutators', title: 'Mutators' },
  ],
  title: 'Mootant',
}

describe('getFooterSections', () => {
  it('lists the Mootant, docs, development and community links', () => {
    expect(
      getFooterSections({
        repository: 'https://github.com/mootantjs/plugin-react',
        contributing: true,
        changelog: true,
        mutators: true,
        base: '/',
      }),
    ).toStrictEqual([
      MOOTANT,
      {
        links: [
          { href: '/guide/getting-started', title: 'Guide' },
          { href: '/mutators', title: 'Mutators' },
        ],
        title: 'Docs',
      },
      {
        links: [
          { href: '/community/contributing', title: 'Contributing' },
          { href: '/community/changelog', title: 'Changelog' },
        ],
        title: 'Development',
      },
      {
        links: [
          {
            href: 'https://github.com/mootantjs/plugin-react',
            title: 'GitHub',
          },
        ],
        title: 'Community',
      },
    ])
  })

  it('leaves out the groups without links and keeps the base', () => {
    expect(
      getFooterSections({
        contributing: false,
        repository: null,
        changelog: false,
        mutators: true,
        base: '/docs/',
      }),
    ).toStrictEqual([
      MOOTANT,
      {
        links: [
          { href: '/docs/guide/getting-started', title: 'Guide' },
          { href: '/docs/mutators', title: 'Mutators' },
        ],
        title: 'Docs',
      },
    ])
  })

  it('lists only the pages the plugin has', () => {
    let sections = getFooterSections({
      contributing: false,
      repository: null,
      changelog: true,
      mutators: false,
      base: '/',
    })

    expect(sections.map(section => section.title)).toStrictEqual([
      'Mootant',
      'Docs',
      'Development',
    ])
    expect(sections[1]!.links).toStrictEqual([
      { href: '/guide/getting-started', title: 'Guide' },
    ])
    expect(sections[2]!.links).toStrictEqual([
      { href: '/community/changelog', title: 'Changelog' },
    ])
  })
})
