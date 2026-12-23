import type { RemarkPlugin } from '@astrojs/markdown-remark'

import { readdirSync } from 'node:fs'
import path from 'node:path'

import type { LinkOptions as FileLinkOptions } from '../../app/utils/resolve-link'
import type { AddressResolver } from '../../app/utils/get-html-changes'
import type { MarkdownNode } from './markdown-node'

import {
  getDocumentationFile,
  resolvePageImage,
  resolveImage,
  resolveLink,
} from '../../app/utils/resolve-link'
import {
  resolveSourceSet,
  getHtmlChanges,
} from '../../app/utils/get-html-changes'
import { applyChanges } from '../../app/utils/apply-changes'
import { readTags } from '../../app/utils/read-tags'
import { warnAbout } from './warn-about'

/**
 * Where the files of the plugin are on disk and where the site is served.
 */
export type LinkOptions = Omit<FileLinkOptions, 'getPageUrl' | 'hasSiteIds'>

/**
 * Page with what the change of one node needs from the rest of it.
 */
interface Page extends AddressResolver {
  /**
   * Finds where Astro takes an image from: a path that starts with a dot or an
   * address.
   */
  resolvePageImage(source: string): string

  /**
   * Definitions in the order of the text. Markdown uses the first one of a
   * label.
   */
  definitions: LinkNode[]
}

/**
 * Node of the Markdown tree with the title of links, images and definitions.
 */
interface LinkNode extends MarkdownNode {
  children?: LinkNode[]
  title?: string | null
}

/**
 * Makes the links and the images of a page work on the site, as they work on
 * GitHub. A link to a mutator page, such as `./promise-all.md`, goes to its
 * page on the site, such as `/mutators/promise-all`; a link to the changelog or
 * the contributing guide goes to its community page. A link to another file of
 * the repository, such as `../index.ts`, goes to the file on GitHub when the
 * repository is known; without the repository the file is not on the site, so
 * the link becomes its text. The hash and the query of a link stay, and the
 * anchor GitHub gives a heading of the changelog becomes the id the site gives
 * it. Other links stay as they are: absolute ones, other links inside the page
 * and links of a page without a file. A link to a mutator page that the docs do
 * not have gets a warning.
 *
 * Astro copies the images of the plugin into the site, also an `<img>` that is
 * not inside other HTML. Every other image in raw HTML, such as in `<picture>`,
 * leads to its file on GitHub.
 *
 * @param places - Places of the files of the plugin.
 * @returns Transformer that changes the links and the images of a page.
 */
export let remarkLinks: RemarkPlugin<[LinkOptions]> = places => {
  let options: FileLinkOptions = {
    ...places,
    getPageUrl: page => `${places.base}${page}`,
    hasSiteIds: true,
  }
  return (tree, { path: file }) => {
    if (!file) {
      return
    }
    let root = tree as LinkNode
    let links = new Map<string, string>()
    let page: Page = {
      resolveLink: href => {
        let name = getDocumentationFile(href, file, options)
        if (name !== null && !links.has(name)) {
          links.set(name, href)
        }
        return resolveLink(href, file, options)
      },
      definitions: getNodes(root).filter(node => node.type === 'definition'),
      resolvePageImage: source => resolvePageImage(source, file, options),
      resolveImage: source => resolveImage(source, file, options),
    }
    changeNode(root, page)
    warnAboutMissingPages(links, file, places.documentationDirectory)
  }
}

/**
 * Changes a node and the nodes inside it. A reference becomes a link or an
 * image with the address of its definition, since a link and an image with one
 * definition lead to different places.
 *
 * @param node - Node to change in place.
 * @param page - Definitions of the page and functions that find its addresses.
 * @returns The node with new addresses, or the text of a link without one.
 */
function changeNode(node: LinkNode, page: Page): LinkNode[] {
  if (node.children !== undefined) {
    node.children = node.children.flatMap(child => changeNode(child, page))
  }
  let { title, url } =
    page.definitions.find(
      definition => definition.identifier === node.identifier,
    ) ?? node
  switch (node.type) {
    case 'imageReference':
    case 'image':
      return [
        { ...node, url: page.resolvePageImage(url!), type: 'image', title },
      ]
    case 'linkReference':
    case 'link': {
      let address = page.resolveLink(url!)
      return address === null ?
          node.children!
        : [{ ...node, type: 'link', url: address, title }]
    }
    case 'html':
      return [changeHtml(node, page)]
    default:
      return [node]
  }
}

