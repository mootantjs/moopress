import type { SearchSection } from '@mootant/design'

import { describe, expect, it } from 'vitest'

import type { MutatorEntry } from '../../../app/utils/get-site-pages'

import { getSearchIndex } from '../../../app/utils/get-search-index'
import { getSitePages } from '../../../app/utils/get-site-pages'

/**
 * Mutator `await-removal` with the entry of its page.
 */
const MUTATOR: MutatorEntry = {
  entry: {
    data: {
      example: { before: 'await save()', after: 'save()' },
      description: 'Removes await. Tests catch it.',
      shortDescription: 'Removes await.',
      title: 'await-removal',
    },
  },
  mutator: { id: 'example/await-removal', name: 'await-removal', presets: [] },
}

/**
 * Builds the sections of a page: the text before the first heading and one
 * section under a heading.
 *
 * @param lead - Text before the first heading.
 * @param heading - The heading of the section.
 * @returns Sections of the page.
 */
function createSections(lead: string, heading: string): SearchSection[] {
  return [
    { headings: [], text: lead, id: '' },
    {
      id: heading.toLowerCase().replaceAll(' ', '-'),
      text: `Text under ${heading}.`,
      headings: [heading],
    },
  ]
}

describe('getSearchIndex', () => {
  it('finds every section of a page under its section and title', () => {
    let pages = getSitePages({
      description: 'Async mutators for Mootant',
      title: 'Example Plugin',
      mutators: [MUTATOR],
      contributing: true,
      changelog: true,
    })

    expect(
      getSearchIndex({
        sections: new Map([
          [
            'community/changelog',
            createSections('What’s new in Mootant Example Plugin.', 'v1.0.0'),
          ],
          [
            'guide/getting-started',
            createSections('Example Plugin adds 1 mutator.', 'Install'),
          ],
          [
            'mutators/await-removal',
            createSections('This mutator removes await.', 'Changes'),
          ],
          [
            'community/contributing',
            createSections('Report bugs.', 'Development'),
          ],
        ]),
        base: '/react/',
        pages,
      }),
    ).toStrictEqual([
      {
        text: 'Example Plugin adds 1 mutator.',
        url: '/react/guide/getting-started',
        title: 'Getting started',
        titles: ['Guide'],
      },
      {
        url: '/react/guide/getting-started#install',
        titles: ['Guide', 'Getting started'],
        text: 'Text under Install.',
        title: 'Install',
      },
      {
        text: 'Each mutator makes one kind of change to your code. Its page shows the changes and a test that catches them.',
        url: '/react/mutators',
        title: 'Mutators',
        titles: [],
      },
      {
        url: '/react/mutators/await-removal',
        text: 'This mutator removes await.',
        title: 'await-removal',
        titles: ['Mutators'],
      },
      {
        url: '/react/mutators/await-removal#changes',
        titles: ['Mutators', 'await-removal'],
        text: 'Text under Changes.',
        title: 'Changes',
      },
      {
        text: 'Contribute to the plugin and follow its releases. Contributing Help improve the plugin: report issues, suggest mutators and contribute code. Changelog Follow the releases of the plugin: new mutators, bug fixes and breaking changes.',
        url: '/react/community',
        title: 'Community',
        titles: [],
      },
      {
        url: '/react/community/contributing',
        titles: ['Community'],
        title: 'Contributing',
        text: 'Report bugs.',
      },
      {
        url: '/react/community/contributing#development',
        titles: ['Community', 'Contributing'],
        text: 'Text under Development.',
        title: 'Development',
      },
      {
        text: 'What’s new in Mootant Example Plugin.',
        url: '/react/community/changelog',
        titles: ['Community'],
        title: 'Changelog',
      },
      {
        url: '/react/community/changelog#v1.0.0',
        titles: ['Community', 'Changelog'],
        text: 'Text under v1.0.0.',
        title: 'v1.0.0',
      },
    ])
  })

  it('finds the page of a mutator named index next to the list', () => {
    let pages = getSitePages({
      mutators: [
        {
          mutator: { id: 'example/index', name: 'index', presets: [] },
          entry: { data: { ...MUTATOR.entry.data, title: 'index' } },
        },
      ],
      description: 'Array mutators for Mootant',
      title: 'Array Plugin',
      contributing: false,
      changelog: false,
    })

    expect(
      getSearchIndex({
        sections: new Map([
          ['mutators/index', createSections('This mutator shifts.', 'Changes')],
        ]),
        base: '/',
        pages,
      }).map(({ title, url }) => ({ title, url })),
    ).toStrictEqual([
      { title: 'Mutators', url: '/mutators' },
      { url: '/mutators/index', title: 'index' },
      { url: '/mutators/index#changes', title: 'Changes' },
    ])
  })

  it('lists the community index alone for a plugin with presets and a changelog', () => {
    let pages = getSitePages({
      description: 'Timer presets for Mootant',
      title: 'Timers Plugin',
      contributing: false,
      changelog: true,
      mutators: [],
    })

    expect(
      getSearchIndex({ sections: new Map(), base: '/', pages }),
    ).toStrictEqual([
      {
        text: 'Follow the releases of the plugin. Changelog Follow the releases of the plugin: new mutators, bug fixes and breaking changes.',
        title: 'Community',
        url: '/community',
        titles: [],
      },
    ])
  })

  it('has nothing of the pages without sections but the Mutators page', () => {
    let pages = getSitePages({
      description: 'Timer mutators for Mootant',
      title: 'Timers Plugin',
      contributing: false,
      mutators: [MUTATOR],
      changelog: false,
    })

    expect(
      getSearchIndex({ sections: new Map(), base: '/', pages }),
    ).toStrictEqual([
      {
        text: 'Each mutator makes one kind of change to your code. Its page shows the changes and a test that catches them.',
        title: 'Mutators',
        url: '/mutators',
        titles: [],
      },
    ])
  })
})
