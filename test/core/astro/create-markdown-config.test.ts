import type { RehypePlugin, ShikiConfig } from '@astrojs/markdown-remark'

import {
  transformerNotationHighlight,
  transformerNotationDiff,
} from '@shikijs/transformers'
import {
  isUnifiedProcessor,
  rehypeShiki,
  unified,
} from '@astrojs/markdown-remark'
import { describe, expect, it } from 'vitest'
import { shikiTheme } from '@mootant/design'
import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import path from 'node:path'

import type { Project } from '../../../core/project/types'

import { transformerNoTimeLimit } from '../../../app/utils/transformer-no-time-limit'
import { createMarkdownConfig } from '../../../core/astro/create-markdown-config'
import { createProject, PROJECT_ROOT } from '../../helpers/create-project'

/**
 * Directory of the example plugin.
 */
const FIXTURE = path.resolve(import.meta.dirname, '../../fixtures/plugin')

/**
 * Settings of a plugin whose files are the files of the example plugin, so the
 * links to the headings of its changelog can read it.
 */
const FIXTURE_FILES: Partial<Project> = {
  contributingFile: path.join(FIXTURE, 'contributing.md'),
  documentationDirectory: path.join(FIXTURE, 'docs'),
  changelogFile: path.join(FIXTURE, 'changelog.md'),
  root: FIXTURE,
}

/**
 * Section "Kill a surviving mutant" with a line of JSX children.
 */
const KILL_SECTION_TSX = [
  '## Kill a surviving mutant',
  '',
  '```tsx',
  'export function Items({ count }: Props): JSX.Element {',
  '  return (',
  '    <p>',
  "      {count > 0 && 'Items'}",
  '    </p>',
  '  )',
  '}',
  '```',
  '',
  '`count > 0` → `count >= 0`',
  '',
  '```tsx',
  "it('hides the items without items', () => {",
  '  expect(render(<Items count={0} />).text()).toBe("")',
  '})',
  '```',
  '',
  'With the mutant, the page shows the items.',
].join('\n')

/**
 * Section "Kill a surviving mutant" with a line of a template of Vue.
 */
const KILL_SECTION_VUE = [
  '## Kill a surviving mutant',
  '',
  '```vue',
  '<template>',
  '  <p v-if="count > 0">Items</p>',
  '</template>',
  '```',
  '',
  '`count > 0` → `count >= 0`',
  '',
  '```ts',
  "it('hides the items without items', () => {",
  '  expect(mount(Items, { props: { count: 0 } }).text()).toBe("")',
  '})',
  '```',
  '',
  'With the mutant, the page shows the items.',
].join('\n')

/**
 * Renders Markdown as the file at a place in a project, as Astro renders the
 * pages of the site with the Markdown settings of the project. The settings
 * turn the highlighting of Astro off, since a rehype plugin colors the code.
 *
 * @param project - Project whose Markdown settings render the file.
 * @param markdown - Markdown of the file, without frontmatter.
 * @param file - Path of the file inside the project.
 * @returns HTML and search sections of the file.
 */
async function renderMarkdown(
  project: Project,
  markdown: string,
  file: string,
): Promise<{ sections: unknown; html: string }> {
  let { processor } = createMarkdownConfig(project)
  let renderer = await processor!.createRenderer({ syntaxHighlight: false })
  let { metadata, code } = await renderer.render(markdown, {
    fileURL: pathToFileURL(path.join(project.root, file)),
  })
  return { sections: metadata.frontmatter['searchSections'], html: code }
}

/**
 * Finds the plugin that colors code blocks: the first rehype plugin of the
 * Markdown settings.
 *
 * @param project - Project of the Markdown settings.
 * @returns The plugin with its Shiki settings.
 */
function getShikiPlugin(project: Project): [RehypePlugin, ShikiConfig] {
  let { processor } = createMarkdownConfig(project)
  if (!processor || !isUnifiedProcessor(processor)) {
    throw new Error('The Markdown settings have no unified processor')
  }
  return processor.options.rehypePlugins[0] as [RehypePlugin, ShikiConfig]
}

