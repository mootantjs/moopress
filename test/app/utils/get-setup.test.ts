import { describe, expect, it } from 'vitest'

import type {
  MutatorData,
  PluginData,
  PresetData,
} from '../../../app/utils/get-plugin'

import { getSetup } from '../../../app/utils/get-setup'

/**
 * Describes a plugin with the namespace `timers`, one mutator and a named
 * export.
 *
 * @param fields - Fields that differ.
 * @returns Plugin as `getPlugin` reads it.
 */
function createPlugin(fields: Partial<PluginData>): PluginData {
  return {
    mutators: [createMutator('timer-delay', 'timers')],
    exportName: 'timers',
    importName: 'timers',
    namespace: 'timers',
    isNested: false,
    presets: [],
    ...fields,
  }
}

/**
 * Describes a preset of the plugin.
 *
 * @param name - Preset name inside the plugin, such as `recommended`.
 * @param namespace - Prefix of the id, such as `react`.
 * @param parents - Ids of the presets it extends, as `getPlugin` reads them.
 * @returns Preset as `getPlugin` reads it.
 */
function createPreset(
  name: string,
  namespace: string,
  parents: string[] = [],
): PresetData {
  return {
    id: `${namespace}/${name}`,
    missingMutators: [],
    extends: parents,
    description: '',
    mutators: [],
    name,
  }
}

/**
 * Describes a mutator of the plugin.
 *
 * @param name - Mutator name inside the plugin, such as `state-setter`.
 * @param namespace - Prefix of the id, such as `react`.
 * @returns Mutator as `getPlugin` reads it.
 */
function createMutator(name: string, namespace: string): MutatorData {
  return { id: `${namespace}/${name}`, presets: [], name }
}

/**
 * Package of the plugin on npm.
 */
const PACKAGE = { name: 'mootant-plugin-timers', private: false }

