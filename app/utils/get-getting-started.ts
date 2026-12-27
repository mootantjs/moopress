import type { SearchSection } from '@mootant/design'

import type { MutatorEntry } from './get-site-pages'
import type { PluginData } from './get-plugin'
import type { Setup } from './get-setup'

import { getTurnOffConfig } from './get-turn-off-config'
import { MUTATORS_LEAD, PAGES } from './get-site-pages'
import { escapeMarkdown } from './escape-markdown'
import { toInlineCode } from './to-inline-code'
import { getPageUrls } from './get-page-urls'
import { toCodeBlock } from './to-code-block'
import { toSiteUrl } from './to-site-url'
import { joinUrl } from './join-url'
import { toTable } from './to-table'

/**
 * Getting started as one model: the HTML page renders its lead and sections,
 * and the Markdown version and the search index are written from them, so all
 * three say the same things.
 */
export interface GettingStarted {
  /**
   * Text before the first heading and every section, as the search finds them.
   */
  searchSections: SearchSection[]

  /**
   * Sections in their order: Install, Configure, Run, Presets when the plugin
   * has any, then Mutators and Turn off a mutator when it has a mutator.
   */
  sections: GuideSection[]

  /**
   * Text before the first heading: the lead of the page.
   */
  lead: GuidePart[]

  /**
   * Markdown of the whole page with its title.
   */
  markdown: string
}

/**
 * Part of Getting started under a second level heading.
 */
export interface GuideSection {
  /**
   * Paragraphs, commands, code and tables of the section, in their order.
   */
  blocks: GuideBlock[]

  /**
   * Whether the section is one of the numbered steps of the setup: Install,
   * Configure and Run.
   */
  step: boolean

  /**
   * Heading of the section, such as `Turn off a mutator`.
   */
  title: string

  /**
   * Id of the heading, such as `turn-off-a-mutator`.
   */
  id: string
}

/**
 * Block of a section: a paragraph, a command, code or a table.
 */
export type GuideBlock =
  GuideParagraph | GuideCodeBlock | GuideCommand | GuideTable

/**
 * Part of a paragraph or a table cell: words, inline code or a link.
 */
export type GuidePart = GuideInlineCode | GuideWords | GuideLink

/**
 * Data of the plugin and the site that Getting started shows.
 */
interface GettingStartedInput {
  /**
   * Peer dependencies of the plugin from `package.json`.
   */
  package: {
    /**
     * Version ranges of the peer dependencies by name.
     */
    peerDependencies: Record<string, string>

    /**
     * Peer dependencies that `peerDependenciesMeta` marks as optional.
     */
    optionalPeers: readonly string[]
  }

  /**
   * Mutator that the page names as an example, if the plugin has mutators.
   */
  example: MutatorEntry | undefined

  /**
   * Mutators with their pages, sorted by name.
   */
  mutators: readonly MutatorEntry[]

  /**
   * Address of the deployed site, or null.
   */
  site: string | null

  /**
   * Mutators, presets and namespace of the plugin.
   */
  plugin: PluginData

  /**
   * Name of the plugin, such as `React Plugin`.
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
 * Link of a paragraph or a table cell.
 */
interface GuideLink {
  /**
   * Words and code that the link shows.
   */
  content: (GuideInlineCode | GuideWords)[]

  /**
   * Address in the Markdown version: the Markdown version of a page of the
   * site, or the same address as on the page for another site.
   */
  markdownUrl: string

  type: 'link'

  /**
   * Address on the HTML page: a path from the root of the host for a page of
   * the site, or the address of another site.
   */
  url: string
}

/**
 * TypeScript code with a button that copies it.
 */
interface GuideCodeBlock {
  /**
   * Language of the code for highlighting: `tsx` for code with JSX.
   */
  language: 'tsx' | 'ts'

  /**
   * Event that a copy sends to the analytics.
   */
  event: string

  /**
   * Lines of TypeScript, such as `mootant.config.ts`.
   */
  code: string

  type: 'code'
}

/**
 * Shell command with a button that copies it.
 */
interface GuideCommand {
  /**
   * The command, such as `npx mootant run src`.
   */
  command: string

  type: 'command'

  /**
   * Event that a copy sends to the analytics.
   */
  event: string
}

/**
 * Table whose rows stack on narrow screens.
 */
interface GuideTable {
  /**
   * Cells of each row, each cell a list of parts.
   */
  rows: GuidePart[][][]

  /**
   * Titles of the columns.
   */
  header: string[]

