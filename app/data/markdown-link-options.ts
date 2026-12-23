import paths from 'virtual:moopress/paths'
import data from 'virtual:moopress/data'

import type { LinkOptions } from '../utils/resolve-link'

import { getPageUrls } from '../utils/get-page-urls'
import { toSiteUrl } from '../utils/to-site-url'

/**
 * Places of the files of the plugin for the links of the Markdown files for
 * agents: a link to a page leads to the Markdown version of the page, absolute
 * when the address of the site is known, and an image leads to its file on
 * GitHub.
 */
export let markdownLinkOptions: LinkOptions = {
  getPageUrl: page =>
    toSiteUrl(getPageUrls(data.base, page).markdown, data.site),
  contributingFile: paths.contributing,
  documentationDirectory: paths.docs,
  changelogFile: paths.changelog,
  repository: data.repository,
  hasSiteIds: false,
  root: paths.root,
  base: data.base,
}
