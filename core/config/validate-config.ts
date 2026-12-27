import type { Config } from './types'

import { getAuthorName, parseAuthor } from '../project/parse-author'
import { isUrl } from '../project/is-url'

/**
 * Object read from a configuration file, before its fields are checked.
 */
type Fields = Record<string, unknown>

/**
 * Options of each level of the configuration.
 */
const KEYS = {
  root: [
    'analytics',
    'author',
    'banner',
    'base',
    'branch',
    'description',
    'docs',
    'hosting',
    'outDir',
    'plugin',
    'repository',
    'site',
    'slogan',
    'socialLinks',
    'title',
  ],
  fathom: ['auto', 'canonical', 'events', 'honorDnt', 'script', 'site'],
  plugin: ['entry', 'export', 'featuredMutator', 'namespace'],
  socialLinks: ['bluesky', 'github', 'mastodon', 'x'],
  author: ['name', 'url'],
  analytics: ['fathom'],
} as const

/**
 * Text options of the top level.
 */
const STRING_KEYS = [
  'banner',
  'base',
  'branch',
  'description',
  'docs',
  'outDir',
  'site',
  'slogan',
  'title',
] as const

/**
 * Schemes of addresses the site loads or links to.
 */
const WEB_PROTOCOLS = ['https:', 'http:'] as const

/**
 * Checks the shape of a configuration: known options of the right types, and
 * the addresses of the author, the social links and the Fathom script. Other
 * values, such as `site`, are checked when the project is resolved.
 *
 * @param value - Default export of the configuration file.
 * @param source - Name of the configuration file, for errors.
 * @returns The configuration.
 * @throws {Error} When an option is unknown or has the wrong type or value.
 */
export function validateConfig(value: unknown, source: string): Config {
  if (!isPlainObject(value)) {
    throw new Error(
      `${source}: the default export must be a plain object with the options, such as export default { title: 'React Plugin' }.`,
    )
  }
  let config = value
  expectKeys(config, KEYS.root, { prefix: '', source })
  for (let key of STRING_KEYS) {
    expectString(config[key], source, key)
  }
  let { repository } = config
  if (repository !== undefined && repository !== false && !isText(repository)) {
    throw new Error(`${source}: repository must be a nonempty string or false.`)
  }
  if (config['plugin'] !== undefined) {
    let plugin = expectObject(config['plugin'], source, 'plugin')
    expectKeys(plugin, KEYS.plugin, { prefix: 'plugin.', source })
    for (let key of KEYS.plugin) {
      expectString(plugin[key], source, `plugin.${key}`)
    }
  }
  validateHosting(config['hosting'], source)
  validateAuthor(config['author'], source)
  validateSocialLinks(config['socialLinks'], source)
  if (config['analytics'] !== undefined) {
    let analytics = expectObject(config['analytics'], source, 'analytics')
    expectKeys(analytics, KEYS.analytics, { prefix: 'analytics.', source })
    if (analytics['fathom'] !== undefined) {
      validateFathom(analytics['fathom'], source)
    }
  }
  return config
}

/**
 * Checks `author`: `false`, a string in the npm form `Name <email> (url)` or an
 * object with `name` and `url`.
 *
 * @param value - Value of the option.
 * @param source - Name of the configuration file, for errors.
 * @throws {Error} When the author has no name or a wrong address.
 */
function validateAuthor(value: unknown, source: string): void {
  if (value === undefined || value === false) {
    return
  }
  if (typeof value === 'string') {
    if (value.trim() === '') {
      throw new Error(
        `${source}: author must be a nonempty string, such as Example Author (https://example.com), or false.`,
      )
    }
    let { name, url } = parseAuthor(value)
    if (name === null) {
      throw new Error(
        `${source}: author must start with a name, such as Example Author <author@example.com> (https://example.com), not ${value}.`,
      )
    }
    if (url !== null && !isUrl(url, WEB_PROTOCOLS)) {
      throw new Error(
        `${source}: author must have an HTTP(S) URL in parentheses, such as Example Author (https://example.com), not ${value}.`,
      )
    }
    return
  }
  if (!isPlainObject(value)) {
    throw new Error(
      `${source}: author must be a string, an object with name and url, or false.`,
    )
  }
  expectKeys(value, KEYS.author, { prefix: 'author.', source })
  if (value['name'] === undefined) {
    throw new Error(`${source}: author.name is required.`)
  }
  expectString(value['name'], source, 'author.name')
  if (getAuthorName(value['name'] as string) === null) {
    throw new Error(
      `${source}: author.name must be a name, since the site shows no email, not ${value['name'] as string}.`,
    )
  }
  expectString(value['url'], source, 'author.url')
  if (value['url'] !== undefined) {
    expectUrl(value['url'] as string, WEB_PROTOCOLS, {
      name: 'author.url',
      source,
    })
  }
}

/**
 * Checks `analytics.fathom`.
 *
 * @param value - Value of the option.
 * @param source - Name of the configuration file, for errors.
 * @throws {Error} When an option is unknown, missing or wrong.
 */
