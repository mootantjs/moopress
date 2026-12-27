import { describe, expect, it } from 'vitest'

import type {
  GettingStarted,
  GuideSection,
} from '../../../app/utils/get-getting-started'
import type { MutatorEntry } from '../../../app/utils/get-site-pages'
import type { PluginData } from '../../../app/utils/get-plugin'

import {
  getSectionMarkdown,
  getGettingStarted,
} from '../../../app/utils/get-getting-started'
import { getExampleMutator } from '../../../app/utils/get-example-mutator'
import { getPlugin } from '../../../app/utils/get-plugin'
import { getSetup } from '../../../app/utils/get-setup'

/**
 * Data that `getGettingStarted` takes.
 */
type Input = Parameters<typeof getGettingStarted>[0]

/**
 * Package of the plugin on npm.
 */
const PACKAGE = { name: '@mootant/plugin-example', private: false }

/**
 * Pairs every mutator of a plugin with the entry of its page.
 *
 * @param plugin - Plugin with the mutators.
 * @param page - Frontmatter of the pages.
 * @param page.shortDescription - Sentence for lists, the same for each mutator.
 * @param page.code - Code before the change by the name of the mutator.
 * @returns Mutators with their pages.
 */
function createEntries(
  plugin: PluginData,
  {
    shortDescription = 'Removes await before a call.',
    code = {},
  }: { code?: Record<string, string>; shortDescription?: string } = {},
): MutatorEntry[] {
  return plugin.mutators.map(mutator => ({
    entry: {
      data: {
        example: {
          before: code[mutator.name] ?? 'await saveUser(user)',
          after: 'saveUser(user)',
        },
        description: `${shortDescription} Tests catch it.`,
        title: mutator.name,
        shortDescription,
      },
    },
    mutator,
  }))
}

/**
 * Writes Getting started of a plugin with its setup, as the pages do.
 *
 * @param plugin - Plugin of the page.
 * @param fields - Data that differs from a plugin with no peer dependencies but
 *   Mootant, at the root of a site with an unknown address.
 * @returns The page.
 */
