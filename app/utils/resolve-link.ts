import { fromMarkdown } from 'mdast-util-from-markdown'
import { gfmFromMarkdown } from 'mdast-util-gfm'
import { gfm } from 'micromark-extension-gfm'
import { readFileSync } from 'node:fs'
import path from 'node:path'

import type { ChangelogNode } from './clean-changelog'

import { getGitHubAnchors, getGitHubText } from './get-github-anchors'
import { cleanChangelog } from './clean-changelog'
import { encodePath } from './encode-path'
import { findTitle } from './remove-title'
import { PAGES } from './get-site-pages'
import { isName } from './is-name'

/**
 * Where the files of the plugin are and where their pages are.
 */
export interface LinkOptions {
  /**
   * The repository of the plugin on GitHub, or null when it is unknown.
   */
  repository: RepositoryFiles | null

  /**
   * Builds the address of a page of the site from its path, such as
   * `mutators/promise-all` or `community/changelog`.
   */
  getPageUrl(page: string): string

  /**
   * Absolute path of the contributing guide, or null without one.
   */
  contributingFile: string | null

  /**
   * Absolute path of the directory with the mutator pages.
   */
  documentationDirectory: string

  /**
   * Absolute path of the changelog, or null without one.
   */
  changelogFile: string | null

  /**
   * Whether the headings of the changelog have the ids of the site, as on its
   * page. The Markdown version has no ids, so its links keep the anchors of
   * GitHub.
   */
  hasSiteIds: boolean

  /**
   * Absolute path of the plugin root.
   */
  root: string

  /**
   * Path the site is served under, starting and ending with a slash.
   */
  base: string
}

/**
 * Where GitHub serves the files of a repository.
 */
interface RepositoryFiles {
  /**
   * Path of the plugin inside the repository, without slashes at the ends;
   * empty at the top.
   */
  directory: string

  /**
   * Address of the plugin root for links to files, encoded and ending with a
   * slash.
   */
  blobUrl: string

  /**
   * Address of the plugin root for files without a page around them, such as
   * images, encoded and ending with a slash.
   */
  rawUrl: string
}

/**
 * File that a link leads to, with the parts after the path.
 */
interface Target {
  /**
   * Query of the link, such as `?plain=1`, or an empty string.
   */
  search: string

  /**
   * Hash of the link, such as `#changes`, or an empty string.
   */
  hash: string

  /**
   * Path of the file from the root of the repository, such as
   * `docs/promise-all.md`; `.` for the root itself.
   */
  path: string
}

/**
 * GitHub anchors of the headings of a changelog with the ids the site gives
 * them, for the text of the changelog they come from.
 */
interface ChangelogAnchors {
  /**
   * Id on the site by the anchor on GitHub; an empty id for the title of the
   * file, which the page replaces with its own.
   */
  ids: Map<string, string>

  /**
   * Text of the changelog file that the ids come from.
   */
  text: string
}

/**
 * Path of a file at the start of a link that has one: not a URL with a scheme
 * or a host, even after a no-break space, and not a hash or a query of the page
 * itself.
 */