/**
 * Turns the attributes of an `<img>` into properties for Astro. Astro makes the
 * file as small as a size in pixels, so dense screens get a second file, twice
 * as large, unless the image has files for them. Astro has no sizes in percent,
 * so a width goes to the style, where it does the same.
 *
 * @param attributes - Attributes of the tag by name, without `src`.
 * @param page - Functions that find the addresses.
 * @returns Properties under the names of the attributes.
 */
function getImageProperties(
  attributes: Record<string, string>,
  page: Page,
): Record<string, unknown> {
  let { height = '', width = '', srcset, ...rest } = attributes
  let properties: Record<string, unknown> = {
    ...rest,
    ...(srcset !== undefined && { srcset: resolveSourceSet(srcset, page) }),
  }
  if (width.includes('%')) {
    let styles = [`width: ${width}`, rest['style']]
    return { ...properties, style: styles.filter(Boolean).join('; ') }
  }
  let size = { height: toPixels(height), width: toPixels(width) }
  let hasSize = size.height !== undefined || size.width !== undefined
  return {
    ...properties,
    ...size,
    ...(hasSize && srcset === undefined && { densities: [1, 2] }),
  }
}

/**
 * Changes the addresses in raw HTML. An `<img>` with nothing around it becomes
 * an image of Markdown when its file belongs to the plugin, so Astro copies the
 * file and reports a missing one, as for `![]()`.
 *
 * @param node - Node with raw HTML.
 * @param page - Functions that find the addresses.
 * @returns The node with new addresses, or an image.
 */
function changeHtml(node: LinkNode, page: Page): LinkNode {
  let html = node.value!
  let [tag] = readTags(html)
  if (tag?.name === 'img' && html.slice(tag.start, tag.end) === html.trim()) {
    let { src: source = '', ...attributes } = Object.fromEntries(
      tag.attributes.map(({ value, name }) => [name, value]),
    )
    let url = page.resolvePageImage(source.trim())
    if (url.startsWith('.')) {
      let hProperties = getImageProperties(attributes, page)
      return { data: { hProperties }, type: 'image', url }
    }
  }
  return { ...node, value: applyChanges(html, getHtmlChanges(html, page)) }
}

/**
 * Warns about links to mutator pages that the docs do not have. The names are
 * compared with the list of the files, since macOS finds a file by its name in
 * any letter case, while GitHub does not.
 *
 * @param links - First link to each page by the name of the file of the page.
 * @param file - Absolute path of the file with the links.
 * @param directory - Absolute path of the directory with the mutator pages. One
 *   that cannot be read gives no warnings.
 */
function warnAboutMissingPages(
  links: Map<string, string>,
  file: string,
  directory: string,
): void {
  let files: string[]
  try {
    files = readdirSync(directory)
  } catch {
    return
  }
  for (let [name, href] of links) {
    if (!files.includes(name)) {
      warnAbout(
        file,
        `The link ${href} leads to no page, because ${path.basename(directory)} has no ${name}. Check the spelling and the letter case, or add the page.`,
      )
    }
  }
}

/**
 * Reads a size of an image as browsers do: `300px` is 300 pixels.
 *
 * @param size - Value of `width` or `height`.
 * @returns Size in pixels, or undefined for a value without one, such as `auto`
 *   or a height in percent, and for a size that Astro cannot make.
 */
function toPixels(size: string): undefined | number {
  let pixels = Number.parseFloat(size)
  return pixels > 0 && !size.includes('%') ? pixels : undefined
}

/**
 * Lists a node and every node under it.
 *
 * @param node - Root of the tree.
 * @returns Nodes in document order.
 */
function getNodes(node: LinkNode): LinkNode[] {
  return [node, ...(node.children ?? []).flatMap(child => getNodes(child))]
}
