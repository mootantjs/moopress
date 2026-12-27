import { describe, expect, it } from 'vitest'

import type { MutatorEntry } from '../../../app/utils/get-site-pages'
import type { PluginData } from '../../../app/utils/get-plugin'

import { getGettingStarted } from '../../../app/utils/get-getting-started'
import { getSitePages } from '../../../app/utils/get-site-pages'
import { getLlmsText } from '../../../app/utils/get-llms-text'
import { getPlugin } from '../../../app/utils/get-plugin'
import { getSetup } from '../../../app/utils/get-setup'

/**
 * Reads a plugin as the site does.
 *
 * @param mutators - Mutators of the plugin by name.
 * @param presets - Presets of the plugin by name.
 * @returns The plugin with the namespace `example`.
 */
function createPlugin(
  mutators: Record<string, object>,
  presets: Record<string, object> = {},
): PluginData {
  return getPlugin(
    {
      example: {
        mutators: Object.fromEntries(
          Object.keys(mutators).map(name => [
            name,
            { meta: { description: '' } },
          ]),
        ),
        presets,
      },
    },
    { configFile: 'moopress.config.ts', namespace: null, export: null },
  )
}

/**
 * Pairs the mutator of a plugin with the entry of its page.
 *
 * @param plugin - Plugin with the mutator.
 * @returns Mutator with its page.
 */
function createEntries(plugin: PluginData): MutatorEntry[] {
  return plugin.mutators.map(mutator => ({
    entry: {
      data: {
        example: { before: 'await save()', after: 'save()' },
        description: 'Removes await. Tests catch it.',
        shortDescription: 'Removes await.',
        title: mutator.name,
      },
    },
    mutator,
  }))
}

/**
 * Package of the plugin on npm.
 */
const PACKAGE = { name: '@mootant/plugin-example', private: false }