const FILE_PATTERN = /^(?!\s*(?:[/\\]{2}|[a-z][\d+\-.a-z]*:))[^#?]+/iu

/**
 * Percent sign that starts no escape and so stands for itself.
 */
const LONE_PERCENT_PATTERN = /%(?![\da-f]{2})/giu

/**
 * Path that leads out of the directory it starts from.
 */
const OUTSIDE_PATTERN = /^\.\.(?:\/|$)/u

/**
 * Files of the images that Astro copies into a site.
 */
export const ASTRO_IMAGE_PATTERN = /\.(?:avif|gif|jpe?g|png|svg|tiff|webp)$/iu

/**
 * Anchors of the changelog read last, so the links of a build read and parse
 * the changelog once while its text stays the same.
 */
let cachedAnchors: ChangelogAnchors | null = null

/**
 * Finds where a page of the site takes an image from. Astro copies the images
 * of the plugin into the site. It needs a path from the file with the image,
 * without a query. Images out of the plugin and in formats that Astro does not
 * read come from GitHub. Astro stops on a percent sign that starts no escape,
 * so an address that stays gets it escaped.
 *
 * @param source - Path of the image as the file has it.
 * @param file - Absolute path of the file with the image.
 * @param options - Places of the files of the plugin.
 * @returns Path of the image from the file, starting with a dot, or an address.
 */
export function resolvePageImage(
  source: string,
  file: string,
  options: LinkOptions,
): string {
  let { documentationDirectory, repository, root } = options
  let target = getTarget(source, file, options)
  if (target === null || isUnknown(target, options)) {
    return source.replaceAll(LONE_PERCENT_PATTERN, '%25')
  }
  let isCopied =
    ASTRO_IMAGE_PATTERN.test(target.path) &&
    [root, documentationDirectory].some(directory => {
      let from = toRepositoryPath(directory, options)
      return !OUTSIDE_PATTERN.test(getRelativePath(from, target.path))
    })
  if (repository !== null && !isCopied) {
    return getGitHubUrl(target, repository.directory, repository.rawUrl)
  }
  let directory = path.posix.dirname(toRepositoryPath(file, options))
  let relative = getRelativePath(directory, target.path)
  return encodeURI(relative.startsWith('../') ? relative : `./${relative}`)
}

/**
 * Finds where a link of a Markdown file of the plugin leads on the site or on
 * GitHub, as the link works on GitHub: from the directory of the file, or from
 * the root of the repository when it starts with a slash. A link to a mutator
 * page, such as `./promise-all.md`, goes to the page of the mutator; a link to
 * the changelog or the contributing guide goes to its community page. A link to
 * another file, such as `../index.ts`, goes to the file on GitHub when the
 * repository is known, and so does a link above the root of the repository,
 * such as `../../issues`; without the repository the file is not on the site,
 * so the link has no address. The hash and the query of a link stay, except
 * that the anchor GitHub gives a heading of the changelog, such as `#v110`,
 * becomes the id the site gives it, such as `#v1.1.0`, also in links inside the
 * changelog. Other links stay as they are: absolute ones, other links inside
 * the page and links from the root to a page of the site, such as
 * `/guide/getting-started`.
 *
 * @param href - Link as the file has it.
 * @param file - Absolute path of the file with the link.
 * @param options - Places of the files of the plugin and of its pages.
 * @returns The new link, the link as it is, or null for a link that should
 *   become its text.
 */
export function resolveLink(
  href: string,
  file: string,
  options: LinkOptions,
): string | null {
  if (href.startsWith('#') && file === options.changelogFile) {
    let { hash } = parseEnd(href)
    let id = getChangelogHash(hash, options)
    return id === hash ? href : id || '#'
  }
  let target = getTarget(href, file, options)
  if (
    target === null ||
    (href.startsWith('/') && isSitePage(target.path, options.base))
  ) {
    return href
  }
  let page = getPage(target.path, options)
  if (page !== null) {
    let hash =
      page === PAGES.changelog.path ?
        getChangelogHash(target.hash, options)
      : target.hash
    return `${options.getPageUrl(page)}${target.search}${hash}`
  }
  if (isUnknown(target, options)) {
    return href
  }
  let { repository } = options
  return (
    repository && getGitHubUrl(target, repository.directory, repository.blobUrl)
  )
}

/**
 * Finds where an image of a Markdown file of the plugin is on GitHub, for the
 * places that have no copy of the image, such as the Markdown versions of the
 * pages. Without the repository the image is nowhere outside the pages, so it
 * has no address, as a link to a file.
 *
 * @param source - Path of the image as the file has it.
 * @param file - Absolute path of the file with the image.
 * @param options - Places of the files of the plugin.
 * @returns The address of the image on GitHub, null for an image of the plugin
 *   without a repository, or the path as it is for an absolute address.
 */
export function resolveImage(
  source: string,
  file: string,
  options: LinkOptions,
): string | null {
  let target = getTarget(source, file, options)
  if (target === null || isUnknown(target, options)) {
    return source
  }
  let { repository } = options
  return (
    repository && getGitHubUrl(target, repository.directory, repository.rawUrl)
  )
}

/**
 * Finds the file of a mutator page that a link leads to, whether the docs have
 * the file or not.
 *
 * @param href - Link as the file has it.
 * @param file - Absolute path of the file with the link.
 * @param options - Places of the files of the plugin.
 * @returns Name of the file in the docs directory, such as `promise-all.md`, or
 *   null for a link that leads elsewhere.
 */
export function getDocumentationFile(
  href: string,
  file: string,
  options: LinkOptions,
): string | null {
  let target = getTarget(href, file, options)
  if (target === null) {
    return null
  }
  let page = getPage(target.path, options)
  return page?.startsWith(`${PAGES.mutators.path}/`) ?
      path.posix.basename(target.path)
    : null
}

/**
 * Pairs the anchor that GitHub gives each heading of a changelog with the id
 * that the site gives it. GitHub drops the dots of a version and keeps the
 * emoji of a title as a hyphen, such as `#v110` and `#-features-1`, while the
 * site gives the same headings the ids `v1.1.0` and `v1.1.0-features`.
 *
 * @param markdown - Text of the changelog.
 * @returns Id on the site by the anchor on GitHub; an empty id for the title of
 *   the file, which the page replaces with its own.
 */
function mapChangelogAnchors(markdown: string): Map<string, string> {
  let root = fromMarkdown(markdown, {
    mdastExtensions: [gfmFromMarkdown()],
    extensions: [gfm()],
  }) as { children: ChangelogNode[] }
  let headings = root.children.flatMap(node => getHeadings(node))
  let anchors = getGitHubAnchors(
    headings.map(heading => getGitHubText(heading)),
  )
  let title = root.children[findTitle(root.children)]
  cleanChangelog(root)
  let ids = new Map<string, string>()
  for (let [index, heading] of headings.entries()) {
    let id = heading.data?.hProperties?.['id']
    if (typeof id === 'string') {
      ids.set(anchors[index]!, id)
    } else if (heading === title) {
      ids.set(anchors[index]!, '')
    }
  }
  return ids
}

/**
 * Finds the page of the site that shows a file.
 *
 * @param target - Path of the file from the root of the repository.
 * @param options - Places of the files of the plugin.
 * @returns Path of the page from the base, such as `mutators/promise-all`, or
 *   null for a file without a page.
 */
function getPage(target: string, options: LinkOptions): string | null {
  let { documentationDirectory, contributingFile, changelogFile } = options
  if (changelogFile && target === toRepositoryPath(changelogFile, options)) {
    return PAGES.changelog.path
  }
  if (
    contributingFile &&
    target === toRepositoryPath(contributingFile, options)
  ) {
    return PAGES.contributing.path
  }
  let documentation = toRepositoryPath(documentationDirectory, options)
  if (path.posix.dirname(target) !== documentation || !target.endsWith('.md')) {
    return null
  }
  let name = encodeURIComponent(path.posix.basename(target, '.md'))
  return `${PAGES.mutators.path}/${name}`
}

/**
 * Finds the file that a link leads to.
 *
 * @param href - Link as the file has it.
 * @param file - Absolute path of the file with the link.
 * @param options - Places of the files of the plugin.
 * @returns The file with the query and the hash of the link, or null for an
 *   absolute link, a link inside the page and a link with an encoded slash,
 *   which names no file.
 */
function getTarget(
  href: string,
  file: string,
  options: LinkOptions,
): Target | null {
  let link = FILE_PATTERN.exec(href)?.[0]
  if (link === undefined) {
    return null
  }
  let names = link.split(/[/\\]/u).map(name => decodeName(name))
  if (names.some(name => name.includes('/'))) {
    return null
  }
  let directory =
    names[0] === '' ? '' : path.posix.dirname(toRepositoryPath(file, options))
  let { search, hash } = parseEnd(href.slice(link.length))
  return { path: path.posix.join(directory, ...names), search, hash }
}

/**
 * Tells whether a link that starts with a slash names a page of the site rather
 * than a file of the repository, with the base of the site or without it.
 *
 * @param target - Path of the link without the slash.
 * @param base - Path the site is served under.
 * @returns Whether the site has a page at such a path.
 */
function isSitePage(target: string, base: string): boolean {
  let pages = Object.values(PAGES).map(page => page.path)
  return ['/', base].some(root => {
    let page = path.posix.relative(root, `/${target}`)
    return (
      page === '' ||
      pages.some(name => name === page) ||
      (path.posix.dirname(page) === PAGES.mutators.path &&
        isName(path.posix.basename(page)))
    )
  })
}

/**
 * Finds the hash of a link to a heading of the changelog.
 *
 * @param hash - Hash of the link, such as `#v110`, or an empty string.
 * @param options - Places of the files of the plugin, with a changelog.
 * @returns The hash of the id the site gives the heading with this anchor on
 *   GitHub, such as `#v1.1.0`; an empty string for the title of the file; the
 *   hash as it is for another anchor and for a changelog without the ids.
 */
function getChangelogHash(hash: string, options: LinkOptions): string {
  if (hash === '' || !options.hasSiteIds) {
    return hash
  }
  let anchors = getChangelogAnchors(options.changelogFile!)
  let id = anchors.get(decodeName(hash.slice(1)))
  if (id === undefined) {
    return hash
  }
  return id && parseEnd(`#${id}`).hash
}

/**
 * Reads the anchors of the headings of the changelog, parsing the changelog
 * again only when its text changes, as during development.
 *
 * @param file - Absolute path of the changelog.
 * @returns Id on the site by the anchor on GitHub; no anchors when the file
 *   cannot be read.
 */
function getChangelogAnchors(file: string): Map<string, string> {
  let text: string
  try {
    text = readFileSync(file, 'utf8')
  } catch {
    return new Map()
  }
  if (cachedAnchors?.text !== text) {
    cachedAnchors = { ids: mapChangelogAnchors(text), text }
  }
  return cachedAnchors.ids
}

/**
 * Finds the path from a directory to a file of the repository or above it.
 * Node.js counts relative paths from the working directory and cannot go above
 * the root of the disk, so in a directory such as `/` a link that leads out of
 * the repository would lose a part of its way. The paths get enough parents
 * here to be the same everywhere, with a name that no file has.
 *
 * @param directory - Path of the directory from the root of the repository.
 * @param file - Path of the file from the root of the repository.
 * @returns Path of the file from the directory, empty for the directory itself.
 */
function getRelativePath(directory: string, file: string): string {
  let parents = '/\0'.repeat(`${directory}/${file}`.split('/').length)
  return path.posix.relative(
    path.posix.join(parents, directory),
    path.posix.join(parents, file),
  )
}

/**
 * Builds the address of a file of the repository on GitHub, as a browser finds
 * it from the page of the file with the link. So a path above the root of the
 * repository leads to another page of GitHub, such as the issues.
 *
 * @param target - File with the query and the hash of the link.
 * @param directory - Path of the plugin inside the repository.
 * @param url - Address of the plugin root on GitHub.
 * @returns Encoded address of the file, also of one out of the plugin root.
 */
function getGitHubUrl(target: Target, directory: string, url: string): string {
  let file = encodePath(getRelativePath(directory, target.path))
  let { href } = new URL(file, url)
  return `${href}${target.search}${target.hash}`
}

/**
 * Finds the path of a file of the plugin inside the repository. Without a
 * repository the plugin root counts as its root.
 *
 * @param file - Absolute path of the file.
 * @param options - Places of the files of the plugin.
 * @returns Path with `/` between segments, `.` for the root of the repository.
 */
function toRepositoryPath(
  file: string,
  { repository, root }: LinkOptions,
): string {
  return path.posix.join(
    repository?.directory ?? '',
    path.relative(root, file).split(path.sep).join('/'),
  )
}

/**
 * Lists the headings in a part of a Markdown tree.
 *
 * @param node - Node to search.
 * @returns The node itself when it is a heading, else the headings under it, in
 *   document order.
 */
function getHeadings(node: ChangelogNode): ChangelogNode[] {
  if (node.type === 'heading') {
    return [node]
  }
  return (node.children ?? []).flatMap(child => getHeadings(child))
}

/**
 * Decodes a name in an address: a segment of a path or an anchor. A percent
 * sign that starts no escape stands for itself, as in a browser.
 *
 * @param name - Name with percent escapes.
 * @returns The decoded name, or the name as it is when its escapes are not
 *   UTF-8.
 */
function decodeName(name: string): string {
  try {
    return decodeURIComponent(name.replaceAll(LONE_PERCENT_PATTERN, '%25'))
  } catch {
    return name
  }
}

/**
 * Tells whether nothing is known of the place that a link leads to: a path out
 * of the plugin whose repository is unknown.
 *
 * @param target - File that the link leads to.
 * @param options - Places of the files of the plugin.
 * @returns Whether the link has to stay as it is.
 */
function isUnknown(target: Target, options: LinkOptions): boolean {
  return options.repository === null && OUTSIDE_PATTERN.test(target.path)
}

/**
 * Reads the end of a link and encodes it for an address.
 *
 * @param end - Query and hash of the link, or an empty string.
 * @returns Address with the query and the hash.
 */
function parseEnd(end: string): URL {
  return new URL(end, 'file:///')
}