function validateFathom(value: unknown, source: string): void {
  let fathom = expectObject(value, source, 'analytics.fathom')
  expectKeys(fathom, KEYS.fathom, { prefix: 'analytics.fathom.', source })
  if (fathom['site'] === undefined) {
    throw new Error(
      `${source}: analytics.fathom.site is required: the site ID from the Fathom dashboard.`,
    )
  }
  expectString(fathom['site'], source, 'analytics.fathom.site')
  expectString(fathom['script'], source, 'analytics.fathom.script')
  if (fathom['script'] !== undefined) {
    expectUrl(fathom['script'] as string, WEB_PROTOCOLS, {
      name: 'analytics.fathom.script',
      source,
    })
  }
  for (let key of ['auto', 'canonical', 'events', 'honorDnt'] as const) {
    expectBoolean(fathom[key], source, `analytics.fathom.${key}`)
  }
}

/**
 * Checks `socialLinks`: `false` or an object with an `https:` address for each
 * network.
 *
 * @param value - Value of the option.
 * @param source - Name of the configuration file, for errors.
 * @throws {Error} When a network is unknown or its address is wrong.
 */
function validateSocialLinks(value: unknown, source: string): void {
  if (value === undefined || value === false) {
    return
  }
  if (!isPlainObject(value)) {
    throw new Error(`${source}: socialLinks must be an object or false.`)
  }
  expectKeys(value, KEYS.socialLinks, { prefix: 'socialLinks.', source })
  for (let key of KEYS.socialLinks) {
    let name = `socialLinks.${key}`
    expectString(value[key], source, name)
    if (value[key] !== undefined) {
      expectUrl(value[key] as string, ['https:'], { source, name })
    }
  }
}

/**
 * Checks that an object has only known options.
 *
 * @param fields - Object to check.
 * @param keys - Known options.
 * @param place - Where the object is, for the error.
 * @param place.source - Name of the configuration file.
 * @param place.prefix - Path of the object, such as `analytics.`.
 * @throws {Error} When the object has an unknown option.
 */
function expectKeys(
  fields: Fields,
  keys: readonly string[],
  { prefix, source }: { prefix: string; source: string },
): void {
  for (let key of Object.keys(fields)) {
    if (!keys.includes(key)) {
      throw new Error(
        `${source}: ${prefix}${key} is not a Moopress option. Use one of: ${keys.map(name => `${prefix}${name}`).join(', ')}.`,
      )
    }
  }
}

/**
 * Checks that an option is an absolute address with an allowed scheme.
 *
 * @param value - Value of the option.
 * @param protocols - Allowed schemes, such as `https:`.
 * @param place - Where the option is, for the error.
 * @param place.source - Name of the configuration file.
 * @param place.name - Path of the option.
 * @throws {Error} When the value is not such an address.
 */
function expectUrl(
  value: string,
  protocols: readonly string[],
  { source, name }: { source: string; name: string },
): void {
  if (!isUrl(value, protocols)) {
    let kind = protocols.includes('http:') ? 'an HTTP(S)' : 'an HTTPS'
    throw new Error(`${source}: ${name} must be ${kind} URL, not ${value}.`)
  }
}

/**
 * Checks `hosting`: the only host whose files the build adds is Netlify.
 *
 * @param value - Value of the option.
 * @param source - Name of the configuration file, for errors.
 * @throws {Error} When the option names another host.
 */
function validateHosting(value: unknown, source: string): void {
  if (value !== undefined && value !== 'netlify') {
    let shown = typeof value === 'string' ? `, not ${value}` : ''
    throw new Error(`${source}: hosting must be netlify${shown}.`)
  }
}

/**
 * Checks whether a value is an object whose own keys hold its fields. The
 * fields of a promise, a map or an instance of a class are elsewhere, so its
 * options would be lost without an error.
 *
 * @param value - Value to check.
 * @returns Whether the value is an object literal or has no prototype.
 */
function isPlainObject(value: unknown): value is Fields {
  if (typeof value !== 'object' || value === null) {
    return false
  }
  let prototype: unknown = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

/**
 * Checks that an option is a boolean when it is set.
 *
 * @param value - Value of the option.
 * @param source - Name of the configuration file, for the error.
 * @param name - Path of the option, for the error.
 * @throws {Error} When the option is set to anything but a boolean.
 */
function expectBoolean(value: unknown, source: string, name: string): void {
  if (value !== undefined && typeof value !== 'boolean') {
    throw new Error(`${source}: ${name} must be true or false.`)
  }
}

/**
 * Checks that an option is a nonempty string when it is set.
 *
 * @param value - Value of the option.
 * @param source - Name of the configuration file, for the error.
 * @param name - Path of the option, for the error.
 * @throws {Error} When the option is set to anything but a nonempty string.
 */
function expectString(value: unknown, source: string, name: string): void {
  if (value !== undefined && !isText(value)) {
    throw new Error(`${source}: ${name} must be a nonempty string.`)
  }
}

/**
 * Checks that a value is a plain object.
 *
 * @param value - Value to check.
 * @param source - Name of the configuration file, for the error.
 * @param name - Path of the option, for the error.
 * @returns The value as an object.
 * @throws {Error} When the value is not a plain object.
 */
function expectObject(value: unknown, source: string, name: string): Fields {
  if (!isPlainObject(value)) {
    throw new Error(`${source}: ${name} must be a plain object.`)
  }
  return value
}

/**
 * Checks whether a value is a string with more than white space.
 *
 * @param value - Value to check.
 * @returns Whether the value is such a string.
 */
function isText(value: unknown): boolean {
  return typeof value === 'string' && value.trim() !== ''
}
