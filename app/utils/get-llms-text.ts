import type { GettingStarted } from './get-getting-started'
import type { SitePage } from './get-site-pages'

import { getSectionMarkdown } from './get-getting-started'
import { getPageSections } from './get-page-sections'
import { escapeMarkdown } from './escape-markdown'
import { getPageUrls } from './get-page-urls'
import { toSiteUrl } from './to-site-url'

/**
 * Data of the site that `llms.txt` lists.
 */
interface LlmsTextInput {
  /**
   * The package of the plugin from `package.json`.
   */
  package: {
    /**
     * Whether the package is private: such a package is not on npm.
     */
    private: boolean

    /**
     * Name of the package on npm.
     */
    name: string
  }

  /**
   * Sections of Getting started. The Install section tells how to install the
   * plugin, and the Mutators and Presets sections are there when it has them.
   */
  guide: Pick<GettingStarted, 'sections'>

  /**
   * Pages of the site in the order of the navigation, the home page first.
   */
  pages: readonly SitePage[]

  /**
   * Address of the GitHub repository, or null.
   */
  repository: string | null

  /**
   * Text of the home page.
   */
  description: string

  /**
   * Address of the deployed site, or null.
   */
  site: string | null

  /**
   * Full name of the site, such as `Mootant React Plugin`.
   */
  siteName: string

  /**
   * Path the site is served under.
   */
  base: string
}

/**
 * Joins what the home page has as an English sentence does: `a, b and c`.
 */
const LIST_FORMAT = new Intl.ListFormat('en-GB')

/**
 * Lists the site for agents in the llms.txt format, as mootant.org does: what
 * the plugin is and how to install it, as Getting started says, then the
 * Markdown of every page by section of the navigation, and other sources last.
 *
 * @param input - Pages and facts of the site.
 * @returns Text of `llms.txt`.
 */
export function getLlmsText(input: LlmsTextInput): string {
  let { guide, base, site } = input
  let install = guide.sections.find(section => section.id === 'install')!
  let contents = [
    'Install command',
    'configuration',
    ...['mutators', 'presets'].filter(id =>
      guide.sections.some(section => section.id === id),
    ),
  ]
  let optional = [
    `- [Home page](${toSiteUrl(getPageUrls(base, '').markdown, site)}): ${LIST_FORMAT.format(contents)} of the plugin`,
    '- [Mootant](https://mootant.org/llms.txt): Docs of Mootant, which runs the plugin',
  ]
  if (input.repository !== null) {
    optional.push(
      `- [GitHub repository](${input.repository}): Source code, issues and releases`,
    )
  }
  if (!input.package.private) {
    optional.push(
      `- [npm package](https://www.npmjs.com/package/${input.package.name}): Versions of the package`,
    )
  }
  let blocks = [
    `# ${escapeMarkdown(input.siteName)}`,
    `> ${escapeMarkdown(input.description)}`,
    getSectionMarkdown(install),
    ...getPageSections(input.pages, input).map(
      ({ title, list }) => `## ${title}\n\n${list}`,
    ),
    `## Optional\n\n${optional.join('\n')}`,
  ]
  return `${blocks.join('\n\n')}\n`
}