function createGuide(
  plugin: PluginData,
  fields: Partial<Input> = {},
): GettingStarted {
  let { setup = getSetup(plugin, PACKAGE), mutators = createEntries(plugin) } =
    fields
  return getGettingStarted({
    example: getExampleMutator(mutators, {
      configFile: 'moopress.config.ts',
      featuredMutator: null,
      preset: setup.preset,
    }),
    package: { peerDependencies: { mootant: '^0.5.0' }, optionalPeers: [] },
    title: 'Example Plugin',
    site: null,
    base: '/',
    mutators,
    plugin,
    setup,
    ...fields,
  })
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
 * Finds a section of the page by the id of its heading.
 *
 * @param guide - The page.
 * @param id - Id of the heading of the section.
 * @returns Section with the heading, which the test knows the page has.
 */
function getSection(guide: GettingStarted, id: string): GuideSection {
  return guide.sections.find(section => section.id === id)!
}

/**
 * Plugin with the presets `strict`, which extends `recommended`, `recommended`
 * and `empty`.
 */
let pluginWithPresets = createPlugin(
  {
    strict: {
      description: 'Every mutator of the plugin.',
      mutators: { './catch-removal': 'on' },
      extends: ['./recommended'],
    },
    recommended: {
      mutators: { './await-removal': 'on' },
      description: 'Low-noise mutators.',
    },
    empty: {},
  },
  ['await-removal', 'catch-removal'],
)

describe('getGettingStarted', () => {
  it('writes every section for a plugin with presets', () => {
    let guide = createGuide(pluginWithPresets, {
      site: 'https://example.mootant.org/',
    })

    expect(
      guide.sections.map(({ title, step, id }) => [id, title, step]),
    ).toStrictEqual([
      ['install', 'Install', true],
      ['configure', 'Configure', true],
      ['run', 'Run', true],
      ['presets', 'Presets', false],
      ['mutators', 'Mutators', false],
      ['turn-off-a-mutator', 'Turn off a mutator', false],
    ])
    expect(guide.markdown).toMatchInlineSnapshot(`
      "# Getting started

      Example Plugin adds 2 mutators to [Mootant](https://mootant.org), mutation testing for JavaScript and TypeScript. Install it, register it in \`mootant.config.ts\` and run Mootant.

      ## Install

      Add Mootant and the plugin to the development dependencies of your project:

      \`\`\`sh
      npm install -D mootant @mootant/plugin-example
      \`\`\`

      ## Configure

      Register the plugin in \`mootant.config.ts\` and add \`example/recommended\` to \`extends\` after Mootant’s own preset:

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

      The key in \`plugins\` is the namespace of the plugin: the ids of its mutators and presets start with \`example/\`.

      ## Run

      Point Mootant at the source directories of your project, such as \`src\`:

      \`\`\`sh
      npx mootant run src
      \`\`\`

      Each mutant in the report names the mutator that made it, such as \`example/await-removal\`. The [guide of Mootant](https://mootant.org/guide/getting-started) explains the report and how to fix the mutants that survive.

      ## Presets

      A preset turns on a set of the mutators. Add one to \`extends\` after Mootant’s own preset, which turns on the mutators of Mootant.

      | Preset | Description | Extends | Mutators |
      | --- | --- | --- | --- |
      | \`example/strict\` | Every mutator of the plugin. | \`example/recommended\` | 2 of 2 |
      | \`example/recommended\` | Low-noise mutators. | None | 1 of 2 |
      | \`example/empty\` |  | None | 0 of 2 |

      ## Mutators

      Each mutator makes one kind of change to your code. Its page shows the changes and a test that catches them.

      | Mutator | Description | Presets |
      | --- | --- | --- |
      | [\`example/await-removal\`](https://example.mootant.org/mutators/await-removal.md) | Removes await before a call. | \`example/strict\`, \`example/recommended\` |
      | [\`example/catch-removal\`](https://example.mootant.org/mutators/catch-removal.md) | Removes await before a call. | \`example/strict\` |

      ## Turn off a mutator

      Set a mutator to \`'off'\` in \`mutators\` to turn it off, also when a preset turns it on:

      \`\`\`ts
      import { example } from '@mootant/plugin-example'
      import { defineConfig } from 'mootant'

      export default defineConfig({
        extends: [
          'recommended',
          'example/recommended',
        ],
        mutators: {
          'example/await-removal': 'off',
        },
        plugins: {
          example,
        },
      })
      \`\`\`

      To skip the mutants of one line instead, put an ignore comment with the id above the line and the reason after a colon:

      \`\`\`ts
      // mootant-ignore-next-line example/await-removal: reason
      await saveUser(user)
      \`\`\`

      [Ignore mutants](https://mootant.org/mutators#ignore-mutants) lists the other forms of the comment.
      "
    `)
  })

  it('splits the page into the sections the search finds', () => {
    let plugin = createPlugin(
      { recommended: { mutators: { './await-removal': 'on' } } },
      ['await-removal'],
    )
    let guide = createGuide(plugin, {
      mutators: createEntries(plugin, {
        shortDescription: 'Swaps `a || b` for `a && b`.',
      }),
    })

    expect(guide.searchSections).toMatchInlineSnapshot(`
      [
        {
          "headings": [],
          "id": "",
          "text": "Example Plugin adds 1 mutator to Mootant, mutation testing for JavaScript and TypeScript. Install it, register it in mootant.config.ts and run Mootant.",
        },
        {
          "headings": [
            "Install",
          ],
          "id": "install",
          "text": "Add Mootant and the plugin to the development dependencies of your project: npm install -D mootant @mootant/plugin-example",
        },
        {
          "headings": [
            "Configure",
          ],
          "id": "configure",
          "text": "Register the plugin in mootant.config.ts and add example/recommended to extends after Mootant’s own preset: import { example } from '@mootant/plugin-example' import { defineConfig } from 'mootant' export default defineConfig({ extends: [ 'recommended', 'example/recommended', ], plugins: { example, }, }) The key in plugins is the namespace of the plugin: the ids of its mutators and presets start with example/.",
        },
        {
          "headings": [
            "Run",
          ],
          "id": "run",
          "text": "Point Mootant at the source directories of your project, such as src: npx mootant run src Each mutant in the report names the mutator that made it, such as example/await-removal. The guide of Mootant explains the report and how to fix the mutants that survive.",
        },
        {
          "headings": [
            "Presets",
          ],
          "id": "presets",
          "text": "A preset turns on a set of the mutators. Add one to extends after Mootant’s own preset, which turns on the mutators of Mootant. Preset Description Extends Mutators example/recommended None 1 of 1",
        },
        {
          "headings": [
            "Mutators",
          ],
          "id": "mutators",
          "text": "Each mutator makes one kind of change to your code. Its page shows the changes and a test that catches them. Mutator Description Presets example/await-removal Swaps \`a || b\` for \`a && b\`. example/recommended",
        },
        {
          "headings": [
            "Turn off a mutator",
          ],
          "id": "turn-off-a-mutator",
          "text": "Set a mutator to 'off' in mutators to turn it off, also when a preset turns it on: import { example } from '@mootant/plugin-example' import { defineConfig } from 'mootant' export default defineConfig({ extends: [ 'recommended', 'example/recommended', ], mutators: { 'example/await-removal': 'off', }, plugins: { example, }, }) To skip the mutants of one line instead, put an ignore comment with the id above the line and the reason after a colon: // mootant-ignore-next-line example/await-removal: reason await saveUser(user) Ignore mutants lists the other forms of the comment.",
        },
      ]
    `)
  })

  it('gives the HTML page the parts of the Markdown version', () => {
    let guide = createGuide(pluginWithPresets, {
      site: 'https://example.mootant.org/react/',
      base: '/react/',
    })

    expect(guide.lead).toStrictEqual([
      { value: 'Example Plugin adds 2 mutators to ', type: 'text' },
      {
        content: [{ value: 'Mootant', type: 'text' }],
        markdownUrl: 'https://mootant.org',
        url: 'https://mootant.org',
        type: 'link',
      },
      {
        value:
          ', mutation testing for JavaScript and TypeScript. Install it, register it in ',
        type: 'text',
      },
      { value: 'mootant.config.ts', type: 'code' },
      { value: ' and run Mootant.', type: 'text' },
    ])
    expect(guide.markdown).toMatch(
      /^# Getting started\n{2}Example Plugin adds 2 mutators to \[Mootant\]\(https:\/\/mootant\.org\), mutation testing /u,
    )
    expect(getSection(guide, 'install').blocks[1]).toStrictEqual({
      command: 'npm install -D mootant @mootant/plugin-example',
      event: 'install command: copied',
      type: 'command',
    })
    expect(getSection(guide, 'configure').blocks[1]).toMatchObject({
      event: 'config: copied',
      language: 'ts',
      type: 'code',
    })
    expect(getSection(guide, 'run').blocks[1]).toStrictEqual({
      command: 'npx mootant run src',
      event: 'run command: copied',
      type: 'command',
    })
    expect(getSection(guide, 'mutators').blocks[1]).toMatchObject({
      rows: [
        [
          [
            {
              markdownUrl:
                'https://example.mootant.org/react/mutators/await-removal.md',
              content: [{ value: 'example/await-removal', type: 'code' }],
              url: '/react/mutators/await-removal',
              type: 'link',
            },
          ],
          [{ value: 'Removes await before a call.', type: 'text' }],
          [
            { value: 'example/strict', type: 'code' },
            { type: 'text', value: ', ' },
            { value: 'example/recommended', type: 'code' },
          ],
        ],
        [
          [{ url: '/react/mutators/catch-removal' }],
          [{ value: 'Removes await before a call.', type: 'text' }],
          [{ value: 'example/strict', type: 'code' }],
        ],
      ],
      header: ['Mutator', 'Description', 'Presets'],
      type: 'table',
    })
    expect(getSection(guide, 'turn-off-a-mutator').blocks[1]).toMatchObject({
      event: 'code block: copied',
      language: 'ts',
      type: 'code',
    })
  })

  it('turns the mutators on one by one for a plugin without presets', () => {
    let plugin = createPlugin({}, ['timer-delay'])
    let guide = createGuide(plugin, {
      setup: getSetup(plugin, { ...PACKAGE, name: 'mootant-plugin-timers' }),
      title: 'Timers Plugin',
      base: '/docs/',
    })

    expect(guide.sections.map(section => section.id)).toStrictEqual([
      'install',
      'configure',
      'run',
      'mutators',
      'turn-off-a-mutator',
    ])
    expect(guide.markdown).toMatchInlineSnapshot(`
      "# Getting started

      Timers Plugin adds 1 mutator to [Mootant](https://mootant.org), mutation testing for JavaScript and TypeScript. Install it, register it in \`mootant.config.ts\` and run Mootant.

      ## Install

      Add Mootant and the plugin to the development dependencies of your project:

      \`\`\`sh
      npm install -D mootant mootant-plugin-timers
      \`\`\`

      ## Configure

      Register the plugin in \`mootant.config.ts\` and turn its mutators on:

      \`\`\`ts
      import { example } from 'mootant-plugin-timers'
      import { defineConfig } from 'mootant'

      export default defineConfig({
        mutators: {
          'example/timer-delay': 'on',
        },
        plugins: {
          example,
        },
      })
      \`\`\`

      The key in \`plugins\` is the namespace of the plugin: the ids of its mutators start with \`example/\`.

      ## Run

      Point Mootant at the source directories of your project, such as \`src\`:

      \`\`\`sh
      npx mootant run src
      \`\`\`

      Each mutant in the report names the mutator that made it, such as \`example/timer-delay\`. The [guide of Mootant](https://mootant.org/guide/getting-started) explains the report and how to fix the mutants that survive.

      ## Mutators

      Each mutator makes one kind of change to your code. Its page shows the changes and a test that catches them.

      | Mutator | Description |
      | --- | --- |
      | [\`example/timer-delay\`](/docs/mutators/timer-delay.md) | Removes await before a call. |

      ## Turn off a mutator

      Set a mutator to \`'off'\` in \`mutators\` to turn it off:

      \`\`\`ts
      import { example } from 'mootant-plugin-timers'
      import { defineConfig } from 'mootant'

      export default defineConfig({
        mutators: {
          'example/timer-delay': 'off',
        },
        plugins: {
          example,
        },
      })
      \`\`\`

      To skip the mutants of one line instead, put an ignore comment with the id above the line and the reason after a colon:

      \`\`\`ts
      // mootant-ignore-next-line example/timer-delay: reason
      await saveUser(user)
      \`\`\`

      [Ignore mutants](https://mootant.org/mutators#ignore-mutants) lists the other forms of the comment.
      "
    `)
  })

  it('names the peer dependencies the project must already have', () => {
    let guide = createGuide(pluginWithPresets, {
      package: {
        peerDependencies: {
          'react-dom': '^18.0.0 || ^19.0.0',
          react: '^18.0.0 || ^19.0.0',
          '@types/react': '*',
          mootant: '^0.5.0',
          eslint: '^10.0.0',
        },
        optionalPeers: ['@types/react'],
      },
    })
    let install = getSection(guide, 'install')

    expect(install.blocks[2]).toStrictEqual({
      parts: [
        {
          value: 'Install the plugin in a project that already has ',
          type: 'text',
        },
        { value: 'react-dom@^18.0.0 || ^19.0.0', type: 'code' },
        { type: 'text', value: ', ' },
        { value: 'react@^18.0.0 || ^19.0.0', type: 'code' },
        { value: ' and ', type: 'text' },
        { value: 'eslint@^10.0.0', type: 'code' },
        { type: 'text', value: '.' },
      ],
      type: 'paragraph',
    })
    expect(guide.markdown).toContain(
      [
        '```',
        '',
        'Install the plugin in a project that already has `react-dom@^18.0.0 || ^19.0.0`, `react@^18.0.0 || ^19.0.0` and `eslint@^10.0.0`.',
        '',
        '## Configure',
      ].join('\n'),
    )
    expect(guide.searchSections[1]!.text).toBe(
      'Add Mootant and the plugin to the development dependencies of your project: npm install -D mootant @mootant/plugin-example Install the plugin in a project that already has react-dom@^18.0.0 || ^19.0.0, react@^18.0.0 || ^19.0.0 and eslint@^10.0.0.',
    )
  })

  it.each([
    ['^3.5.0 || ^4.0.0', 'vue@^3.5.0 || ^4.0.0'],
    ['>= 3', 'vue@>= 3'],
    [' ~3.5', 'vue@~3.5'],
    ['3.x', 'vue@3.x'],
    ['v3.5.0', 'vue@v3.5.0'],
    ['*', 'vue'],
    ['', 'vue'],
    ['latest', 'vue'],
    ['catalog:', 'vue'],
    ['workspace:^', 'vue'],
  ])('shows a peer dependency with the version %j as %s', (range, shown) => {
    let guide = createGuide(pluginWithPresets, {
      package: { peerDependencies: { vue: range }, optionalPeers: [] },
    })

    expect(guide.markdown).toContain(
      `Install the plugin in a project that already has \`${shown}\`.`,
    )
  })

  it('tells where a private plugin comes from instead of installing it', () => {
    let guide = createGuide(pluginWithPresets, {
      package: { peerDependencies: { react: '^19.0.0' }, optionalPeers: [] },
      setup: getSetup(pluginWithPresets, { ...PACKAGE, private: true }),
    })

    expect(getSectionMarkdown(getSection(guide, 'install'))).toBe(
      [
        'Add Mootant to the development dependencies of your project:',
        '',
        '```sh',
        'npm install -D mootant',
        '```',
        '',
        'The plugin `@mootant/plugin-example` is a private package: add it from its repository or workspace, not from npm.',
        '',
        'Install the plugin in a project that already has `react@^19.0.0`.',
      ].join('\n'),
    )
  })

  it('leaves the peer dependencies out when Mootant is the only one', () => {
    let guide = createGuide(pluginWithPresets, {
      package: {
        peerDependencies: { mootant: '^0.5.0', react: '^19.0.0' },
        optionalPeers: ['react'],
      },
    })

    expect(getSection(guide, 'install').blocks).toHaveLength(2)
    expect(guide.markdown).not.toContain('already has')
  })

  it('turns the mutators on when the presets need another plugin', () => {
    let plugin = createPlugin(
      {
        recommended: {
          mutators: { './memo-dependencies': 'on' },
          extends: ['react/recommended'],
        },
      },
      ['memo-dependencies'],
    )
    let guide = createGuide(plugin)

    expect(guide.markdown).toContain(
      [
        'Register the plugin in `mootant.config.ts` and turn its mutators on:',
        '',
        '```ts',
        "import { example } from '@mootant/plugin-example'",
        "import { defineConfig } from 'mootant'",
        '',
        'export default defineConfig({',
        '  mutators: {',
        "    'example/memo-dependencies': 'on',",
        '  },',
        '  plugins: {',
        '    example,',
        '  },',
        '})',
        '```',
      ].join('\n'),
    )
    expect(guide.markdown).toContain(
      [
        'A preset turns on a set of the mutators. Add one to `extends` after Mootant’s own preset, which turns on the mutators of Mootant.',
        '',
        'A preset that extends a preset of another plugin, such as `react/recommended`, also needs that plugin in `plugins`.',
        '',
        '| Preset | Description | Extends | Mutators |',
        '| --- | --- | --- | --- |',
        '| `example/recommended` |  | `react/recommended` | 1 of 1 |',
      ].join('\n'),
    )
    expect(guide.markdown).toContain(
      "Set a mutator to `'off'` in `mutators` to turn it off:",
    )
  })

  it('says that presets with mutators of another plugin need it too', () => {
    let plugin = createPlugin(
      {
        recommended: {
          mutators: { 'jest/fake-timers': 'off', './timer-delay': 'on' },
        },
        broken: { mutators: { './missing': 'on' } },
      },
      ['timer-delay'],
    )
    let guide = createGuide(plugin)

    expect(guide.markdown).toContain(
      'Register the plugin in `mootant.config.ts` and turn its mutators on:',
    )
    expect(guide.markdown).toContain(
      [
        'A preset that sets a mutator of another plugin, such as `jest/fake-timers`, also needs that plugin in `plugins`.',
        '',
        '| Preset | Description | Extends | Mutators |',
      ].join('\n'),
    )
    expect(guide.markdown).not.toContain('example/missing')
  })

  it('describes a plugin with presets alone', () => {
    let plugin = createPlugin(
      {
        recommended: { description: 'Quiet | careful.', extends: ['strict'] },
        strict: { extends: ['./recommended'] },
      },
      [],
    )
    let guide = createGuide(plugin, { title: 'Presets Plugin', mutators: [] })

    expect(guide.sections.map(section => section.id)).toStrictEqual([
      'install',
      'configure',
      'run',
      'presets',
    ])
    expect(guide.markdown).toMatchInlineSnapshot(`
      "# Getting started

      Presets Plugin adds 2 presets to [Mootant](https://mootant.org), mutation testing for JavaScript and TypeScript. Install it, register it in \`mootant.config.ts\` and run Mootant.

      ## Install

      Add Mootant and the plugin to the development dependencies of your project:

      \`\`\`sh
      npm install -D mootant @mootant/plugin-example
      \`\`\`

      ## Configure

      Register the plugin in \`mootant.config.ts\` and add \`example/recommended\` to \`extends\` after Mootant’s own preset:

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

      The key in \`plugins\` is the namespace of the plugin: the ids of its presets start with \`example/\`.

      ## Run

      Point Mootant at the source directories of your project, such as \`src\`:

      \`\`\`sh
      npx mootant run src
      \`\`\`

      Each mutant in the report names the mutator that made it. The [guide of Mootant](https://mootant.org/guide/getting-started) explains the report and how to fix the mutants that survive.

      ## Presets

      A preset is a ready set of mutators and settings. Add one to \`extends\` after Mootant’s own preset, which turns on the mutators of Mootant.

      | Preset | Description | Extends |
      | --- | --- | --- |
      | \`example/recommended\` | Quiet \\| careful. | \`strict\` |
      | \`example/strict\` |  | \`example/recommended\` |
      "
    `)
  })

  it('counts a single preset', () => {
    let plugin = createPlugin({ recommended: {} }, [])

    expect(createGuide(plugin).markdown).toMatch(
      /\n{2}Example Plugin adds 1 preset to /u,
    )
  })

  it('registers presets that need another plugin without turning them on', () => {
    let plugin = createPlugin({ strict: { extends: ['react/strict'] } }, [])
    let guide = createGuide(plugin)

    expect(getSectionMarkdown(getSection(guide, 'configure'))).toBe(
      [
        'Register the plugin in `mootant.config.ts`:',
        '',
        '```ts',
        "import { example } from '@mootant/plugin-example'",
        "import { defineConfig } from 'mootant'",
        '',
        'export default defineConfig({',
        '  plugins: {',
        '    example,',
        '  },',
        '})',
        '```',
        '',
        'The key in `plugins` is the namespace of the plugin: the ids of its presets start with `example/`.',
      ].join('\n'),
    )
  })

  it('keeps texts of the plugin in their cells', () => {
    let plugin = createPlugin(
      {
        recommended: {
          description: 'Quiet | careful [beta]\nfor `a || b`.\n',
          mutators: { './swap': 'on' },
        },
      },
      ['swap'],
    )
    let guide = createGuide(plugin, {
      mutators: createEntries(plugin, {
        shortDescription: 'Swaps a | b\n\nfor <b>.\n',
      }),
    })

    expect(guide.markdown).toContain(
      '\n| `example/recommended` | Quiet \\| careful \\[beta\\] for `a \\|\\| b`. | None | 1 of 1 |\n',
    )
    expect(guide.markdown).toContain(
      '\n| [`example/swap`](/mutators/swap.md) | Swaps a \\| b for \\<b>. | `example/recommended` |\n',
    )
  })

  it('turns off a mutator whose example takes a comment with slashes', () => {
    let plugin = createPlugin(
      {
        recommended: {
          mutators: {
            './children-slot': 'on',
            './effect-body': 'on',
            './key-index': 'on',
            './handler': 'on',
            './badge': 'on',
          },
        },
      },
      [
        'badge',
        'children-slot',
        'context',
        'effect-body',
        'handler',
        'key-index',
      ],
    )
    let mutators = createEntries(plugin, {
      code: {
        'key-index': ' items.map(item => <Row key={item.id} />)\n',
        'effect-body': 'useEffect(() => {\n  connect()\n})',
        'children-slot': '  <div>{children}</div>',
        badge: '{count > 0 && <Badge />}',
        context: 'useContext(Theme)',
        handler: '',
      },
    })
    let guide = createGuide(plugin, { example: mutators[0], mutators })
    let section = getSection(guide, 'turn-off-a-mutator')

    expect(section.blocks[1]).toMatchObject({
      code: expect.stringContaining("    'example/key-index': 'off',"),
    })
    expect(section.blocks[3]).toStrictEqual({
      code: '// mootant-ignore-next-line example/key-index: reason\nitems.map(item => <Row key={item.id} />)',
      event: 'code block: copied',
      language: 'tsx',
      type: 'code',
    })
    expect(guide.markdown).toContain(
      '```tsx\n// mootant-ignore-next-line example/key-index: reason\n',
    )
    expect(getSectionMarkdown(getSection(guide, 'run'))).toContain(
      'such as `example/badge`.',
    )
  })

  it('names one example in every section when its code takes a comment', () => {
    let plugin = createPlugin({}, ['await-removal', 'catch-removal'])
    let mutators = createEntries(plugin, {
      code: { 'catch-removal': 'save().catch(log)' },
    })
    let guide = createGuide(plugin, { example: mutators[1], mutators })

    expect(getSectionMarkdown(getSection(guide, 'run'))).toContain(
      'such as `example/catch-removal`.',
    )
    expect(getSection(guide, 'turn-off-a-mutator').blocks[3]).toMatchObject({
      code: '// mootant-ignore-next-line example/catch-removal: reason\nsave().catch(log)',
    })
  })

  it.each([
    ['markup', '<div>{children}</div>'],
    ['several lines', 'useEffect(() => {\n  connect()\n})'],
  ])(
    'shows the comment alone when every example of the preset is %s',
    (_, before) => {
      let plugin = createPlugin(
        { recommended: { mutators: { './children-slot': 'on' } } },
        ['children-slot', 'effect-body'],
      )
      let guide = createGuide(plugin, {
        mutators: createEntries(plugin, { code: { 'children-slot': before } }),
      })

      let section = getSection(guide, 'turn-off-a-mutator')
      let markdown = getSectionMarkdown(section)

      expect(section.blocks[3]).toMatchObject({
        code: '// mootant-ignore-next-line example/children-slot: reason',
        language: 'ts',
      })
      expect(markdown).toContain("    'example/children-slot': 'off',")
      expect(markdown.split('\n').slice(-7)).toStrictEqual([
        'To skip the mutants of one line instead, put an ignore comment with the id above the line and the reason after a colon:',
        '',
        '```ts',
        '// mootant-ignore-next-line example/children-slot: reason',
        '```',
        '',
        'Between JSX elements, write the comment in braces: `{/* mootant-ignore-next-line */}`. In a Svelte or Vue template, write an HTML comment: `<!-- mootant-ignore-next-line -->`. [Ignore mutants](https://mootant.org/mutators#ignore-mutants) lists every form of the comment.',
      ])
    },
  )

  it.each([
    ['return <b>{name}</b>', 'tsx'],
    ['return <Icon />', 'tsx'],
    ['return list<string>(a < b)', 'ts'],
  ])('names the language of the example %s', (before, language) => {
    let plugin = createPlugin({}, ['timer-delay'])
    let guide = createGuide(plugin, {
      mutators: createEntries(plugin, { code: { 'timer-delay': before } }),
    })

    expect(getSection(guide, 'turn-off-a-mutator').blocks[3]).toMatchObject({
      language,
    })
  })

  it('takes the example from the preset of the configuration', () => {
    let plugin = createPlugin(
      { recommended: { mutators: { './catch-removal': 'on' } } },
      ['await-removal', 'catch-removal'],
    )
    let guide = createGuide(plugin)

    expect(getSection(guide, 'run').blocks[2]).toMatchObject({
      parts: [
        { value: 'Each mutant in the report names the mutator that made it' },
        { value: ', such as ' },
        { value: 'example/catch-removal', type: 'code' },
        { value: '. The ' },
        { url: 'https://mootant.org/guide/getting-started' },
        {
          value:
            ' explains the report and how to fix the mutants that survive.',
        },
      ],
    })
    expect(guide.markdown).toContain(
      '// mootant-ignore-next-line example/catch-removal: reason\nawait saveUser(user)\n```',
    )
    expect(guide.markdown).toContain(
      '\n| [`example/await-removal`](/mutators/await-removal.md) | Removes await before a call. | None |\n',
    )
  })

  it('writes only the steps of a plugin without mutators and presets', () => {
    let guide = createGuide(createPlugin({}, []))

    expect(guide.sections.map(section => section.id)).toStrictEqual([
      'install',
      'configure',
      'run',
    ])
    expect(guide.markdown).toContain(
      '\n\nExample Plugin is a plugin for [Mootant]',
    )
    expect(guide.markdown).toContain(
      'Each mutant in the report names the mutator that made it. The [guide of Mootant]',
    )
  })

  it('names a single mutator in the lead', () => {
    let plugin = createPlugin({}, ['timer-delay'])

    expect(createGuide(plugin).markdown).toMatch(
      /\n{2}Example Plugin adds 1 mutator to /u,
    )
  })
})

describe('getSectionMarkdown', () => {
  it('writes the blocks of a section as the Markdown version has them', () => {
    let guide = createGuide(pluginWithPresets, {
      package: {
        peerDependencies: { mootant: '^0.5.0', react: '^19.0.0' },
        optionalPeers: [],
      },
    })
    let install = getSectionMarkdown(getSection(guide, 'install'))

    expect(install).toBe(
      [
        'Add Mootant and the plugin to the development dependencies of your project:',
        '',
        '```sh',
        'npm install -D mootant @mootant/plugin-example',
        '```',
        '',
        'Install the plugin in a project that already has `react@^19.0.0`.',
      ].join('\n'),
    )
    expect(guide.markdown).toContain(`## Install\n\n${install}\n\n## Configure`)
  })
})
