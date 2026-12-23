import { describe, expect, it } from 'vitest'

import type { MutatorEntry } from '../../../app/utils/get-site-pages'

import {
  getSitePages,
  getPageLabel,
  PAGES,
} from '../../../app/utils/get-site-pages'

/**
 * Pairs a mutator with the entry of its page.
 *
 * @param name - Name of the mutator inside the plugin.
 * @param shortDescription - Sentence for lists of mutators.
 * @returns Mutator with its page.
 */
function createEntry(name: string, shortDescription: string): MutatorEntry {
  return {
    entry: {
      data: {
        example: { before: 'await save()', after: 'save()' },
        description: `${shortDescription} Tests catch it.`,
        shortDescription,
        title: name,
      },
    },
    mutator: { id: `example/${name}`, presets: [], name },
  }
}

/**
 * Lists the paths of the pages of a site with two mutators.
 *
 * @param files - Whether the project has a contributing guide and a changelog.
 * @param files.contributing - Whether it has a contributing guide.
 * @param files.changelog - Whether it has a changelog.
 * @returns Paths of the pages in their order.
 */
function getPaths(files: {
  contributing: boolean
  changelog: boolean
}): string[] {
  return getSitePages({
    mutators: [createEntry('timer-delay', 'Changes the delay of a timer.')],
    description: 'Timer mutators for Mootant',
    title: 'Timers Plugin',
    ...files,
  }).map(page => page.path)
}

describe('getSitePages', () => {
  it('lists the pages in the order of the navigation', () => {
    expect(
      getSitePages({
        mutators: [
          createEntry('await-removal', 'Removes await.'),
          createEntry('promise-all', 'Replaces Promise.all.'),
        ],
        description: 'Async mutators for Mootant',
        title: 'Example Plugin',
        contributing: true,
        changelog: true,
      }),
    ).toStrictEqual([
      {
        description: 'Async mutators for Mootant',
        title: 'Example Plugin',
        section: null,
        path: '',
      },
      {
        description:
          'Install the plugin, turn on its mutators and run mutation testing.',
        path: 'guide/getting-started',
        title: 'Getting started',
        section: 'Guide',
      },
      {
        description:
          'Every mutator of the plugin with an example of the change it makes.',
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
      {
        description: 'Replaces Promise.all.',
        path: 'mutators/promise-all',
        title: 'promise-all',
        section: 'Mutators',
      },
      {
        description: 'Contribute to the plugin and follow its releases.',
        section: 'Community',
        title: 'Community',
        path: 'community',
      },
      {
        description:
          'Help improve the plugin: report issues, suggest mutators and contribute code.',
        path: 'community/contributing',
        title: 'Contributing',
        section: 'Community',
      },
      {
        description:
          'Follow the releases of the plugin: new mutators, bug fixes and breaking changes.',
        path: 'community/changelog',
        section: 'Community',
        title: 'Changelog',
      },
    ])
  })

  it('lists the community pages of the files the project has', () => {
    expect(getPaths({ contributing: false, changelog: true })).toStrictEqual([
      '',
      PAGES.gettingStarted.path,
      PAGES.mutators.path,
      'mutators/timer-delay',
      PAGES.community.path,
      PAGES.changelog.path,
    ])
    expect(getPaths({ contributing: true, changelog: false })).toStrictEqual([
      '',
      PAGES.gettingStarted.path,
      PAGES.mutators.path,
      'mutators/timer-delay',
      PAGES.community.path,
      PAGES.contributing.path,
    ])
  })

  it('describes the Community page by the pages it leads to', () => {
    /**
     * Finds the description of the Community page of a project.
     *
     * @param contributing - Whether the project has a contributing guide.
     * @param changelog - Whether the project has a changelog.
     * @returns Description of the page.
     */
    function getDescription(contributing: boolean, changelog: boolean): string {
      let page = getSitePages({
        description: 'Timer mutators for Mootant',
        title: 'Timers Plugin',
        mutators: [],
        contributing,
        changelog,
      }).find(({ path }) => path === PAGES.community.path)
      return page!.description
    }

    expect(getDescription(true, true)).toBe(
      'Contribute to the plugin and follow its releases.',
    )
    expect(getDescription(true, false)).toBe('Contribute to the plugin.')
    expect(getDescription(false, true)).toBe(
      'Follow the releases of the plugin.',
    )
  })

  it('lists no mutators for a plugin with presets alone', () => {
    let pages = getSitePages({
      description: 'Presets for Mootant',
      title: 'Presets Plugin',
      contributing: false,
      changelog: true,
      mutators: [],
    })

    expect(pages.map(page => page.path)).toStrictEqual([
      '',
      'guide/getting-started',
      'community',
      'community/changelog',
    ])
    expect(pages[1]!.description).toBe(
      'Install the plugin, add it to the configuration and run mutation testing.',
    )
  })

  it('keeps the page of a mutator named index apart from the list', () => {
    let pages = getSitePages({
      mutators: [createEntry('index', 'Changes an index.')],
      description: 'Array mutators for Mootant',
      title: 'Array Plugin',
      contributing: false,
      changelog: false,
    })

    expect(pages.slice(2)).toMatchObject([
      { title: 'Mutators', path: 'mutators' },
      { path: 'mutators/index', title: 'index' },
    ])
  })

  it('leaves out the community pages without the files', () => {
    expect(getPaths({ contributing: false, changelog: false })).toStrictEqual([
      '',
      'guide/getting-started',
      'mutators',
      'mutators/timer-delay',
    ])
  })
})

describe('getPageLabel', () => {
  it('names the section of a page above its title', () => {
    let pages = getSitePages({
      mutators: [createEntry('timer-delay', 'Changes the delay of a timer.')],
      description: 'Timer mutators for Mootant',
      title: 'Timers Plugin',
      contributing: true,
      changelog: true,
    })

    expect(pages.map(page => [page.path, getPageLabel(page)])).toStrictEqual([
      ['', null],
      ['guide/getting-started', 'Guide'],
      ['mutators', null],
      ['mutators/timer-delay', 'Mutators'],
      ['community', null],
      ['community/contributing', 'Community'],
      ['community/changelog', 'Community'],
    ])
  })
})
