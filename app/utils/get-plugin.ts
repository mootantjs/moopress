import { toImportName } from './to-import-name'
import { isName } from './is-name'

/**
 * Preset of the plugin as the site shows it.
 */
export interface PresetData {
  /**
   * Full ids of the mutators that its own settings name and that neither the
   * plugin nor Mootant has, such as `other/no-await` of another plugin. Mootant
   * refuses a preset with an unknown mutator, even when the preset turns that
   * mutator off.
   */
  missingMutators: string[]

  /**
   * What the preset is for, from its `description`.
   */
  description: string

  /**
   * Names of the plugin's mutators it turns on, sorted, as Mootant resolves the
   * preset with the presets of the plugin it extends.
   */
  mutators: string[]

  /**
   * Ids of the presets it extends, in its order, such as `react/recommended`
   * for `./recommended`. Presets of Mootant and of other plugins keep their
   * ids, such as `recommended`.
   */
  extends: string[]

  /**
   * Name inside the plugin, such as `recommended`.
   */
  name: string

  /**
   * Full id, such as `react/recommended`.
   */
  id: string
}

/**
 * Plugin as the site shows it.
 */
export interface PluginData {
  /**
   * Name of the export with the plugin, or null for the default export.
   */
  exportName: string | null

  /**
   * Mutators, sorted by name.
   */
  mutators: MutatorData[]

  /**
   * Presets, in the order of the plugin.
   */
  presets: PresetData[]

  /**
   * Name of the plugin in examples of `import`.
   */
  importName: string

  /**
   * Whether the default import of the package holds the plugin in `default`, as
   * Node.js imports an ES module that was compiled to CommonJS.
   */
  isNested: boolean

  /**
   * Namespace in examples of the configuration.
   */
  namespace: string
}

/**
 * Mutator of the plugin as the site shows it.
 */
export interface MutatorData {
  /**
   * Names of the plugin's presets that turn the mutator on.
   */
  presets: string[]

  /**
   * Name inside the plugin, such as `effect-dependencies`.
   */
  name: string

  /**
   * Full id, such as `react/effect-dependencies`.
   */
  id: string
}

/**
 * Settings of the mutators of the plugin that a preset and the presets it
 * extends apply, gathered as Mootant gathers them.
 */
interface PresetCollection {
  /**
   * Setting of every mutator of the plugin that an applied preset names, by
   * name; a later preset overwrites an earlier one.
   */
  settings: Map<string, 'off' | 'on'>

  /**
   * Namespace of the plugin: `<namespace>/name` names the same mutator or
   * preset as `./name`.
   */
  namespace: string

  /**
   * Names of the presets being gathered, outermost first, against cycles.
   */
  chain: string[]
}

/**
 * Settings from the configuration that pick the plugin.
 */
interface PluginSettings {
  /**
   * Namespace, or null to take the name of the export.
   */
  namespace: string | null

  /**
   * Name of the export, or null to find it.
   */
  export: string | null

  /**
   * Name of the configuration file, for errors.
   */
  configFile: string
}

/**
 * Reads the plugin from the module namespace of its entry.
 *
 * @param entry - Module namespace of the plugin entry.
 * @param settings - Export and namespace from the configuration.
 * @returns The plugin as the site shows it.
 * @throws {Error} When the plugin or one of its mutators is invalid.
 */
