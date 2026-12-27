import { describe, expect, it } from 'vitest'

import type { MutatorEntry } from '../../../app/utils/get-site-pages'
import type { PluginData } from '../../../app/utils/get-plugin'

import { getGettingStarted } from '../../../app/utils/get-getting-started'
import { getMarkdownPages } from '../../../app/utils/get-markdown-pages'
import { getSitePages } from '../../../app/utils/get-site-pages'
import { getPlugin } from '../../../app/utils/get-plugin'
import { getSetup } from '../../../app/utils/get-setup'

/**
 * Data that `getMarkdownPages` takes.
 */
type Input = Parameters<typeof getMarkdownPages>[0]

/**
 * Package of the plugin on npm.
 */
const PACKAGE = { name: '@mootant/plugin-example', private: false }

/**
 * Pairs a mutator of a plugin with the entry of its page.
 *
 * @param plugin - Plugin with the mutator.
 * @param name - Name of the mutator.
 * @param page - Example mutant and body of the page.
 * @param page.example - Code before and after the change.
 * @param page.body - Markdown under the frontmatter, if the entry has it.
 * @returns Mutator with its page.
 */
function createEntry(
  plugin: PluginData,
  name: string,
  page: { example: { before: string; after: string }; body?: string },
): MutatorEntry {
  return {
    entry: {
      data: {
        description: `Description of ${name}. Tests catch it.`,
        shortDescription: `Short description of ${name}.`,
        example: page.example,
        title: name,
      },
      ...(page.body !== undefined && { body: page.body }),
    },
    mutator: plugin.mutators.find(mutator => mutator.name === name)!,
  }
}

/**
 * Reads a plugin as the site does.
 *
 * @param presets - Presets of the plugin by name.
 * @param names - Names of the mutators of the plugin.
 * @returns The plugin with the namespace `example`.
 */
function createPlugin(
  presets: Record<string, unknown>,
  names: string[],
): PluginData {
  return getPlugin(
    {
      example: {
        mutators: Object.fromEntries(
          names.map(name => [name, { meta: { description: `${name}.` } }]),
        ),
        presets,
      },
    },
    { configFile: 'moopress.config.ts', namespace: null, export: null },
  )
}

/**
 * Plugin with two mutators and a preset that turns one of them on.
 */
let plugin = createPlugin(
  { recommended: { mutators: { './await-removal': 'on' } } },
  ['await-removal', 'promise-all'],
)

/**
 * Mutators of the plugin with their pages.
 */
let mutators = [
  createEntry(plugin, 'await-removal', {
    body: '\n# await-removal\n\nThis mutator removes `await`.\n\n## Changes\n\nSee [promise-all](https://example.mootant.org/mutators/promise-all.md).\n',
    example: { before: 'await saveUser(user)', after: 'saveUser(user)' },
  }),
  createEntry(plugin, 'promise-all', {
    example: { before: 'Promise.all(tasks)', after: 'Promise.any(tasks)' },
    body: 'This mutator replaces `Promise.all`.',
  }),
]

/**
 * Data of a site with a known address, a repository, a contributing guide and a
 * changelog. The page of `await-removal` and the changelog start with a first
 * level heading of their own.
 */
let input: Input = {
  contributing:
    'Report bugs in [the issues](https://github.com/mootantjs/plugin-example/issues).\n\n## Development\n\nRun `pnpm test`.\n',
  changelog:
    '# Changelog\n\n## v1.0.0\n\n- Add [await-removal](https://example.mootant.org/mutators/await-removal.md)\n',
  package: { peerDependencies: { mootant: '^0.5.0' }, optionalPeers: [] },
  repository: 'https://github.com/mootantjs/plugin-example',
  description: 'Async mutators for Mootant',
  site: 'https://example.mootant.org/',
  siteName: 'Mootant Example Plugin',
  setup: getSetup(plugin, PACKAGE),
  title: 'Example Plugin',
  example: mutators[0],
  base: '/',
  mutators,
  plugin,
}

/**
 * Finds the Markdown of a page.
 *
 * @param pages - Markdown versions of the pages.
 * @param path - Path of the page without `.md`.
 * @returns Markdown of the page.
 */
