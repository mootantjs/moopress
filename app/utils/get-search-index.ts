import type { SearchDocument, SearchSection } from '@mootant/design'

import { getSearchDocuments } from '@mootant/design'

import type { SitePage } from './get-site-pages'

import {
  getCommunityDescription,
  MUTATORS_LEAD,
  getPageLabel,
  PAGES,
} from './get-site-pages'
import { getPageUrls } from './get-page-urls'

/**
 * Data that the search index is built from.
 */
interface SearchIndexInput {
  /**
   * Sections of the pages with text of their own, by path: Getting started, the
   * page of each mutator and the community pages of the files of the project,
   * as `rehypeSearchSections` splits them.
   */
  sections: ReadonlyMap<string, readonly SearchSection[]>

  /**
   * Pages of the site in the order of the navigation.
   */
  pages: readonly SitePage[]

  /**
   * Path the site is served under.
   */
  base: string
}

/**
 * Builds the index that the search of the site loads, as mootant.org builds its
 * own: every section of a page under the section of the navigation and the
 * title of the page. The Mutators page has its lead, as on mootant.org, where
 * the cards of the mutators are not in the index either. The index of the
 * community pages has the text it shows: its lead and the title and the
 * description of each card. The home page is not in the index.
 *
 * @param input - Pages and their sections.
 * @returns Search documents in the order of the pages.
 */
export function getSearchIndex(input: SearchIndexInput): SearchDocument[] {
  let cards = input.pages.flatMap(page =>
    (
      page.section === PAGES.community.title &&
      page.path !== PAGES.community.path
    ) ?
      [page.title, page.description]
    : [],
  )
  let generated = new Map<string, SearchSection[]>([
    [
      PAGES.community.path,
      [
        {
          text: [
            getCommunityDescription(input.pages.map(page => page.path)),
            ...cards,
          ].join(' '),
          headings: [],
          id: '',
        },
      ],
    ],
    [PAGES.mutators.path, [{ text: MUTATORS_LEAD, headings: [], id: '' }]],
  ])
  return input.pages.flatMap(page => {
    let label = getPageLabel(page)
    let sections =
      input.sections.get(page.path) ?? generated.get(page.path) ?? []
    return getSearchDocuments(
      sections,
      getPageUrls(input.base, page.path).page,
      label === null ? [page.title] : [label, page.title],
    )
  })
}
