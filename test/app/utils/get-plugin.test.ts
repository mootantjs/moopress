import { describe, expect, it } from 'vitest'

import { getPlugin } from '../../../app/utils/get-plugin'

/**
 * Settings that leave the export and the namespace to the plugin.
 */
let auto = {
  configFile: 'moopress.config.mjs',
  namespace: null,
  export: null,
}

/**
 * Creates a mutator with a description.
 *
 * @param description - What the mutator does.
 * @returns Mutator object as a plugin exports it.
 */
function createMutator(description: string): Record<string, unknown> {
  return { meta: { description }, create: () => ({}) }
}

/**
 * Plugin like the example fixture: three mutators and two presets.
 */
let example = {
  presets: {
    strict: {
      description: 'Every mutator of the plugin.',
      mutators: { './catch-removal': 'on' },
      extends: ['./recommended'],
    },
    recommended: {
      mutators: { './promise-all': ['on', {}], './await-removal': 'on' },
      description: 'Low-noise mutators.',
    },
  },
  mutators: {
    'promise-all': createMutator('Changes Promise.all.'),
    'catch-removal': createMutator('Removes catch.'),
    'await-removal': createMutator('Removes await.'),
  },
}

describe('getPlugin', () => {
  it('reads the mutators and presets of a named export', () => {
    expect(getPlugin({ example }, auto)).toStrictEqual({
      presets: [
        {
          mutators: ['await-removal', 'catch-removal', 'promise-all'],
          description: 'Every mutator of the plugin.',
          extends: ['example/recommended'],
          id: 'example/strict',
          missingMutators: [],
          name: 'strict',
        },
        {
          mutators: ['await-removal', 'promise-all'],
          description: 'Low-noise mutators.',
          id: 'example/recommended',
          missingMutators: [],
          name: 'recommended',
          extends: [],
        },
      ],
      mutators: [
        {
          presets: ['strict', 'recommended'],
          id: 'example/await-removal',
          name: 'await-removal',
        },
        {
          id: 'example/catch-removal',
          name: 'catch-removal',
          presets: ['strict'],
        },
        {
          presets: ['strict', 'recommended'],
          id: 'example/promise-all',
          name: 'promise-all',
        },
      ],
      importName: 'example',
      exportName: 'example',
      namespace: 'example',
      isNested: false,
    })
  })

  it.each([
    [{ __esModule: true, default: example }, true],
    [{ __esModule: true, example }, false],
    [{ default: example }, false],
  ])('finds a plugin inside the default import: %o', (entry, isNested) => {
    expect(getPlugin(entry, { ...auto, namespace: 'example' }).isNested).toBe(
      isNested,
    )
  })

  it('names a default export after the namespace', () => {
    let plugin = getPlugin(
      { default: { mutators: {} } },
      { ...auto, namespace: 'react-native' },
    )

    expect(plugin).toStrictEqual({
      importName: 'reactNative',
      namespace: 'react-native',
      exportName: null,
      isNested: false,
      mutators: [],
      presets: [],
    })
  })

  it('takes the namespace from the configuration over the export', () => {
    expect(
      getPlugin({ example }, { ...auto, namespace: 'async' }),
    ).toMatchObject({
      importName: 'example',
      exportName: 'example',
      namespace: 'async',
    })
  })

  it('prefers the named export that the default export repeats', () => {
    let plugin = getPlugin(
      { default: example, version: '1.0.0', example },
      auto,
    )

    expect(plugin.exportName).toBe('example')
  })

  it('takes the export named in the configuration', () => {
    let other = { mutators: {} }

    expect(
      getPlugin({ default: other, example }, { ...auto, export: 'example' }),
    ).toMatchObject({ exportName: 'example', namespace: 'example' })
    expect(
      getPlugin(
        { default: other, example },
        { ...auto, namespace: 'other', export: 'default' },
      ),
    ).toMatchObject({ importName: 'other', exportName: null })
  })

  it('rejects a configured export that is not a plugin', () => {
    expect(() =>
      getPlugin({ version: '1.0.0', example }, { ...auto, export: 'version' }),
    ).toThrow(
      'The export version from plugin.export of moopress.config.mjs is not a Mootant plugin: an object with mutators.',
    )
  })

  it.each([
    { given: 'no exports', entry: {} },
    { given: 'mutators as an export', entry: { mutators: {} } },
    { entry: { default: { mutators: [] } }, given: 'mutators as a list' },
    { entry: { default: [{ mutators: {} }] }, given: 'a list of plugins' },
    { entry: { version: '1.0.0', default: null }, given: 'no objects' },
  ])('rejects an entry with $given', ({ entry }) => {
    expect(() => getPlugin(entry, auto)).toThrow(
      'The plugin entry exports no Mootant plugin: an object with mutators. Set plugin.entry in moopress.config.mjs.',
    )
  })

  it('rejects an entry with several plugins', () => {
    expect(() =>
      getPlugin({ default: { mutators: {} }, example }, auto),
    ).toThrow(
      'The plugin entry exports several plugins: default, example. Set plugin.export in moopress.config.mjs.',
    )
  })

  it.each([
    { entry: { default: example }, given: 'a default export' },
    { given: 'an export that is no name', entry: { examplePlugin: example } },
  ])('asks for the namespace of $given', ({ entry }) => {
    expect(() => getPlugin(entry, auto)).toThrow(
      'Cannot tell the namespace of the plugin from its package name or export. Set plugin.namespace in moopress.config.mjs.',
    )
  })

  it.each([
    { given: 'no mutator', mutator: null },
    { mutator: { create: () => ({}) }, given: 'no meta' },
    { given: 'meta as a list', mutator: { meta: [] } },
    { given: 'no description', mutator: { meta: {} } },
    {
      given: 'a description that is no text',
      mutator: { meta: { description: 1 } },
    },
  ])('rejects a mutator with $given', ({ mutator }) => {
    expect(() =>
      getPlugin({ example: { mutators: { broken: mutator } } }, auto),
    ).toThrow('The mutator example/broken has no meta.description.')
  })

  it.each([
    'TimerDelay',
    'timer_delay',
    'Timer-Delay',
    'timer--delay',
    '2-timers',
    'élan',
  ])('rejects the names that Mootant rejects, such as %s', name => {
    expect(() =>
      getPlugin(
        {
          example: {
            mutators: { [name]: createMutator('.'), delay: createMutator('.') },
          },
        },
        auto,
      ),
    ).toThrow(
      `Rename the mutator ${name} of the plugin: Mootant needs lowercase letters and digits joined by hyphens, starting with a letter, such as timer-delay.`,
    )
    expect(() =>
      getPlugin(
        { example: { presets: { recommended: {}, [name]: {} }, mutators: {} } },
        auto,
      ),
    ).toThrow(
      `Rename the preset ${name} of the plugin: Mootant needs lowercase letters and digits joined by hyphens, starting with a letter, such as recommended.`,
    )
  })

  it('reads only what a preset sets as the plugin expects', () => {
    let plugin = getPlugin(
      {
        example: {
          presets: {
            loose: {
              mutators: {
                './catch-removal': ['off'],
                './await-removal': 'warn',
                'string-literal': 'on',
                'other/mutator': 'on',
                './promise-all': [],
              },
              extends: ['recommended', './strict', 1, 'other/recommended'],
              description: 1,
            },
            strict: {
              mutators: { './await-removal': 'on', './catch-removal': 'on' },
              extends: './loose',
            },
            broken: ['./await-removal'],
            empty: {},
          },
          mutators: {
            'promise-all': createMutator('Changes Promise.all.'),
            'catch-removal': createMutator('Removes catch.'),
            'await-removal': createMutator('Removes await.'),
          },
        },
      },
      auto,
    )

    expect(plugin.presets).toStrictEqual([
      {
        extends: ['recommended', 'example/strict', 'other/recommended'],
        missingMutators: ['other/mutator'],
        mutators: ['await-removal'],
        id: 'example/loose',
        description: '',
        name: 'loose',
      },
      {
        mutators: ['await-removal', 'catch-removal'],
        id: 'example/strict',
        missingMutators: [],
        description: '',
        name: 'strict',
        extends: [],
      },
      {
        id: 'example/empty',
        missingMutators: [],
        description: '',
        name: 'empty',
        mutators: [],
        extends: [],
      },
    ])
    expect(plugin.mutators.map(mutator => mutator.presets)).toStrictEqual([
      ['loose', 'strict'],
      ['strict'],
      [],
    ])
  })

  it('resolves presets as Mootant does', () => {
    let plugin = getPlugin(
      {
        example: {
          presets: {
            full: {
              mutators: { 'example/catch-removal': 'on' },
              extends: ['example/both'],
            },
            both: {
              mutators: { './await-removal': 'on', './catch-removal': 'on' },
            },
            off: { mutators: { './catch-removal': 'off' } },
            earlier: { extends: ['./both', './off'] },
            later: { extends: ['./off', './both'] },
          },
          mutators: {
            'catch-removal': createMutator('Removes catch.'),
            'await-removal': createMutator('Removes await.'),
          },
        },
      },
      auto,
    )

    expect(
      Object.fromEntries(
        plugin.presets.map(({ mutators, name }) => [name, mutators]),
      ),
    ).toStrictEqual({
      later: ['await-removal', 'catch-removal'],
      full: ['await-removal', 'catch-removal'],
      both: ['await-removal', 'catch-removal'],
      earlier: ['await-removal'],
      off: [],
    })
    expect(
      plugin.presets.find(preset => preset.name === 'full')!.extends,
    ).toStrictEqual(['example/both'])
  })

  it('applies a preset again each time the chain of extends reaches it', () => {
    let plugin = getPlugin(
      {
        example: {
          presets: {
            left: {
              mutators: { './await-removal': 'off' },
              extends: ['./base'],
            },
            base: { mutators: { './await-removal': 'on' } },
            top: { extends: ['./left', './right'] },
            right: { extends: ['./base'] },
          },
          mutators: { 'await-removal': createMutator('Removes await.') },
        },
      },
      auto,
    )

    expect(
      Object.fromEntries(
        plugin.presets.map(({ mutators, name }) => [name, mutators]),
      ),
    ).toStrictEqual({
      right: ['await-removal'],
      base: ['await-removal'],
      top: ['await-removal'],
      left: [],
    })
  })

  it('tells the mutators the plugin has from those it lacks', () => {
    let plugin = getPlugin(
      {
        example: {
          presets: {
            recommended: {
              mutators: {
                'another/await-removal': 'off',
                'example/await-removal': 'on',
                'string-literal': 'off',
                './missing': 'on',
              },
              extends: ['recommended', 'other/recommended'],
            },
          },
          mutators: { 'await-removal': createMutator('Removes await.') },
        },
      },
      auto,
    )

    expect(plugin.presets[0]!.mutators).toStrictEqual(['await-removal'])
    expect(plugin.presets[0]!.missingMutators).toStrictEqual([
      'another/await-removal',
      'example/missing',
    ])
    expect(plugin.mutators[0]!.presets).toStrictEqual(['recommended'])
  })

  it('follows presets that extend each other in a cycle', () => {
    let plugin = getPlugin(
      {
        example: {
          presets: {
            first: {
              mutators: { './await-removal': 'on' },
              extends: ['./second', './missing'],
            },
            second: {
              mutators: { './catch-removal': 'on' },
              extends: ['./first'],
            },
          },
          mutators: {
            'catch-removal': createMutator('Removes catch.'),
            'await-removal': createMutator('Removes await.'),
          },
        },
      },
      auto,
    )

    expect(plugin.presets.map(preset => preset.mutators)).toStrictEqual([
      ['await-removal', 'catch-removal'],
      ['await-removal', 'catch-removal'],
    ])
  })

  it('ignores presets that are not an object', () => {
    expect(
      getPlugin({ example: { ...example, presets: ['recommended'] } }, auto)
        .presets,
    ).toStrictEqual([])
  })
})