describe('getLlmsText', () => {
  it('lists the Markdown of every page by section with absolute links', () => {
    let plugin = createPlugin({ 'await-removal': {} }, { recommended: {} })
    let mutators = createEntries(plugin)

    expect(
      getLlmsText({
        guide: getGettingStarted({
          package: {
            peerDependencies: { mootant: '^0.5.0', react: '^19.0.0' },
            optionalPeers: [],
          },
          site: 'https://example.mootant.org/',
          setup: getSetup(plugin, PACKAGE),
          title: 'Example Plugin',
          example: mutators[0],
          base: '/',
          mutators,
          plugin,
        }),
        pages: getSitePages({
          description: 'Async mutators for Mootant',
          title: 'Example Plugin',
          contributing: true,
          changelog: true,
          mutators,
        }),
        repository: 'https://github.com/mootantjs/plugin-example',
        description: 'Async mutators for Mootant',
        site: 'https://example.mootant.org/',
        siteName: 'Mootant Example Plugin',
        package: PACKAGE,
        base: '/',
      }),
    ).toBe(
      [
        '# Mootant Example Plugin',
        '',
        '> Async mutators for Mootant',
        '',
        'Add Mootant and the plugin to the development dependencies of your project:',
        '',
        '```sh',
        'npm install -D mootant @mootant/plugin-example',
        '```',
        '',
        'Install the plugin in a project that already has `react@^19.0.0`.',
        '',
        '## Guide',
        '',
        '- [Getting started](https://example.mootant.org/guide/getting-started.md): Install the plugin, turn on its mutators and run mutation testing.',
        '',
        '## Mutators',
        '',
        '- [Mutators](https://example.mootant.org/mutators.md): Every mutator of the plugin with an example of the change it makes.',
        '- [await-removal](https://example.mootant.org/mutators/await-removal.md): Removes await.',
        '',
        '## Community',
        '',
        '- [Community](https://example.mootant.org/community.md): Contribute to the plugin and follow its releases.',
        '- [Contributing](https://example.mootant.org/community/contributing.md): Help improve the plugin: report issues, suggest mutators and contribute code.',
        '- [Changelog](https://example.mootant.org/community/changelog.md): Follow the releases of the plugin: new mutators, bug fixes and breaking changes.',
        '',
        '## Optional',
        '',
        '- [Home page](https://example.mootant.org/index.md): Install command, configuration, mutators and presets of the plugin',
        '- [Mootant](https://mootant.org/llms.txt): Docs of Mootant, which runs the plugin',
        '- [GitHub repository](https://github.com/mootantjs/plugin-example): Source code, issues and releases',
        '- [npm package](https://www.npmjs.com/package/@mootant/plugin-example): Versions of the package',
        '',
      ].join('\n'),
    )
  })

  it('writes paths under the base and leaves out the links the plugin lacks', () => {
    let plugin = createPlugin({ 'timer-delay': {} })
    let mutators = createEntries(plugin)

    expect(
      getLlmsText({
        guide: getGettingStarted({
          setup: getSetup(plugin, {
            name: 'mootant-plugin-timers',
            private: true,
          }),
          package: {
            peerDependencies: { mootant: '^0.5.0' },
            optionalPeers: [],
          },
          title: 'Timers Plugin',
          example: mutators[0],
          base: '/docs/',
          site: null,
          mutators,
          plugin,
        }),
        pages: getSitePages({
          description: 'Timer mutators for Mootant',
          title: 'Timers Plugin',
          contributing: false,
          changelog: false,
          mutators,
        }),
        package: { name: 'mootant-plugin-timers', private: true },
        description: 'Timer mutators for Mootant',
        siteName: 'Mootant Timers Plugin',
        repository: null,
        base: '/docs/',
        site: null,
      }),
    ).toBe(
      [
        '# Mootant Timers Plugin',
        '',
        '> Timer mutators for Mootant',
        '',
        'Add Mootant to the development dependencies of your project:',
        '',
        '```sh',
        'npm install -D mootant',
        '```',
        '',
        'The plugin `mootant-plugin-timers` is a private package: add it from its repository or workspace, not from npm.',
        '',
        '## Guide',
        '',
        '- [Getting started](/docs/guide/getting-started.md): Install the plugin, turn on its mutators and run mutation testing.',
        '',
        '## Mutators',
        '',
        '- [Mutators](/docs/mutators.md): Every mutator of the plugin with an example of the change it makes.',
        '- [timer-delay](/docs/mutators/timer-delay.md): Removes await.',
        '',
        '## Optional',
        '',
        '- [Home page](/docs/index.md): Install command, configuration and mutators of the plugin',
        '- [Mootant](https://mootant.org/llms.txt): Docs of Mootant, which runs the plugin',
        '',
      ].join('\n'),
    )
  })

  it('describes a plugin with presets alone', () => {
    let plugin = createPlugin({}, { quiet: {} })
    let text = getLlmsText({
      guide: getGettingStarted({
        package: { peerDependencies: {}, optionalPeers: [] },
        setup: getSetup(plugin, PACKAGE),
        title: 'Presets Plugin',
        example: undefined,
        mutators: [],
        site: null,
        base: '/',
        plugin,
      }),
      pages: getSitePages({
        description: 'Presets for Mootant',
        title: 'Presets Plugin',
        contributing: false,
        changelog: false,
        mutators: [],
      }),
      description: 'Presets\nfor [Mootant]',
      siteName: 'Mootant [Presets]',
      repository: null,
      package: PACKAGE,
      site: null,
      base: '/',
    })

    expect(text).toMatch(
      /^# Mootant \\\[Presets\\\]\n{2}> Presets for \\\[Mootant\\\]\n{2}Add Mootant and the plugin /u,
    )
    expect(text.split('\n').slice(-10)).toStrictEqual([
      '## Guide',
      '',
      '- [Getting started](/guide/getting-started.md): Install the plugin, add it to the configuration and run mutation testing.',
      '',
      '## Optional',
      '',
      '- [Home page](/index.md): Install command, configuration and presets of the plugin',
      '- [Mootant](https://mootant.org/llms.txt): Docs of Mootant, which runs the plugin',
      '- [npm package](https://www.npmjs.com/package/@mootant/plugin-example): Versions of the package',
      '',
    ])
  })

  it('links the page of a mutator named index', () => {
    let plugin = createPlugin({ index: {} })
    let mutators = createEntries(plugin)

    expect(
      getLlmsText({
        guide: getGettingStarted({
          package: { peerDependencies: {}, optionalPeers: [] },
          setup: getSetup(plugin, PACKAGE),
          title: 'Array Plugin',
          example: mutators[0],
          site: null,
          base: '/',
          mutators,
          plugin,
        }),
        pages: getSitePages({
          description: 'Array mutators for Mootant',
          title: 'Array Plugin',
          contributing: false,
          changelog: false,
          mutators,
        }),
        description: 'Array mutators for Mootant',
        siteName: 'Mootant Array Plugin',
        repository: null,
        package: PACKAGE,
        site: null,
        base: '/',
      }),
    ).toContain('\n- [index](/mutators/index.md): Removes await.\n')
  })
})