  type: 'table'
}

/**
 * Inline code of a paragraph, a table cell or a link.
 */
interface GuideInlineCode {
  /**
   * Text of the code without the backticks of Markdown.
   */
  value: string

  type: 'code'
}

/**
 * Words of a paragraph, a table cell or a link.
 */
interface GuideWords {
  /**
   * Text as the page shows it, also in the Markdown version.
   */
  value: string

  type: 'text'
}

/**
 * Paragraph of a section.
 */
interface GuideParagraph {
  /**
   * Words, code and links of the paragraph.
   */
  parts: GuidePart[]

  type: 'paragraph'
}

/**
 * Address of mootant.org.
 */
const MOOTANT_URL = 'https://mootant.org'

/**
 * One line of code that starts with no tag and no brace, as JSX and the
 * templates of components do, so a comment with `//` works above it.
 */
const CODE_LINE_PATTERN = /^[^\n<{][^\n]*$/u

/**
 * Text without the spaces at its ends.
 */
const TRIMMED_PATTERN = /\S(?:.*\S)?/su

/**
 * Joins the packages of a list as an English sentence does: `a, b and c`.
 */
const LIST_FORMAT = new Intl.ListFormat('en-GB')

/**
 * Writes Getting started from the data of the plugin: how to install, configure
 * and run it, its presets, its mutators and how to turn a mutator off. The HTML
 * page renders the lead and the sections, and the Markdown version for agents
 * and the search index come from them too.
 *
 * @param input - Data of the plugin and the address of the site.
 * @returns Sections, lead, Markdown and search sections of the page.
 */
export function getGettingStarted(input: GettingStartedInput): GettingStarted {
  let { example, plugin, setup } = input
  let [kind, count] =
    plugin.mutators.length > 0 ?
      ['mutator', plugin.mutators.length]
    : ['preset', plugin.presets.length]
  let lead = [
    words(
      count === 0 ?
        `${input.title} is a plugin for `
      : `${input.title} adds ${count} ${kind}${count === 1 ? '' : 's'} to `,
    ),
    link(MOOTANT_URL, 'Mootant'),
    ...toParts(
      ', mutation testing for JavaScript and TypeScript. Install it, register it in `mootant.config.ts` and run Mootant.',
    ),
  ]
  let sections = [
    getInstallSection(input),
    getConfigureSection(input),
    getRunSection(setup, example),
    ...(plugin.presets.length > 0 ? [getPresetsSection(plugin)] : []),
    ...(example ?
      [getMutatorsSection(input), getTurnOffSection(input, example)]
    : []),
  ]
  return {
    searchSections: [
      { text: toSearchText([lead]), headings: [], id: '' },
      ...sections.map(section => ({
        text: toSearchText(section.blocks.map(getSearchParts)),
        headings: [section.title],
        id: section.id,
      })),
    ],
    markdown: `${[
      `# ${PAGES.gettingStarted.title}`,
      toMarkdown(lead),
      ...sections.flatMap(section => [
        `## ${section.title}`,
        getSectionMarkdown(section),
      ]),
    ].join('\n\n')}\n`,
    sections,
    lead,
  }
}

/**
 * Writes the blocks of a section as the Markdown version of the page has them,
 * without the heading. `llms.txt` writes the Install section this way, so it
 * says what the page says.
 *
 * @param section - Section of Getting started.
 * @returns Markdown of the blocks with empty lines between them.
 */
export function getSectionMarkdown(section: GuideSection): string {
  return section.blocks.map(block => getBlockMarkdown(block)).join('\n\n')
}

/**
 * Writes how to turn off a mutator in the configuration and how to skip the
 * mutants of one line with an ignore comment. The comment starts with `//`, so
 * the section needs a mutator whose example is one line of code where such a
 * comment works: between tags it would be text, and a comment covers only the
 * next line. It takes the mutator of the other examples, else the first such
 * mutator of the preset. Without one, the section shows the comment alone and
 * names the forms for markup, as mootant.org does.
 *
 * @param input - Mutators and setup of the plugin.
 * @param example - Mutator of the other examples.
 * @returns The Turn off a mutator section.
 */
function getTurnOffSection(
  input: GettingStartedInput,
  example: MutatorEntry,
): GuideSection {
  let { mutators, setup } = input
  let suitable = [example, ...mutators].find(
    ({ mutator, entry }) =>
      (setup.preset?.mutators.includes(mutator.name) ?? true) &&
      CODE_LINE_PATTERN.test(entry.data.example.before.trim()),
  )
  let { id } = (suitable ?? example).mutator
  let line = suitable?.entry.data.example.before.trim() ?? ''
  return {
    blocks: [
      paragraph(
        setup.preset ?
          "Set a mutator to `'off'` in `mutators` to turn it off, also when a preset turns it on:"
        : "Set a mutator to `'off'` in `mutators` to turn it off:",
      ),
      {
        code: getTurnOffConfig(setup.config, id),
        event: 'code block: copied',
        language: 'ts',
        type: 'code',
      },
      paragraph(
        'To skip the mutants of one line instead, put an ignore comment with the id above the line and the reason after a colon:',
      ),
      {
        code: `// mootant-ignore-next-line ${id}: reason\n${line}`.trimEnd(),
        language: /<\/|\/>/u.test(line) ? 'tsx' : 'ts',
        event: 'code block: copied',
        type: 'code',
      },
      paragraph(
        suitable ? '' : (
          'Between JSX elements, write the comment in braces: `{/* mootant-ignore-next-line */}`. In a Svelte or Vue template, write an HTML comment: `<!-- mootant-ignore-next-line -->`. '
        ),
        link(`${MOOTANT_URL}/mutators#ignore-mutants`, 'Ignore mutants'),
        ` lists ${suitable ? 'the other forms' : 'every form'} of the comment.`,
      ),
    ],
    title: 'Turn off a mutator',
    id: 'turn-off-a-mutator',
    step: false,
  }
}

/**
 * Writes the table of the presets of the plugin: what each one is for, the
 * presets it extends and how many mutators of the plugin it turns on, when the
 * plugin has any. When a preset names a preset or a mutator of another plugin,
 * a sentence says that it needs that plugin too.
 *
 * @param plugin - Mutators, presets and namespace of the plugin.
 * @returns Section with a row for each preset, in the order of the plugin.
 */
function getPresetsSection(plugin: PluginData): GuideSection {
  let { namespace, mutators, presets } = plugin
  let hasMutators = mutators.length > 0
  let blocks: GuideBlock[] = [
    paragraph(
      `${hasMutators ? 'A preset turns on a set of the mutators.' : 'A preset is a ready set of mutators and settings.'} Add one to \`extends\` after Mootant’s own preset, which turns on the mutators of Mootant.`,
    ),
  ]
  for (let [text, ids] of [
    ['extends a preset', presets.flatMap(preset => preset.extends)],
    ['sets a mutator', presets.flatMap(preset => preset.missingMutators)],
  ] as const) {
    let foreign = ids.find(
      id => id.includes('/') && !id.startsWith(`${namespace}/`),
    )
    if (foreign !== undefined) {
      blocks.push(
        paragraph(
          `A preset that ${text} of another plugin, such as `,
          inlineCode(foreign),
          ', also needs that plugin in `plugins`.',
        ),
      )
    }
  }
  blocks.push({
    rows: presets.map(preset => [
      [inlineCode(preset.id)],
      [words(preset.description)],
      preset.extends.length > 0 ?
        joinParts(preset.extends.map(parent => [inlineCode(parent)]))
      : [words('None')],
      ...(hasMutators ?
        [[words(`${preset.mutators.length} of ${mutators.length}`)]]
      : []),
    ]),
    header: [
      'Preset',
      'Description',
      'Extends',
      ...(hasMutators ? ['Mutators'] : []),
    ],
    type: 'table',
  })
  return { title: 'Presets', id: 'presets', step: false, blocks }
}

/**
 * Writes the table of the mutators of the plugin with links to their pages and,
 * when the plugin has presets, the presets that turn each one on.
 *
 * @param input - Data of the plugin and the address of the site.
 * @returns Section with a row for each mutator, sorted by name.
 */
function getMutatorsSection(input: GettingStartedInput): GuideSection {
  let { plugin, base, site } = input
  let hasPresets = plugin.presets.length > 0
  return {
    blocks: [
      paragraph(MUTATORS_LEAD),
      {
        rows: input.mutators.map(({ mutator, entry }) => {
          let page = `mutators/${mutator.name}`
          let presets =
            mutator.presets.length > 0 ?
              joinParts(
                mutator.presets.map(name => [
                  inlineCode(`${plugin.namespace}/${name}`),
                ]),
              )
            : [words('None')]
          return [
            [
              {
                markdownUrl: toSiteUrl(getPageUrls(base, page).markdown, site),
                content: [inlineCode(mutator.id)],
                url: joinUrl(base, page),
                type: 'link',
              },
            ],
            [words(entry.data.shortDescription)],
            ...(hasPresets ? [presets] : []),
          ]
        }),
        header: ['Mutator', 'Description', ...(hasPresets ? ['Presets'] : [])],
        type: 'table',
      },
    ],
    title: 'Mutators',
    id: 'mutators',
    step: false,
  }
}

/**
 * Writes the step that installs the plugin: the command, where a private plugin
 * comes from and, when the plugin has peer dependencies other than Mootant that
 * are not optional, the packages the project must already have.
 *
 * @param input - Data of the plugin.
 * @returns The Install section, a numbered step.
 */
function getInstallSection(input: GettingStartedInput): GuideSection {
  let { peerDependencies, optionalPeers } = input.package
  let { privateNote, install } = input.setup
  let peers = Object.entries(peerDependencies)
    .filter(([name]) => name !== 'mootant' && !optionalPeers.includes(name))
    .map(([name, range]) => getPeer(name, range.trim()))
  let blocks: GuideBlock[] = [
    paragraph(
      `Add Mootant ${privateNote === null ? 'and the plugin ' : ''}to the development dependencies of your project:`,
    ),
    { event: 'install command: copied', command: install, type: 'command' },
  ]
  if (privateNote !== null) {
    blocks.push(paragraph(privateNote))
  }
  if (peers.length > 0) {
    blocks.push(
      paragraph(
        'Install the plugin in a project that already has ',
        ...LIST_FORMAT.formatToParts(peers).map(({ value, type }) =>
          type === 'element' ? inlineCode(value) : words(value),
        ),
        '.',
      ),
    )
  }
  return { title: 'Install', id: 'install', step: true, blocks }
}

/**
 * Writes the step that registers the plugin in `mootant.config.ts`, with the
 * preset of the configuration when it has one, and says which namespace the ids
 * of the plugin start with.
 *
 * @param input - Data of the plugin.
 * @returns The Configure section, a numbered step.
 */
function getConfigureSection(input: GettingStartedInput): GuideSection {
  let { plugin, setup } = input
  let hasMutators = plugin.mutators.length > 0
  let named = 'mutators'
  if (plugin.presets.length > 0) {
    named = hasMutators ? 'mutators and presets' : 'presets'
  }
  return {
    blocks: [
      setup.preset ?
        paragraph(
          'Register the plugin in `mootant.config.ts` and add ',
          inlineCode(setup.preset.id),
          ' to `extends` after Mootant’s own preset:',
        )
      : paragraph(
          `Register the plugin in \`mootant.config.ts\`${hasMutators ? ' and turn its mutators on' : ''}:`,
        ),
      {
        event: 'config: copied',
        code: setup.config,
        language: 'ts',
        type: 'code',
      },
      paragraph(
        `The key in \`plugins\` is the namespace of the plugin: the ids of its ${named} start with `,
        inlineCode(`${plugin.namespace}/`),
        '.',
      ),
    ],
    title: 'Configure',
    id: 'configure',
    step: true,
  }
}

/**
 * Writes the step that runs Mootant on the sources of the project, with the id
 * that its report gives the mutants of the example mutator.
 *
 * @param setup - Commands and code that set the plugin up.
 * @param example - Mutator that the page names as an example, if any.
 * @returns The Run section, the last numbered step.
 */
function getRunSection(
  setup: Setup,
  example: MutatorEntry | undefined,
): GuideSection {
  return {
    blocks: [
      paragraph(
        'Point Mootant at the source directories of your project, such as `src`:',
      ),
      { event: 'run command: copied', command: setup.run, type: 'command' },
      paragraph(
        'Each mutant in the report names the mutator that made it',
        ...(example ? [', such as ', inlineCode(example.mutator.id)] : []),
        '. The ',
        link(`${MOOTANT_URL}/guide/getting-started`, 'guide of Mootant'),
        ' explains the report and how to fix the mutants that survive.',
      ),
    ],
    title: 'Run',
    step: true,
    id: 'run',
  }
}

/**
 * Lists the parts of a block that the search finds: the words and code of a
 * paragraph, the command or the code, and the titles of a table before its
 * cells, with spaces between cells.
 *
 * @param block - Block of a section.
 * @returns Parts of the block for the text of the search.
 */
function getSearchParts(block: GuideBlock): GuidePart[] {
  switch (block.type) {
    case 'paragraph':
      return block.parts
    case 'command':
      return [words(block.command)]
    case 'table':
      return [...block.header, ...block.rows.flat()].flatMap(cell =>
        typeof cell === 'string' ?
          [words(` ${cell} `)]
        : [words(' '), ...cell, words(' ')],
      )
    case 'code':
      return [words(block.code)]
  }
}

/**
 * Writes a block for the Markdown version of the page: a command as a code
 * block of the shell, code as a code block of its language.
 *
 * @param block - Block of a section.
 * @returns Markdown of the block without empty lines around it.
 */
function getBlockMarkdown(block: GuideBlock): string {
  switch (block.type) {
    case 'paragraph':
      return toMarkdown(block.parts)
    case 'command':
      return toCodeBlock(block.command, 'sh')
    case 'table':
      return toTable(
        block.header,
        block.rows.map(row => row.map(cell => toMarkdown(cell))),
      )
    case 'code':
      return toCodeBlock(block.code, block.language)
  }
}

/**
 * Writes parts as inline Markdown: code between backticks and links with the
 * address of their Markdown version. Words keep the spaces at their ends, which
 * part them from the code and the links around them.
 *
 * @param parts - Parts of a paragraph or a table cell.
 * @returns Markdown of the parts on one line.
 */
function toMarkdown(parts: readonly GuidePart[]): string {
  return parts
    .map(part => {
      if (part.type === 'link') {
        return `[${toMarkdown(part.content)}](${part.markdownUrl})`
      }
      return part.type === 'code' ?
          toInlineCode(part.value)
        : part.value.replace(TRIMMED_PATTERN, text => escapeMarkdown(text))
    })
    .join('')
}

/**
 * Writes the text that the search finds in blocks: the words and the code on
 * one line, as `rehypeSearchSections` reads them from a page.
 *
 * @param blocks - Parts of each block.
 * @returns Text of the blocks with single spaces.
 */
function toSearchText(blocks: readonly (readonly GuidePart[])[]): string {
  return blocks
    .map(parts =>
      parts
        .map(part =>
          part.type === 'link' ?
            part.content.map(({ value }) => value).join('')
          : part.value,
        )
        .join(''),
    )
    .join(' ')
    .replaceAll(/\s+/gu, ' ')
    .trim()
}

/**
 * Splits text of this file into words and code at its backticks.
 *
 * @param source - Text with code between backticks, as Markdown writes it.
 * @returns Words and code in their order, without empty parts.
 */
function toParts(source: string): (GuideInlineCode | GuideWords)[] {
  return source
    .split('`')
    .map((value, index) => (index % 2 === 0 ? words(value) : inlineCode(value)))
    .filter(part => part.value !== '')
}

/**
 * Builds a paragraph. Text written in this file marks code with backticks, as
 * Markdown does; text from the plugin goes in as parts, so its backticks stay.
 *
 * @param pieces - Text of this file and parts with text of the plugin.
 * @returns Paragraph with the pieces as words, code and links.
 */
function paragraph(...pieces: (GuidePart | string)[]): GuideParagraph {
  return {
    parts: pieces.flatMap(piece =>
      typeof piece === 'string' ? toParts(piece) : [piece],
    ),
    type: 'paragraph',
  }
}

/**
 * Joins the parts of the items of a list with commas.
 *
 * @param items - Parts of each item.
 * @returns Parts of the items with a comma and a space between items.
 */
function joinParts(items: GuidePart[][]): GuidePart[] {
  return items.flatMap((item, index) =>
    index === 0 ? item : [words(', '), ...item],
  )
}

/**
 * Builds a link to another site, with the same address on the page and in the
 * Markdown version.
 *
 * @param url - Address of the other site.
 * @param text - Words of the link.
 * @returns Link that shows the words.
 */
function link(url: string, text: string): GuideLink {
  return { content: [words(text)], markdownUrl: url, type: 'link', url }
}

/**
 * Names a peer dependency with its version range. The site is built from the
 * repository of the plugin, where a workspace writes a protocol instead of the
 * range that the published package gets, such as `catalog:`. A reader has no
 * use for it, nor for `*` or a tag, so the name stands alone then.
 *
 * @param name - Name of the package.
 * @param range - Value of the package in `peerDependencies`.
 * @returns Name with the range, such as `react@^19.0.0`, or the name.
 */
function getPeer(name: string, range: string): string {
  return /^(?:[<=>^~]|v?\d)/u.test(range) ? `${name}@${range}` : name
}

/**
 * Builds inline code, which the page shows in a `code` element.
 *
 * @param value - Text of the code.
 * @returns Part with the code.
 */
function inlineCode(value: string): GuideInlineCode {
  return { type: 'code', value }
}

/**
 * Builds words of a sentence, which the page shows as they are.
 *
 * @param value - Text of the words.
 * @returns Part with the words.
 */
function words(value: string): GuideWords {
  return { type: 'text', value }
}
