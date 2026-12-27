import type { MutatorEntry } from './get-site-pages'
import type { PluginData } from './get-plugin'
import type { Setup } from './get-setup'

import {
  getCommunityDescription,
  MUTATORS_LEAD,
  getSitePages,
  PAGES,
} from './get-site-pages'
import { getSectionMarkdown, getGettingStarted } from './get-getting-started'
import { getPageSections } from './get-page-sections'
import { escapeMarkdown } from './escape-markdown'
import { toInlineCode } from './to-inline-code'
import { getPageUrls } from './get-page-urls'
import { toCodeBlock } from './to-code-block'
import { removeTitle } from './remove-title'
import { toSiteUrl } from './to-site-url'

/**
 * Markdown version of a page for agents.
 */
export interface MarkdownPage {
  /**
   * Text of the page with a final line break.
   */
  markdown: string

  /**
   * Status of the response: 404 for the page of missing addresses.
   */
  status: number

  /**
   * Path of the file from the base without `.md`, such as
   * `mutators/await-removal`; `index` for the home page.
   */
  path: string
}

/**
 * Data of the site that the Markdown pages show.
 */
interface MarkdownPagesInput {
  /**
   * Mutators with their pages, sorted by name. The bodies of the pages have the
   * links of the Markdown versions.
   */
  mutators: readonly MutatorEntry[]

  /**
   * Mutator that Getting started names as an example, if the plugin has
   * mutators.
   */
  example: MutatorEntry | undefined

  /**
   * Peer dependencies of the plugin from `package.json`, which Getting started
   * names.
   */
  package: GuideInput['package']

  /**
   * Text of the contributing guide with the links of the Markdown versions, or
   * null when the project has none.
   */
  contributing: string | null

  /**
   * Address of the GitHub repository, or null.
   */
  repository: string | null

  /**
   * Text of the changelog with the links of the Markdown versions, or null when
   * the project has none.
   */
  changelog: string | null

  /**
   * Text of the home page.
   */
  description: string

  /**
   * Address of the deployed site, or null.
   */
  site: string | null

  /**
   * Mutators, presets and namespace of the plugin.
   */
  plugin: PluginData

  /**
   * Full name of the site, such as `Mootant React Plugin`, the heading of the
   * home page.
   */
  siteName: string

  /**
   * Name of the plugin, such as `React Plugin`, which Getting started names.
   */
  title: string

  /**
   * Commands and code that set the plugin up.
   */
  setup: Setup

  /**
   * Path the site is served under.
   */
  base: string
}

/**
 * Community page that shows a file of the project.
 */
interface FilePage {
  /**
   * What the page is about, for the list of the community pages.
   */
  description: string

  /**
   * Heading of the page.
   */
  title: string

  /**
   * Text of the file with the links of the Markdown versions.
   */
  body: string

  /**
   * Path of the page from the base.
   */
  path: string
}

/**
 * Data that Getting started is written from.
 */
type GuideInput = Parameters<typeof getGettingStarted>[0]

/**
 * Writes the Markdown versions of the pages for agents: every page of the site
 * in the order of the navigation, then the page for missing addresses. The home
 * page repeats its sections, the mutators and the presets, and ends with every
 * page by section of the navigation, as on mootant.org. A page of a file of the
 * plugin, such as a mutator page or the changelog, starts with the title of the
 * page instead of the first level heading of the file. Links to pages point to
 * their Markdown and are absolute when the address of the site is known; in the
 * files, an address from the root of the site, such as `/mutators`, stays.
 *
 * @param input - Data of the site.
 * @returns Path and Markdown of each page.
 */