export function getPlugin(
  entry: Record<string, unknown>,
  settings: PluginSettings,
): PluginData {
  let [name, plugin] = pickExport(entry, settings)
  let exportName = name === 'default' ? null : name
  let namespace =
    settings.namespace ??
    (exportName !== null && isName(exportName) ? exportName : null)
  if (namespace === null) {
    throw new Error(
      `Cannot tell the namespace of the plugin from its package name or export. Set plugin.namespace in ${settings.configFile}.`,
    )
  }

  let mutatorEntries = Object.entries(
    plugin['mutators'] as Record<string, unknown>,
  )
  let mutatorNames = new Set(mutatorEntries.map(([mutatorName]) => mutatorName))
  let presetFields = isRecord(plugin['presets']) ? plugin['presets'] : {}
  checkNames(Object.keys(presetFields), 'preset', 'recommended')
  checkNames([...mutatorNames], 'mutator', 'timer-delay')
  let presetEntries = Object.entries(presetFields).filter(
    (preset): preset is [string, Record<string, unknown>] =>
      isRecord(preset[1]),
  )
  let presetMap = Object.fromEntries(presetEntries)
  let presets = presetEntries.map(([presetName, preset]): PresetData => {
    let parents = Array.isArray(preset['extends']) ? preset['extends'] : []
    let ownSettings = isRecord(preset['mutators']) ? preset['mutators'] : {}
    return {
      missingMutators: Object.keys(ownSettings)
        .filter(key => {
          let ownName = getOwnName(key, namespace)
          return ownName === null ?
              key.includes('/')
            : !mutatorNames.has(ownName)
        })
        .map(key => toFullId(key, namespace)),
      extends: parents
        .filter((parent): parent is string => typeof parent === 'string')
        .map(parent => toFullId(parent, namespace)),
      mutators: getEnabled(presetMap, presetName, namespace).filter(
        mutatorName => mutatorNames.has(mutatorName),
      ),
      description:
        typeof preset['description'] === 'string' ? preset['description'] : '',
      id: `${namespace}/${presetName}`,
      name: presetName,
    }
  })

  let mutators = mutatorEntries
    .map(([mutatorName, mutator]): MutatorData => {
      let meta = isRecord(mutator) ? mutator['meta'] : undefined
      if (!isRecord(meta) || typeof meta['description'] !== 'string') {
        throw new Error(
          `The mutator ${namespace}/${mutatorName} has no meta.description.`,
        )
      }
      return {
        presets: presets
          .filter(preset => preset.mutators.includes(mutatorName))
          .map(preset => preset.name),
        id: `${namespace}/${mutatorName}`,
        name: mutatorName,
      }
    })
    .toSorted((a, b) => a.name.localeCompare(b.name))

  return {
    isNested: exportName === null && entry['__esModule'] === true,
    importName: toImportName(exportName, namespace),
    exportName,
    namespace,
    mutators,
    presets,
  }
}

/**
 * Picks the export that holds the plugin.
 *
 * @param entry - Module namespace of the plugin entry.
 * @param settings - Name of the export from the configuration, or null to find
 *   it.
 * @returns Name of the export and the plugin.
 * @throws {Error} When no export or several exports look like a plugin.
 */
function pickExport(
  entry: Record<string, unknown>,
  settings: PluginSettings,
): [string, Record<string, unknown>] {
  let { export: name, configFile } = settings
  if (name !== null) {
    let value = entry[name]
    if (!isPlugin(value)) {
      throw new Error(
        `The export ${name} from plugin.export of ${configFile} is not a Mootant plugin: an object with mutators.`,
      )
    }
    return [name, value]
  }
  let candidates = Object.entries(entry).filter(
    (candidate): candidate is [string, Record<string, unknown>] =>
      isPlugin(candidate[1]),
  )
  let unique = candidates.filter(
    ([exportName, value]) =>
      exportName !== 'default' ||
      candidates.every(
        ([other, plugin]) => other === 'default' || plugin !== value,
      ),
  )
  if (unique.length === 0) {
    throw new Error(
      `The plugin entry exports no Mootant plugin: an object with mutators. Set plugin.entry in ${configFile}.`,
    )
  }
  if (unique.length > 1) {
    throw new Error(
      `The plugin entry exports several plugins: ${unique.map(([exportName]) => exportName).join(', ')}. Set plugin.export in ${configFile}.`,
    )
  }
  return unique[0]!
}

/**
 * Adds the settings of a preset of the plugin to the collection depth first:
 * the presets of the plugin it extends in order, then its own settings of the
 * plugin's mutators, which win. Mootant stops at a preset that extends itself,
 * so a cycle adds nothing more.
 *
 * @param presets - Presets of the plugin by name.
 * @param name - Name of the preset.
 * @param collection - Settings gathered so far, updated in place.
 */
