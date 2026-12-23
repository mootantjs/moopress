import type { PluginData, PresetData } from './get-plugin'

/**
 * Commands and code that set the plugin up in a project.
 */
export interface Setup {
  /**
   * Sentence on where a private plugin comes from, since npm does not have it,
   * with code between backticks; null for a plugin on npm.
   */
  privateNote: string | null

  /**
   * Preset of the plugin that the configuration adds to `extends`, or null when
   * the configuration turns on the mutators of the plugin one by one.
   */
  preset: PresetData | null

  /**
   * Command that installs Mootant and the plugin, or Mootant alone for a
   * private plugin.
   */
  install: string

  /**
   * Contents of `mootant.config.ts` that register the plugin and turn on its
   * mutators.
   */
  config: string

  /**
   * Command that runs mutation testing on the sources of the project.
   */
  run: string
}

/**
 * Package of the plugin from `package.json`.
 */
interface SetupPackage {
  /**
   * Whether the package is private: such a package is not on npm.
   */
  private: boolean

  /**
   * Name of the package, such as `@mootant/plugin-react`.
   */
  name: string
}

/**
 * Presets of Mootant itself. Their ids have no namespace, and they extend no
 * preset of a plugin.
 */
const CORE_PRESETS = new Set(['recommended', 'strict'])

/**
 * Prepares the setup steps of the plugin from its data, in the style of the
 * readme of `@mootant/plugin-react` and the guide of mootant.org. The
 * configuration registers the plugin alone, so it adds a preset to `extends`
 * only when Mootant can apply the preset with the presets of Mootant and of the
 * plugin: `recommended` when it can, else the first other preset that can. A
 * preset that names a preset or a mutator of another plugin needs that plugin
 * too, so without a preset that can be applied the configuration turns on every
 * mutator of the plugin in `mutators`.
 *
 * @param plugin - Export, namespace, presets and mutators of the plugin.
 * @param packageInfo - Name of the plugin package and whether it is private.
 * @returns Commands and code of the setup.
 */
export function getSetup(plugin: PluginData, packageInfo: SetupPackage): Setup {
  let { importName, namespace, isNested } = plugin
  let value = isNested ? `${importName}.default` : importName
  let property = namespace.includes('-') ? `'${namespace}'` : namespace
  let preset =
    [
      ...plugin.presets.filter(candidate => candidate.name === 'recommended'),
      ...plugin.presets,
    ].find(candidate => isSelfContained(plugin, candidate.id)) ?? null
  let imports = [
    getPluginImport(plugin, packageInfo.name),
    "import { defineConfig } from 'mootant'",
  ]
  return {
    config: [
      ...imports.toSorted((a, b) => b.length - a.length),
      '',
      'export default defineConfig({',
      ...(preset === null ? getMutatorsField(plugin) : getExtendsField(preset)),
      '  plugins: {',
      property === value ? `    ${value},` : `    ${property}: ${value},`,
      '  },',
      '})',
      '',
    ].join('\n'),
    privateNote:
      packageInfo.private ?
        `The plugin \`${packageInfo.name}\` is a private package: add it from its repository or workspace, not from npm.`
      : null,
    install: `npm install -D mootant${packageInfo.private ? '' : ` ${packageInfo.name}`}`,
    run: 'npx mootant run src',
    preset,
  }
}

/**
 * Checks whether Mootant can apply a preset with only Mootant and the plugin
 * registered: every preset in its chain of `extends` is a preset of Mootant or
 * a preset of the plugin whose settings name only mutators that the plugin or
 * Mootant has, and the chain has no cycle. Mootant rejects any other preset.
 *
 * @param plugin - Presets and namespace of the plugin.
 * @param id - Full id of the preset, such as `react/recommended`.
 * @param chain - Ids of the presets that extend it, against cycles.
 * @returns Whether the preset needs no other plugin.
 */
function isSelfContained(
  plugin: PluginData,
  id: string,
  chain: readonly string[] = [],
): boolean {
  if (CORE_PRESETS.has(id)) {
    return true
  }
  let preset = plugin.presets.find(candidate => candidate.id === id)
  if (preset === undefined || chain.includes(id)) {
    return false
  }
  return (
    preset.missingMutators.length === 0 &&
    preset.extends.every(parent =>
      isSelfContained(plugin, parent, [...chain, id]),
    )
  )
}

/**
 * Writes the import of the plugin. An export that the example cannot import
 * under its own name gets another one: `{ enum as enumPlugin }`, with quotes
 * around a name that is only a string, as in `{ 'my-enum' as enumPlugin }`.
 *
 * @param plugin - Export of the plugin and its name in the example.
 * @param packageName - Package that the example imports the plugin from.
 * @returns Line of the configuration.
 */
function getPluginImport(plugin: PluginData, packageName: string): string {
  let { exportName, importName } = plugin
  if (exportName === null) {
    return `import ${importName} from '${packageName}'`
  }
  let name = /^[a-z]+$/iu.test(exportName) ? exportName : `'${exportName}'`
  let binding =
    exportName === importName ? importName : `${name} as ${importName}`
  return `import { ${binding} } from '${packageName}'`
}

/**
 * Writes `mutators` of the configuration, which turns the mutators of the
 * plugin on one by one.
 *
 * @param plugin - Mutators to turn on.
 * @returns Lines of the configuration, none for a plugin without mutators.
 */
function getMutatorsField(plugin: PluginData): string[] {
  return plugin.mutators.length === 0 ?
      []
    : [
        '  mutators: {',
        ...plugin.mutators.map(mutator => `    '${mutator.id}': 'on',`),
        '  },',
      ]
}

/**
 * Writes `extends` of the configuration with the preset of Mootant and the one
 * of the plugin. Each preset has its own line even when one line has room for
 * both: this makes the code on the home page about as tall as the text beside
 * it.
 *
 * @param preset - Preset that applies after the one of Mootant.
 * @returns Lines of the configuration.
 */
function getExtendsField(preset: PresetData): string[] {
  return ['  extends: [', "    'recommended',", `    '${preset.id}',`, '  ],']
}