export function getMarkdownPages(input: MarkdownPagesInput): MarkdownPage[] {
  let { mutators, setup } = input
  let guide = getGettingStarted(input)
  let presets = guide.sections.find(section => section.id === 'presets')
  let list = mutators
    .map(({ mutator, entry }) => {
      let url = getMarkdownUrl(`${PAGES.mutators.path}/${mutator.name}`, input)
      return `- [${escapeMarkdown(entry.data.title)}](${url}): ${escapeMarkdown(entry.data.shortDescription)} ${getChange(entry.data.example)}`
    })
    .join('\n')
  let links = [
    `- [Get Started](${getMarkdownUrl(PAGES.gettingStarted.path, input)})`,
  ]
  if (input.repository !== null) {
    links.push(`- [View on GitHub](${input.repository})`)
  }
  let files: FilePage[] = []
  if (input.contributing !== null) {
    files.push({ ...PAGES.contributing, body: input.contributing })
  }
  if (input.changelog !== null) {
    files.push({ ...PAGES.changelog, body: input.changelog })
  }
  return [
    {
      markdown: toMarkdown([
        `# ${escapeMarkdown(input.siteName)}`,
        `> ${escapeMarkdown(input.description)}`,
        toCodeBlock(setup.install, 'sh'),
        setup.privateNote,
        links.join('\n'),
        'Register the plugin in `mootant.config.ts`:',
        toCodeBlock(setup.config, 'ts'),
        ...(mutators.length > 0 ? [`## ${PAGES.mutators.title}`, list] : []),
        ...(presets ?
          [`## ${presets.title}`, getSectionMarkdown(presets)]
        : []),
        '## Documentation',
        ...getPageSections(
          getSitePages({
            contributing: input.contributing !== null,
            changelog: input.changelog !== null,
            description: input.description,
            title: input.title,
            mutators,
          }),
          input,
        ).map(({ list: pages, title }) => `### ${title}\n\n${pages}`),
      ]),
      path: 'index',
      status: 200,
    },
    { path: PAGES.gettingStarted.path, markdown: guide.markdown, status: 200 },
    ...(mutators.length > 0 ?
      [
        {
          markdown: toMarkdown([
            `# ${PAGES.mutators.title}`,
            MUTATORS_LEAD,
            list,
          ]),
          path: PAGES.mutators.path,
          status: 200,
        },
      ]
    : []),
    ...mutators.map(({ mutator, entry }) => ({
      markdown: toMarkdown([
        `# ${escapeMarkdown(entry.data.title)}`,
        `> ${escapeMarkdown(entry.data.description)}`,
        toCodeBlock(
          [
            ...signLines(entry.data.example.before, '-'),
            ...signLines(entry.data.example.after, '+'),
          ].join('\n'),
          'diff',
        ),
        [
          `- Id: ${toInlineCode(mutator.id)}`,
          ...(mutator.presets.length > 0 ?
            [
              `- Presets: ${mutator.presets.map(name => toInlineCode(`${input.plugin.namespace}/${name}`)).join(', ')}`,
            ]
          : []),
        ].join('\n'),
        removeTitle(entry.body ?? '').trim(),
      ]),
      path: `${PAGES.mutators.path}/${mutator.name}`,
      status: 200,
    })),
    ...getCommunityPages(files, input),
    {
      markdown: toMarkdown([
        '# Page not found',
        `Back to [Home](${getMarkdownUrl('', input)}). [llms.txt](${toSiteUrl(`${input.base}llms.txt`, input.site)}) lists every page.`,
      ]),
      path: '404',
      status: 404,
    },
  ]
}

/**
 * Writes the community pages of the files the project has: their index, which
 * lists them as the cards of the index page do, and the page of each file.
 *
 * @param files - Pages of the contributing guide and the changelog that the
 *   project has, in the order of the navigation.
 * @param input - Path the site is served under and its address.
 * @returns Markdown versions of the pages, none without files.
 */
function getCommunityPages(
  files: readonly FilePage[],
  input: Pick<MarkdownPagesInput, 'base' | 'site'>,
): MarkdownPage[] {
  if (files.length === 0) {
    return []
  }
  let cards = files.map(
    page =>
      `- [${page.title}](${getMarkdownUrl(page.path, input)}): ${page.description}`,
  )
  return [
    {
      markdown: toMarkdown([
        `# ${PAGES.community.title}`,
        getCommunityDescription(files.map(page => page.path)),
        cards.join('\n'),
      ]),
      path: PAGES.community.path,
      status: 200,
    },
    ...files.map(page => ({
      markdown: toMarkdown([`# ${page.title}`, removeTitle(page.body).trim()]),
      path: page.path,
      status: 200,
    })),
  ]
}

/**
 * Writes the change of an example on one line for the lists of mutators.
 *
 * @param example - Code before and after the change; the code after it is empty
 *   when the mutator removes the code.
 * @returns Inline Markdown: the code before and after an arrow, or the code
 *   that is removed.
 */
function getChange(example: MutatorEntry['entry']['data']['example']): string {
  let before = toInlineCode(example.before.trim())
  let after = example.after.trim()
  return after === '' ?
      `${before} is removed`
    : `${before} → ${toInlineCode(after)}`
}

/**
 * Writes one side of an example as lines of a diff.
 *
 * @param code - Code before or after the change.
 * @param sign - `-` for the code before the change, `+` for the code after it.
 * @returns Every line of the code with the sign, none for empty code.
 */
function signLines(code: string, sign: '-' | '+'): string[] {
  let text = code.trimEnd()
  return text === '' ?
      []
    : text.split('\n').map(line => `${sign} ${line}`.trimEnd())
}

/**
 * Builds the address of the Markdown version of a page, absolute when the
 * address of the site is known.
 *
 * @param page - Path of the page from the base, empty for the home page.
 * @param input - Path the site is served under and its address.
 * @returns Address of the Markdown version.
 */
function getMarkdownUrl(
  page: string,
  input: Pick<MarkdownPagesInput, 'base' | 'site'>,
): string {
  return toSiteUrl(getPageUrls(input.base, page).markdown, input.site)
}

/**
 * Joins the blocks of a page with empty lines between them.
 *
 * @param blocks - Markdown of the headings, paragraphs, lists and code blocks,
 *   empty or null for a block that the page lacks.
 * @returns Markdown with a final line break, without empty blocks.
 */
function toMarkdown(blocks: (string | null)[]): string {
  return `${blocks.filter(Boolean).join('\n\n')}\n`
}