describe('getSetup', () => {
  it('registers a named export with the recommended preset', () => {
    let recommended = createPreset('recommended', 'react')
    let setup = getSetup(
      {
        mutators: [createMutator('effect-dependencies', 'react')],
        presets: [createPreset('strict', 'react'), recommended],
        exportName: 'react',
        importName: 'react',
        namespace: 'react',
        isNested: false,
      },
      { name: '@mootant/plugin-react', private: false },
    )

    expect(setup).toStrictEqual({
      config: [
        "import { react } from '@mootant/plugin-react'",
        "import { defineConfig } from 'mootant'",
        '',
        'export default defineConfig({',
        '  extends: [',
        "    'recommended',",
        "    'react/recommended',",
        '  ],',
        '  plugins: {',
        '    react,',
        '  },',
        '})',
        '',
      ].join('\n'),
      install: 'npm install -D mootant @mootant/plugin-react',
      run: 'npx mootant run src',
      preset: recommended,
      privateNote: null,
    })
  })

  it('takes the plugin out of the default import of a compiled module', () => {
    let plugin = createPlugin({ exportName: null, isNested: true })

    expect(getSetup(plugin, PACKAGE).config).toContain(
      '  plugins: {\n    timers: timers.default,\n  },',
    )
  })

  it('installs only Mootant for a private plugin', () => {
    let setup = getSetup(createPlugin({}), { ...PACKAGE, private: true })

    expect(setup.install).toBe('npm install -D mootant')
    expect(setup.privateNote).toBe(
      'The plugin `mootant-plugin-timers` is a private package: add it from its repository or workspace, not from npm.',
    )
    expect(setup.config).toContain(
      "import { timers } from 'mootant-plugin-timers'",
    )
  })

  it.each([
    {
      line: "import enumPlugin from 'mootant-plugin-timers'",
      plugin: { importName: 'enumPlugin', exportName: null },
      given: 'a reserved word for a default export',
    },
    {
      line: "import { enum as enumPlugin } from 'mootant-plugin-timers'",
      plugin: { importName: 'enumPlugin', exportName: 'enum' },
      given: 'an export named with a reserved word',
    },
    {
      line: "import { defineConfig as enumPlugin } from 'mootant-plugin-timers'",
      plugin: { exportName: 'defineConfig', importName: 'enumPlugin' },
      given: 'an export named as the function of Mootant',
    },
    {
      line: "import { 'my-enum' as enumPlugin } from 'mootant-plugin-timers'",
      plugin: { importName: 'enumPlugin', exportName: 'my-enum' },
      given: 'an export whose name is only a string',
    },
  ])('gives $given another name in the configuration', ({ plugin, line }) => {
    let { config } = getSetup(
      createPlugin({ ...plugin, namespace: 'enum' }),
      PACKAGE,
    )

    expect(config.split('\n')).toContain(line)
    expect(config).toContain('  plugins: {\n    enum: enumPlugin,\n  },')
  })

  it('registers a default export under a namespace that is no identifier', () => {
    let setup = getSetup(
      {
        mutators: [
          createMutator('animated-value', 'react-native'),
          createMutator('style-removal', 'react-native'),
        ],
        importName: 'reactNative',
        namespace: 'react-native',
        exportName: null,
        isNested: false,
        presets: [],
      },
      { private: false, name: 'rn' },
    )

    expect(setup.config).toBe(
      [
        "import { defineConfig } from 'mootant'",
        "import reactNative from 'rn'",
        '',
        'export default defineConfig({',
        '  mutators: {',
        "    'react-native/animated-value': 'on',",
        "    'react-native/style-removal': 'on',",
        '  },',
        '  plugins: {',
        "    'react-native': reactNative,",
        '  },',
        '})',
        '',
      ].join('\n'),
    )
    expect(setup.install).toBe('npm install -D mootant rn')
    expect(setup.preset).toBeNull()
  })

  it('takes the first preset without a recommended one', () => {
    let setup = getSetup(
      {
        presets: [
          createPreset('strict', 'timers', ['strict', 'timers/all']),
          createPreset('all', 'timers', ['recommended']),
        ],
        mutators: [createMutator('timer-delay', 'timers')],
        exportName: 'timersPlugin',
        importName: 'timersPlugin',
        namespace: 'timers',
        isNested: false,
      },
      PACKAGE,
    )

    expect(setup.config).toBe(
      [
        "import { timersPlugin } from 'mootant-plugin-timers'",
        "import { defineConfig } from 'mootant'",
        '',
        'export default defineConfig({',
        '  extends: [',
        "    'recommended',",
        "    'timers/strict',",
        '  ],',
        '  plugins: {',
        '    timers: timersPlugin,',
        '  },',
        '})',
        '',
      ].join('\n'),
    )
    expect(setup.preset?.id).toBe('timers/strict')
  })

  it('takes another preset when recommended needs another plugin', () => {
    let setup = getSetup(
      {
        presets: [
          createPreset('recommended', 'react-extra', ['react-extra/base']),
          createPreset('base', 'react-extra', ['react/recommended']),
          createPreset('memo', 'react-extra', ['recommended']),
        ],
        mutators: [createMutator('memo-dependencies', 'react-extra')],
        importName: 'reactExtra',
        namespace: 'react-extra',
        exportName: null,
        isNested: false,
      },
      PACKAGE,
    )

    expect(setup.config).toContain(
      "  extends: [\n    'recommended',\n    'react-extra/memo',\n  ],",
    )
    expect(setup.preset?.id).toBe('react-extra/memo')
  })

  it('takes another preset when recommended sets a mutator of another plugin', () => {
    let base = {
      ...createPreset('base', 'timers'),
      missingMutators: ['jest/fake-timers'],
    }
    let plugin = createPlugin({
      presets: [
        createPreset('recommended', 'timers', ['timers/base']),
        createPreset('strict', 'timers', ['strict']),
        base,
      ],
    })

    expect(getSetup(plugin, PACKAGE).preset?.id).toBe('timers/strict')
    expect(getSetup({ ...plugin, presets: [base] }, PACKAGE).preset).toBeNull()
  })

  it('registers a plugin of presets that need another plugin without them', () => {
    let setup = getSetup(
      createPlugin({
        presets: [createPreset('recommended', 'timers', ['jest/recommended'])],
        mutators: [],
      }),
      PACKAGE,
    )

    expect(setup.config).toContain(
      'export default defineConfig({\n  plugins: {\n    timers,\n  },\n})\n',
    )
  })

  it.each([
    { given: 'a preset of another plugin', parents: ['react/recommended'] },
    { given: 'a missing preset of the plugin', parents: ['timers/missing'] },
    { given: 'an unknown preset of Mootant', parents: ['relaxed'] },
    { parents: ['timers/recommended'], given: 'itself' },
    { parents: ['timers/strict'], given: 'each other' },
  ])(
    'turns the mutators on one by one when presets extend $given',
    ({ parents }) => {
      let setup = getSetup(
        {
          presets: [
            createPreset('recommended', 'timers', parents),
            createPreset('strict', 'timers', ['timers/recommended']),
          ],
          mutators: [
            createMutator('timer-delay', 'timers'),
            createMutator('timer-removal', 'timers'),
          ],
          exportName: 'timers',
          importName: 'timers',
          namespace: 'timers',
          isNested: false,
        },
        PACKAGE,
      )

      expect(setup.config).toBe(
        [
          "import { timers } from 'mootant-plugin-timers'",
          "import { defineConfig } from 'mootant'",
          '',
          'export default defineConfig({',
          '  mutators: {',
          "    'timers/timer-delay': 'on',",
          "    'timers/timer-removal': 'on',",
          '  },',
          '  plugins: {',
          '    timers,',
          '  },',
          '})',
          '',
        ].join('\n'),
      )
      expect(setup.preset).toBeNull()
    },
  )
})