function collectSettings(
  presets: Record<string, Record<string, unknown>>,
  name: string,
  collection: PresetCollection,
): void {
  let preset = presets[name]
  if (preset === undefined || collection.chain.includes(name)) {
    return
  }
  collection.chain.push(name)
  let parents = Array.isArray(preset['extends']) ? preset['extends'] : []
  for (let parent of parents) {
    let parentName = getOwnName(parent, collection.namespace)
    if (parentName !== null) {
      collectSettings(presets, parentName, collection)
    }
  }
  collection.chain.pop()
  let mutators = isRecord(preset['mutators']) ? preset['mutators'] : {}
  for (let [key, setting] of Object.entries(mutators)) {
    let mutatorName = getOwnName(key, collection.namespace)
    let state = readSetting(setting)
    if (mutatorName !== null && state !== null) {
      collection.settings.set(mutatorName, state)
    }
  }
}

/**
 * Finds the mutators of the plugin that a preset turns on, as Mootant resolves
 * it: the presets of the plugin it extends apply first, in their order, then
 * its own settings, and a later setting of a mutator wins over an earlier one,
 * so `'off'` turns off what an extended preset turned on. Presets of Mootant
 * and of other plugins turn on none of the plugin's mutators.
 *
 * @param presets - Presets of the plugin by name.
 * @param name - Name of the preset.
 * @param namespace - Namespace of the plugin.
 * @returns Names of the mutators the preset turns on, sorted.
 */
function getEnabled(
  presets: Record<string, Record<string, unknown>>,
  name: string,
  namespace: string,
): string[] {
  let collection: PresetCollection = {
    settings: new Map(),
    chain: [],
    namespace,
  }
  collectSettings(presets, name, collection)
  return [...collection.settings]
    .filter(([, state]) => state === 'on')
    .map(([mutatorName]) => mutatorName)
    .toSorted()
}

/**
 * Checks the names of mutators or presets against the rule of Mootant, which
 * refuses a plugin with another name.
 *
 * @param names - Names of the plugin.
 * @param kind - What the names belong to.
 * @param example - Valid name, for the error.
 * @throws {Error} When Mootant would refuse one of the names.
 */
function checkNames(
  names: readonly string[],
  kind: 'mutator' | 'preset',
  example: string,
): void {
  for (let name of names) {
    if (!isName(name)) {
      throw new Error(
        `Rename the ${kind} ${name} of the plugin: Mootant needs lowercase letters and digits joined by hyphens, starting with a letter, such as ${example}.`,
      )
    }
  }
}

/**
 * Reads the name of a mutator or a preset of the plugin from an id that a
 * preset of the plugin writes: `./name`, or the full id with the namespace of
 * the plugin.
 *
 * @param id - Id from `extends` or a key of `mutators`.
 * @param namespace - Namespace of the plugin.
 * @returns Name inside the plugin, or null for an id of Mootant or of another
 *   plugin.
 */
function getOwnName(id: unknown, namespace: string): string | null {
  if (typeof id !== 'string') {
    return null
  }
  if (id.startsWith('./')) {
    return id.slice(2)
  }
  return id.startsWith(`${namespace}/`) ? id.slice(namespace.length + 1) : null
}

/**
 * Reads whether a setting of a preset turns a mutator on or off.
 *
 * @param setting - Setting: `'on'`, `'off'` or `['on', options]`.
 * @returns `on`, `off` or null for anything else.
 */
function readSetting(setting: unknown): 'off' | 'on' | null {
  let value = Array.isArray(setting) ? (setting[0] as unknown) : setting
  return value === 'on' || value === 'off' ? value : null
}

/**
 * Checks whether a value is a plain object.
 *
 * @param value - Value to check.
 * @returns Whether the value is an object other than an array.
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Checks whether an export looks like a Mootant plugin.
 *
 * @param value - Exported value.
 * @returns Whether it is an object with a `mutators` object.
 */
function isPlugin(value: unknown): value is Record<string, unknown> {
  return isRecord(value) && isRecord(value['mutators'])
}

/**
 * Writes an id from a preset of the plugin in full: `./name` is short for the
 * id with the namespace of the plugin.
 *
 * @param id - Id from `extends` or a key of `mutators`.
 * @param namespace - Namespace of the plugin.
 * @returns Id as Mootant knows it, such as `react/strict`.
 */
function toFullId(id: string, namespace: string): string {
  return id.startsWith('./') ? `${namespace}/${id.slice(2)}` : id
}