/**
 * Renders a file of the example plugin as the file at the same place in a
 * project.
 *
 * @param project - Project whose Markdown settings render the file.
 * @param file - Path of the file inside the plugin.
 * @returns HTML and search sections of the file.
 */
async function renderFile(
  project: Project,
  file: string,
): Promise<{ sections: unknown; html: string }> {
  let markdown = await readFile(path.join(FIXTURE, file), 'utf8')
  return renderMarkdown(
    project,
    markdown.replace(/^---\n[\s\S]*?\n---\n/u, ''),
    file,
  )
}

describe('createMarkdownConfig', () => {
  it('colors code with the theme and the notations of mootant.org', () => {
    let { syntaxHighlight, shikiConfig } = createMarkdownConfig(createProject())
    let [plugin, options] = getShikiPlugin(createProject())

    expect(syntaxHighlight).toBe(false)
    expect(shikiConfig).toBeUndefined()
    expect(plugin).toBe(rehypeShiki)
    expect(options.theme).toBe(shikiTheme)
    expect(options.transformers?.map(({ name }) => name)).toStrictEqual([
      'moopress:no-time-limit',
      '@shikijs/transformers:notation-diff',
      '@shikijs/transformers:notation-highlight',
      'moopress:meta-notation',
    ])
  })

  it('colors code blocks as the Shiki settings of Astro do', async () => {
    let markdown = [
      '```ts',
      'let a = 1 // [!code --]',
      'let a = 2 // [!code ++]',
      '```',
      '',
      '```js',
      'let b = 1 // [!code highlight]',
      '```',
      '',
      '```math',
      'x^2',
      '```',
      '',
      '```',
      'plain',
      '```',
    ].join('\n')
    let site = await unified({
      rehypePlugins: [getShikiPlugin(createProject())],
    }).createRenderer({ syntaxHighlight: false })
    let astro = await unified().createRenderer({
      shikiConfig: {
        transformers: [
          transformerNoTimeLimit(),
          transformerNotationDiff({ matchAlgorithm: 'v3' }),
          transformerNotationHighlight({ matchAlgorithm: 'v3' }),
        ],
        theme: shikiTheme,
        langAlias: {},
        wrap: false,
        themes: {},
        langs: [],
      },
      syntaxHighlight: { excludeLangs: ['math'], type: 'shiki' },
    })

    let expected = await astro.render(markdown)

    await expect(site.render(markdown)).resolves.toMatchObject({
      code: expected.code,
    })
  })

  it('renders a mutator page as mootant.org does', async () => {
    let { sections, html } = await renderFile(
      createProject(),
      'docs/await-removal.md',
    )

    expect(html).toContain(
      '<p class="lead">Tests catch these mutants by checking the result of the\nawaited work, not only that the function returned.</p>',
    )
    expect(html).toContain(
      '<section><div class="heading"><h2 id="changes">Changes</h2><a aria-label="Link to Changes" class="heading-anchor" href="#changes"><svg',
    )
    expect(html).toContain(
      '<td role="cell" data-label="Code"><code><del>await </del>saveUser(user)</code></td>',
    )
    expect(html).toContain('<a href="/mutators/promise-all">promise-all</a>')
    expect(html).toContain(
      '<a href="https://mootant.org/guide/configuration#presets" rel="noopener noreferrer" target="_blank">preset</a>',
    )
    expect(html).toContain('<div class="code-block"><pre class="astro-code')
    expect(html).toContain('<table class="skips stacked" role="table">')
    expect(sections).toContainEqual(
      expect.objectContaining({
        headings: ['Changes', 'Remove await'],
        id: 'remove-await',
      }),
    )
  })

  it('drops the title of a page, which the page shows on its own', async () => {
    let { html } = await renderMarkdown(
      createProject(),
      '# Await removal\n\nRemoves `await`. Tests catch it.\n\n# Other',
      'docs/await-removal.md',
    )

    expect(html).toMatch(
      /^<p>Removes <code>await<\/code>\.<\/p>\n<p class="lead">Tests catch it\.<\/p>\n<section><h1 id="other">Other<\/h1><\/section>$/u,
    )
  })

  it('gives each heading an id that nothing else on the page has', async () => {
    let { sections, html } = await renderMarkdown(
      createProject(),
      '# Await removal\n\nText.\n\n## 🚀\n\n### Main content\n\n## Await removal',
      'docs/await-removal.md',
    )

    expect(html).toContain('<h2 id="section">🚀</h2><a aria-label="Link to 🚀"')
    expect(html).toContain('<h3 id="main-content-1">Main content</h3>')
    expect(html).toContain('<h2 id="await-removal-1">Await removal</h2>')
    expect(sections).toStrictEqual([
      { text: 'Text.', headings: [], id: '' },
      { headings: ['🚀'], id: 'section', text: '' },
      { headings: ['🚀', 'Main content'], id: 'main-content-1', text: '' },
      { headings: ['Await removal'], id: 'await-removal-1', text: '' },
    ])
  })

  it('drops a title after HTML comments and keeps the lead', async () => {
    let { html } = await renderMarkdown(
      createProject(),
      '<!-- markdownlint-disable MD025 -->\n\n# Await removal\n\nRemoves `await`. Tests catch it.',
      'docs/await-removal.md',
    )
    let changelog = await renderMarkdown(
      createProject({ siteName: 'Mootant Example Plugin' }),
      '<!-- Generated by changelogen -->\n\n# Changelog\n\n## v1.0.0\n\nText',
      'changelog.md',
    )

    expect(html).not.toContain('<h1')
    expect(html).toContain('<p class="lead">Tests catch it.</p>')
    expect(changelog.html).not.toContain('<h1')
    expect(changelog.html).toMatch(
      /^<p>What’s new in Mootant Example Plugin, release by release\.<\/p>\n<!-- Generated by changelogen -->/u,
    )
  })

  it('marks the mutant of a kill section in JSX and in templates of Vue', async () => {
    let project = createProject()

    let results = await Promise.all(
      [KILL_SECTION_TSX, KILL_SECTION_VUE].map(markdown =>
        renderMarkdown(project, markdown, 'docs/items.md'),
      ),
    )

    for (let { html } of results) {
      expect(html).not.toContain('[!code')
      expect(html).toContain('class="astro-code css-variables has-diff"')
      expect(html).toContain('class="astro-code css-variables has-highlighted"')
      expect(html).toMatch(
        /<span class="line diff remove">.*count <\/span><del><span[^>]*>><\/span><\/del>/u,
      )
      expect(html).toMatch(
        /<span class="line diff add">.*count <\/span><ins><span[^>]*>>=<\/span><\/ins>/u,
      )
      expect(html).toContain('<span class="line highlighted">')
      expect(html).toContain(
        '<p class="verdict">With the mutant, the page shows the items.</p>',
      )
    }
  })

  it('links the files of the plugin to its repository', async () => {
    let { html } = await renderFile(
      createProject({ base: '/react/' }),
      'docs/promise-all.md',
    )

    expect(html).toContain(
      '<a href="https://github.com/mootantjs/plugin-react/blob/main/readme.md" rel="noopener noreferrer" target="_blank">recommended preset</a>',
    )
  })

  it('turns links to the files of a plugin without a repository into text', async () => {
    let { html } = await renderFile(
      createProject({ repository: null }),
      'docs/promise-all.md',
    )

    expect(html).toContain('<p>The recommended preset turns this mutator on.')
  })

  it('leads links to the headings of the changelog to the ids of its page', async () => {
    let { html } = await renderMarkdown(
      createProject(FIXTURE_FILES),
      '[a](../changelog.md#v110) [b](../changelog.md#-features-2)',
      'docs/promise-all.md',
    )

    expect(html).toBe(
      '<p class="lead"><a href="/community/changelog#v1.1.0">a</a> <a href="/community/changelog#v1.0.0-features">b</a></p>',
    )
  })

  it('renders the changelog as mootant.org does', async () => {
    let { sections, html } = await renderFile(
      createProject({ siteName: 'Mootant Example Plugin' }),
      'changelog.md',
    )

    expect(html).toMatch(
      /^<p>What’s new in Mootant Example Plugin, release by release\.<\/p>\n<section class="release"><header class="release-header"><div class="heading"><h2 id="v1\.2\.0">v1\.2\.0<\/h2>/u,
    )
    expect(html).toContain(
      '<p class="release-compare"><a href="https://github.com/mootantjs/plugin-example/compare/v1.1.0...v1.2.0" rel="noopener noreferrer" target="_blank">Compare changes</a></p><ul class="release-summary"><li class="release-count release-count-features">1 feature</li><li class="release-count release-count-fixes">1 fix</li></ul></header>',
    )
    expect(html).toContain(
      '<a href="https://github.com/mootantjs/plugin-example/commit/3b8e4ea" rel="noopener noreferrer" target="_blank" class="release-commit" aria-label="View commit 3b8e4ea"><code>3b8e4ea</code></a>',
    )
    expect(sections).toContainEqual({
      text: 'Add catch-removal mutator 3b8e4ea',
      headings: ['v1.2.0', 'Features'],
      id: 'v1.2.0-features',
    })
  })

  it('makes a release of every version that other tools write', async () => {
    let { sections, html } = await renderMarkdown(
      createProject(),
      [
        '# [2.0.0](https://github.com/o/r/compare/v1.1.0...v2.0.0) (2026-03-01)',
        '### ⚠ BREAKING CHANGES',
        '- Drop Node.js 20',
        '### Features',
        '- Add a mutator',
        '## [1.1.0](https://github.com/o/r/compare/v1.0.1...v1.1.0) (2026-02-01)',
        '### Features',
        '- Add an option',
        '### [1.0.1](https://github.com/o/r/compare/v1.0.0...v1.0.1) (2026-01-01)',
        '### Bug Fixes',
        '- Fix it',
      ].join('\n\n'),
      'changelog.md',
    )

    expect(
      html.match(/<h2 id="[^"]*|<li class="release-count[^<]*/gu),
    ).toStrictEqual([
      '<h2 id="2.0.0-2026-03-01',
      '<li class="release-count release-count-features">1 feature',
      '<li class="release-count release-count-breaking">1 breaking change',
      '<h2 id="1.1.0-2026-02-01',
      '<li class="release-count release-count-features">1 feature',
      '<h2 id="1.0.1-2026-01-01',
      '<li class="release-count release-count-fixes">1 fix',
    ])
    expect(html).not.toContain('<h1')
    expect(sections).toContainEqual({
      headings: ['1.0.1 (2026-01-01)', 'Bug Fixes'],
      id: '1.0.1-2026-01-01-bug-fixes',
      text: 'Fix it',
    })
  })

  it('renders the contributing guide as mootant.org does', async () => {
    let { html } = await renderFile(
      createProject(FIXTURE_FILES),
      'contributing.md',
    )

    expect(html).toMatch(
      /^<p class="lead">Report bugs and suggest mutators in\n/u,
    )
    expect(html).not.toContain('<h1')
    expect(html).toContain(
      'Describe each new mutator on <a href="/mutators/promise-all">its page</a> and note the change\nin <a href="/community/changelog">the changelog</a>.',
    )
  })

  it('renders the changelog as a page of the plugin without a changelog', async () => {
    let { html } = await renderFile(
      createProject({ changelogFile: null }),
      'changelog.md',
    )

    expect(html).toContain('<h3 id="-features">🚀 Features</h3>')
    expect(html).not.toContain('release')
  })

  it('finds mutator pages in the docs directory of the project', async () => {
    let project = createProject({
      documentationDirectory: path.join(PROJECT_ROOT, 'pages'),
    })

    let { html } = await renderFile(project, 'docs/await-removal.md')

    expect(html).toContain(
      '<a href="https://github.com/mootantjs/plugin-react/blob/main/docs/promise-all.md" rel="noopener noreferrer" target="_blank">promise-all</a>',
    )
  })
})