function getMarkdown(
  pages: ReturnType<typeof getMarkdownPages>,
  path: string,
): undefined | string {
  return pages.find(page => page.path === path)?.markdown
}

describe('getMarkdownPages', () => {
  let pages = getMarkdownPages(input)

  it('writes every page of the site, then the missing page', () => {
    expect(pages.map(({ status, path }) => [path, status])).toStrictEqual([
      ['index', 200],
      ['guide/getting-started', 200],
      ['mutators', 200],
      ['mutators/await-removal', 200],
      ['mutators/promise-all', 200],
      ['community', 200],
      ['community/contributing', 200],
      ['community/changelog', 200],
      ['404', 404],
    ])
    expect(pages.slice(0, -1).map(page => page.path)).toStrictEqual(
      getSitePages({
        description: input.description,
        mutators: input.mutators,
        title: input.title,
        contributing: true,
        changelog: true,
      }).map(page => page.path || 'index'),
    )
  })

  it('writes the home page with the setup, the mutators and every page', () => {
    expect(getMarkdown(pages, 'index')).toBe(
      [
        '# Mootant Example Plugin',
        '',
        '> Async mutators for Mootant',
        '',
        '```sh',
        'npm install -D mootant @mootant/plugin-example',
        '```',
        '',
        '- [Get Started](https://example.mootant.org/guide/getting-started.md)',
        '- [View on GitHub](https://github.com/mootantjs/plugin-example)',
        '',
        'Register the plugin in `mootant.config.ts`:',
        '',
        '```ts',
        "import { example } from '@mootant/plugin-example'",
        "import { defineConfig } from 'mootant'",
        '',
        'export default defineConfig({',
        '  extends: [',
        "    'recommended',",
        "    'example/recommended',",
        '  ],',
        '  plugins: {',
        '    example,',
        '  },',
        '})',
        '```',
        '',
        '## Mutators',
        '',
        '- [await-removal](https://example.mootant.org/mutators/await-removal.md): Short description of await-removal. `await saveUser(user)` → `saveUser(user)`',
        '- [promise-all](https://example.mootant.org/mutators/promise-all.md): Short description of promise-all. `Promise.all(tasks)` → `Promise.any(tasks)`',
        '',
        '## Presets',
        '',
        'A preset turns on a set of the mutators. Add one to `extends` after Mootant’s own preset, which turns on the mutators of Mootant.',
        '',
        '| Preset | Description | Extends | Mutators |',
        '| --- | --- | --- | --- |',
        '| `example/recommended` |  | None | 1 of 2 |',
        '',
        '## Documentation',
        '',
        '### Guide',
        '',
        '- [Getting started](https://example.mootant.org/guide/getting-started.md): Install the plugin, turn on its mutators and run mutation testing.',
        '',
        '### Mutators',
        '',
        '- [Mutators](https://example.mootant.org/mutators.md): Every mutator of the plugin with an example of the change it makes.',
        '- [await-removal](https://example.mootant.org/mutators/await-removal.md): Short description of await-removal.',
        '- [promise-all](https://example.mootant.org/mutators/promise-all.md): Short description of promise-all.',
        '',
        '### Community',
        '',
        '- [Community](https://example.mootant.org/community.md): Contribute to the plugin and follow its releases.',
        '- [Contributing](https://example.mootant.org/community/contributing.md): Help improve the plugin: report issues, suggest mutators and contribute code.',
        '- [Changelog](https://example.mootant.org/community/changelog.md): Follow the releases of the plugin: new mutators, bug fixes and breaking changes.',
        '',
      ].join('\n'),
    )
  })

  it('writes Getting started from the model of the page', () => {
    expect(getMarkdown(pages, 'guide/getting-started')).toBe(
      getGettingStarted(input).markdown,
    )
    expect(getMarkdown(pages, 'guide/getting-started')).toMatch(
      /^# Getting started\n{2}Example Plugin adds 2 mutators to /u,
    )
  })

  it('writes the list of mutators', () => {
    expect(getMarkdown(pages, 'mutators')).toBe(
      [
        '# Mutators',
        '',
        'Each mutator makes one kind of change to your code. Its page shows the changes and a test that catches them.',
        '',
        '- [await-removal](https://example.mootant.org/mutators/await-removal.md): Short description of await-removal. `await saveUser(user)` → `saveUser(user)`',
        '- [promise-all](https://example.mootant.org/mutators/promise-all.md): Short description of promise-all. `Promise.all(tasks)` → `Promise.any(tasks)`',
        '',
      ].join('\n'),
    )
  })

  it('writes the page of a mutator under its title instead of the title of the file', () => {
    expect(getMarkdown(pages, 'mutators/await-removal')).toBe(
      [
        '# await-removal',
        '',
        '> Description of await-removal. Tests catch it.',
        '',
        '```diff',
        '- await saveUser(user)',
        '+ saveUser(user)',
        '```',
        '',
        '- Id: `example/await-removal`',
        '- Presets: `example/recommended`',
        '',
        'This mutator removes `await`.',
        '',
        '## Changes',
        '',
        'See [promise-all](https://example.mootant.org/mutators/promise-all.md).',
        '',
      ].join('\n'),
    )
    expect(getMarkdown(pages, 'mutators/promise-all')).toMatch(
      /^# promise-all\n[^#]+\n{2}- Id: `example\/promise-all`\n{2}This mutator replaces `Promise\.all`\.\n$/u,
    )
  })

  it('names every preset that turns the mutator on', () => {
    let strict = createPlugin(
      {
        recommended: { mutators: { './await-removal': 'on' } },
        strict: { extends: ['./recommended'] },
      },
      ['await-removal'],
    )
    let example = { before: 'await save()', after: 'save()' }

    expect(
      getMarkdown(
        getMarkdownPages({
          ...input,
          mutators: [createEntry(strict, 'await-removal', { example })],
          plugin: strict,
        }),
        'mutators/await-removal',
      ),
    ).toContain(
      '- Id: `example/await-removal`\n- Presets: `example/recommended`, `example/strict`\n',
    )
  })

  it.each([
    {
      diff: [
        '- useEffect(() => {',
        '-   connect()',
        '-',
        '-   log()',
        '- }, [])',
        '+ useEffect(() => {})',
      ],
      example: {
        before: 'useEffect(() => {\n  connect()\n\n  log()\n}, [])\n',
        after: 'useEffect(() => {})\n',
      },
      change:
        '`useEffect(() => { connect() log() }, [])` → `useEffect(() => {})`',
      given: 'several lines',
    },
    {
      example: { before: 'save()\nlog()', after: '' },
      change: '`save() log()` is removed',
      given: 'no code after the change',
      diff: ['- save()', '- log()'],
    },
  ])('shows an example with $given', ({ example, change, diff }) => {
    let changed = getMarkdownPages({
      ...input,
      mutators: [createEntry(plugin, 'await-removal', { example })],
    })

    expect(getMarkdown(changed, 'mutators/await-removal')).toContain(
      ['', '```diff', ...diff, '```', ''].join('\n'),
    )
    expect(getMarkdown(changed, 'mutators')).toContain(
      `: Short description of await-removal. ${change}\n`,
    )
  })

  it('keeps texts of the frontmatter in their places', () => {
    let entry = createEntry(plugin, 'await-removal', {
      example: { before: 'await save()', after: 'save()' },
    })
    let odd = getMarkdownPages({
      ...input,
      mutators: [
        {
          ...entry,
          entry: {
            data: {
              ...entry.entry.data,
              description: 'Removes <Await>.\n\n# Not a heading\n',
              shortDescription: 'Removes\n[await].\n',
              title: 'Remove ]',
            },
          },
        },
      ],
      description: 'Async mutators\nfor [Mootant]',
      siteName: 'Mootant [Example] Plugin',
    })

    expect(getMarkdown(odd, 'mutators')).toContain(
      '- [Remove \\]](https://example.mootant.org/mutators/await-removal.md): Removes \\[await\\]. `await save()` → `save()`\n',
    )
    expect(getMarkdown(odd, 'mutators/await-removal')).toMatch(
      /^# Remove \\\]\n{2}> Removes \\<Await>\. # Not a heading ?\n{2}```diff\n/u,
    )
    expect(getMarkdown(odd, 'index')).toMatch(
      /^# Mootant \\\[Example\\\] Plugin\n{2}> Async mutators for \\\[Mootant\\\]\n{2}```sh\n/u,
    )
  })

  it('writes the pages of a plugin with presets alone', () => {
    let presets = createPlugin(
      { recommended: { description: 'Low-noise mutators of Mootant.' } },
      [],
    )
    let markdown = getMarkdownPages({
      ...input,
      setup: getSetup(presets, { ...PACKAGE, private: true }),
      example: undefined,
      plugin: presets,
      mutators: [],
    })

    expect(markdown.map(page => page.path)).toStrictEqual([
      'index',
      'guide/getting-started',
      'community',
      'community/contributing',
      'community/changelog',
      '404',
    ])
    expect(getMarkdown(markdown, 'index')).toMatchInlineSnapshot(`
      "# Mootant Example Plugin

      > Async mutators for Mootant

      \`\`\`sh
      npm install -D mootant
      \`\`\`

      The plugin \`@mootant/plugin-example\` is a private package: add it from its repository or workspace, not from npm.

      - [Get Started](https://example.mootant.org/guide/getting-started.md)
      - [View on GitHub](https://github.com/mootantjs/plugin-example)

      Register the plugin in \`mootant.config.ts\`:

      \`\`\`ts
      import { example } from '@mootant/plugin-example'
      import { defineConfig } from 'mootant'

      export default defineConfig({
        extends: [
          'recommended',
          'example/recommended',
        ],
        plugins: {
          example,
        },
      })
      \`\`\`

      ## Presets

      A preset is a ready set of mutators and settings. Add one to \`extends\` after Mootant’s own preset, which turns on the mutators of Mootant.

      | Preset | Description | Extends |
      | --- | --- | --- |
      | \`example/recommended\` | Low-noise mutators of Mootant. | None |

      ## Documentation

      ### Guide

      - [Getting started](https://example.mootant.org/guide/getting-started.md): Install the plugin, add it to the configuration and run mutation testing.

      ### Community

      - [Community](https://example.mootant.org/community.md): Contribute to the plugin and follow its releases.
      - [Contributing](https://example.mootant.org/community/contributing.md): Help improve the plugin: report issues, suggest mutators and contribute code.
      - [Changelog](https://example.mootant.org/community/changelog.md): Follow the releases of the plugin: new mutators, bug fixes and breaking changes.
      "
    `)
  })

  it('gives a mutator named index a page next to the list', () => {
    let array = createPlugin({}, ['index'])
    let markdown = getMarkdownPages({
      ...input,
      mutators: [
        createEntry(array, 'index', {
          example: { before: 'list[0]', after: 'list[1]' },
        }),
      ],
      plugin: array,
    })

    expect(getMarkdown(markdown, 'mutators')).toContain(
      '- [index](https://example.mootant.org/mutators/index.md): ',
    )
    expect(getMarkdown(markdown, 'mutators/index')).toMatch(/^# index\n/u)
    expect(getMarkdown(markdown, 'index')).toMatch(/^# Mootant /u)
  })

  it('lists the community pages as the cards of their index do', () => {
    expect(getMarkdown(pages, 'community')).toBe(
      [
        '# Community',
        '',
        'Contribute to the plugin and follow its releases.',
        '',
        '- [Contributing](https://example.mootant.org/community/contributing.md): Help improve the plugin: report issues, suggest mutators and contribute code.',
        '- [Changelog](https://example.mootant.org/community/changelog.md): Follow the releases of the plugin: new mutators, bug fixes and breaking changes.',
        '',
      ].join('\n'),
    )
  })

  it('writes the files of the project under the titles of their pages', () => {
    expect(getMarkdown(pages, 'community/contributing')).toBe(
      [
        '# Contributing',
        '',
        'Report bugs in [the issues](https://github.com/mootantjs/plugin-example/issues).',
        '',
        '## Development',
        '',
        'Run `pnpm test`.',
        '',
      ].join('\n'),
    )
    expect(getMarkdown(pages, 'community/changelog')).toBe(
      [
        '# Changelog',
        '',
        '## v1.0.0',
        '',
        '- Add [await-removal](https://example.mootant.org/mutators/await-removal.md)',
        '',
      ].join('\n'),
    )
  })

  it('points the missing page to the home page and llms.txt', () => {
    expect(getMarkdown(pages, '404')).toBe(
      [
        '# Page not found',
        '',
        'Back to [Home](https://example.mootant.org/index.md). [llms.txt](https://example.mootant.org/llms.txt) lists every page.',
        '',
      ].join('\n'),
    )
  })

  it('writes relative links and leaves out what the project does not have', () => {
    let timers = createPlugin({}, ['timer-removal'])
    let timer = createEntry(timers, 'timer-removal', {
      example: { before: 'setTimeout(save, 1000)', after: '' },
    })
    let minimal = getMarkdownPages({
      ...input,
      setup: getSetup(timers, { ...PACKAGE, name: 'mootant-plugin-timers' }),
      description: 'Timer mutators for Mootant',
      siteName: 'Mootant Timers Plugin',
      title: 'Timers Plugin',
      contributing: null,
      mutators: [timer],
      repository: null,
      changelog: null,
      example: timer,
      plugin: timers,
      base: '/docs/',
      site: null,
    })

    expect(minimal.map(page => page.path)).toStrictEqual([
      'index',
      'guide/getting-started',
      'mutators',
      'mutators/timer-removal',
      '404',
    ])
    expect(
      minimal
        .filter(page => page.path !== 'guide/getting-started')
        .map(page => page.markdown),
    ).toStrictEqual([
      [
        '# Mootant Timers Plugin',
        '',
        '> Timer mutators for Mootant',
        '',
        '```sh',
        'npm install -D mootant mootant-plugin-timers',
        '```',
        '',
        '- [Get Started](/docs/guide/getting-started.md)',
        '',
        'Register the plugin in `mootant.config.ts`:',
        '',
        '```ts',
        "import { example } from 'mootant-plugin-timers'",
        "import { defineConfig } from 'mootant'",
        '',
        'export default defineConfig({',
        '  mutators: {',
        "    'example/timer-removal': 'on',",
        '  },',
        '  plugins: {',
        '    example,',
        '  },',
        '})',
        '```',
        '',
        '## Mutators',
        '',
        '- [timer-removal](/docs/mutators/timer-removal.md): Short description of timer-removal. `setTimeout(save, 1000)` is removed',
        '',
        '## Documentation',
        '',
        '### Guide',
        '',
        '- [Getting started](/docs/guide/getting-started.md): Install the plugin, turn on its mutators and run mutation testing.',
        '',
        '### Mutators',
        '',
        '- [Mutators](/docs/mutators.md): Every mutator of the plugin with an example of the change it makes.',
        '- [timer-removal](/docs/mutators/timer-removal.md): Short description of timer-removal.',
        '',
      ].join('\n'),
      [
        '# Mutators',
        '',
        'Each mutator makes one kind of change to your code. Its page shows the changes and a test that catches them.',
        '',
        '- [timer-removal](/docs/mutators/timer-removal.md): Short description of timer-removal. `setTimeout(save, 1000)` is removed',
        '',
      ].join('\n'),
      [
        '# timer-removal',
        '',
        '> Description of timer-removal. Tests catch it.',
        '',
        '```diff',
        '- setTimeout(save, 1000)',
        '```',
        '',
        '- Id: `example/timer-removal`',
        '',
      ].join('\n'),
      [
        '# Page not found',
        '',
        'Back to [Home](/docs/index.md). [llms.txt](/docs/llms.txt) lists every page.',
        '',
      ].join('\n'),
    ])
    expect(getMarkdown(minimal, 'guide/getting-started')).toContain(
      '[`example/timer-removal`](/docs/mutators/timer-removal.md)',
    )
  })

  it('writes the community pages of the files the project has', () => {
    let changelogOnly = getMarkdownPages({
      ...input,
      changelog: '# Changelog\n',
      contributing: null,
    })

    expect(changelogOnly.map(page => page.path)).toContain(
      'community/changelog',
    )
    expect(changelogOnly.map(page => page.path)).not.toContain(
      'community/contributing',
    )
    expect(getMarkdown(changelogOnly, 'community')).toBe(
      [
        '# Community',
        '',
        'Follow the releases of the plugin.',
        '',
        '- [Changelog](https://example.mootant.org/community/changelog.md): Follow the releases of the plugin: new mutators, bug fixes and breaking changes.',
        '',
      ].join('\n'),
    )
    expect(getMarkdown(changelogOnly, 'community/changelog')).toBe(
      '# Changelog\n',
    )
  })
})
