import { readFile } from 'node:fs/promises'
import path from 'node:path'

import type { PackageLicense, PackageInfo, Author } from './types'

import { getAuthorName, parseAuthor } from './parse-author'
import { isUrl } from './is-url'

/**
 * `license` of a package whose text is in a file: `SEE LICENSE IN <file>`.
 */
const LICENSE_FILE_PATTERN = /^see (?:licence|license) in (?<file>.+)$/iu

/**
 * Reads the facts the site needs from the `package.json` of the plugin.
 *
 * @param root - Project directory.
 * @returns Facts about the package.
 * @throws {Error} When the file is missing, unreadable, invalid or has no name.
 */
export async function readPackage(root: string): Promise<PackageInfo> {
  let file = path.join(root, 'package.json')
  let text = await readText(file)
  if (text === null) {
    throw new Error(
      `Cannot find package.json in ${root}. Run moopress in the plugin directory or pass --root.`,
    )
  }
  let manifest: unknown
  try {
    /* Editors on Windows may start the file with a byte order mark, which
       Node.js and npm skip. */
    manifest = JSON.parse(text.replace(/^\u{FEFF}/u, ''))
  } catch (error) {
    throw new Error(`Cannot parse ${file}: ${(error as Error).message}`, {
      cause: error,
    })
  }
  if (
    typeof manifest !== 'object' ||
    manifest === null ||
    Array.isArray(manifest)
  ) {
    throw new Error(`${file} must contain an object.`)
  }
  let fields = manifest as Record<string, unknown>
  let name = readString(fields, 'name')
  if (name === null) {
    throw new Error(`${file} must have a name.`)
  }
  let peerDependencies = Object.fromEntries(
    Object.entries(readRecord(fields, 'peerDependencies')).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  )
  let optionalPeers = Object.entries(readRecord(fields, 'peerDependenciesMeta'))
    .filter(
      ([, meta]) =>
        typeof meta === 'object' &&
        meta !== null &&
        (meta as Record<string, unknown>)['optional'] === true,
    )
    .map(([peer]) => peer)
  let version = readString(fields, 'version')
  return {
    /* Semantic-release keeps a version such as `0.0.0-development` in the
       repository and sets the real one only on npm. A prerelease, such as
       `0.0.0-alpha.1`, has a number after the hyphen. */
    version: /^0\.0\.0-\D+$/u.test(version ?? '') ? null : version,
    license: readLicense(readString(fields, 'license')),
    description: readString(fields, 'description'),
    repository: fields['repository'] ?? null,
    homepage: readString(fields, 'homepage'),
    author: readAuthor(fields['author']),
    private: fields['private'] === true,
    manifest: fields,
    peerDependencies,
    optionalPeers,
    name,
  }
}

/**
 * Reads `author` of `package.json`: the npm form `Name <email> (url)` or an
 * object with `name`, `email` and `url`. An address that is not an HTTP(S) URL
 * is left out, since the site cannot link to it.
 *
 * @param value - Value of the field.
 * @returns The name and the address of the author, or null without a name.
 */
function readAuthor(value: unknown): Author | null {
  let author: { name: string | null; url: unknown }
  if (typeof value === 'string') {
    author = parseAuthor(value)
  } else if (typeof value === 'object' && value !== null) {
    let fields = value as Record<string, unknown>
    let name = readString(fields, 'name')
    author = { name: name && getAuthorName(name), url: fields['url'] }
  } else {
    return null
  }
  if (author.name === null) {
    return null
  }
  let url = typeof author.url === 'string' ? author.url.trim() : ''
  return {
    url: isUrl(url, ['https:', 'http:']) ? url : null,
    name: author.name,
  }
}

/**
 * Reads `license` of `package.json`.
 *
 * @param value - Value of the field, or null.
 * @returns The SPDX expression or the file with the license, or null for
 *   `UNLICENSED` and without a license.
 */
function readLicense(value: string | null): PackageLicense | null {
  let license = value?.trim() ?? ''
  if (license === '' || license.toUpperCase() === 'UNLICENSED') {
    return null
  }
  let file = LICENSE_FILE_PATTERN.exec(license)?.groups?.['file']
  return file === undefined ?
      { expression: license, file: null }
    : { file: file.trim(), expression: null }
}

/**
 * Reads the text of `package.json`.
 *
 * @param file - Absolute path of the file.
 * @returns The text, or null when there is no such file.
 * @throws {Error} When the file exists but cannot be read.
 */
async function readText(file: string): Promise<string | null> {
  try {
    return await readFile(file, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return null
    }
    throw new Error(`Cannot read ${file}: ${(error as Error).message}`, {
      cause: error,
    })
  }
}

/**
 * Reads a field of `package.json` that holds an object, such as
 * `peerDependencies`.
 *
 * @param manifest - Parsed `package.json`.
 * @param key - Field name.
 * @returns The object with the values as they are; an empty one when the field
 *   is missing or holds anything else.
 */
function readRecord(
  manifest: Record<string, unknown>,
  key: string,
): Record<string, unknown> {
  let value = manifest[key]
  return typeof value === 'object' && value !== null && !Array.isArray(value) ?
      (value as Record<string, unknown>)
    : {}
}

/**
 * Reads a string field of `package.json`.
 *
 * @param manifest - Parsed `package.json`.
 * @param key - Field name.
 * @returns The value when it is a string with more than spaces, otherwise null.
 */
function readString(
  manifest: Record<string, unknown>,
  key: string,
): string | null {
  let value = manifest[key]
  return typeof value === 'string' && value.trim() !== '' ? value : null
}
