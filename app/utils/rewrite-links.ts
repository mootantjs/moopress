import type { CompileContext, Extension, Token } from 'mdast-util-from-markdown'

import { fromMarkdown } from 'mdast-util-from-markdown'
import { gfmFromMarkdown } from 'mdast-util-gfm'
import { gfm } from 'micromark-extension-gfm'

import type { AddressResolver } from './get-html-changes'
import type { LinkOptions } from './resolve-link'
import type { Change } from './apply-changes'

import { resolveImage, resolveLink } from './resolve-link'
import { getHtmlChanges } from './get-html-changes'
import { applyChanges } from './apply-changes'

/**
 * Markdown file with what the change of one node needs from the rest of it.
 */
interface Source {
  /**
   * Where the destination of a link, an image or a definition stands in the
   * text, together with the angle brackets around it.
   */
  destinations: Map<LinkNode, Range>

  /**
   * Labels of the definitions that images use.
   */
  images: Set<undefined | string>

  /**
   * Functions that find the new addresses.
   */
  resolver: AddressResolver

  /**
   * Definitions in the order of the text. Markdown uses the first one of a
   * label.
   */
  definitions: LinkNode[]

  /**
   * Text of the file.
   */
  markdown: string
}

/**
 * Node of the Markdown tree with the fields the rewrite reads.
 */
interface LinkNode {
  /**
   * Where the node starts and ends in the text.
   */
  position?: { start: { offset?: number }; end: { offset?: number } }

  /**
   * Nodes inside the node.
   */
  children?: LinkNode[]

  /**
   * Label of a definition or a reference.
   */
  identifier?: string

  /**
   * Raw HTML without the marks of the quotes and lists that its lines are in.
   */
  value?: string

  /**
   * Destination of a link, an image or a definition.
   */
  url?: string

  /**
   * Kind of the node, such as `link`.
   */
  type: string
}

/**
 * Part of the text: the offsets of its first character and after the last one.
 */
type Range = Pick<Change, 'start' | 'end'>

/**
 * Byte order mark, which the parser skips, so the positions of the nodes come
 * one character early when the text starts with it.
 */
const BYTE_ORDER_MARK = '\u{FEFF}'

/**
 * End of the line of a definition, which goes away with a definition that has
 * the line to itself.
 */
const DEFINITION_END_PATTERN = /^[\t ]*(?:\r\n?|\n|$)/u

/**
 * End of a line, which `split` keeps.
 */
const LINE_END_PATTERN = /(?<lineEnd>\r\n?|\n)/u

/**
 * Changes the links of a Markdown file of the plugin the way the pages of the
 * site change them, and keeps the rest of the text as it is. A link that the
 * site shows as text becomes its text, and its definition goes away. An image
 * of the repository leads to the file on GitHub, since the Markdown version has
 * no copy of it; without the repository it becomes its alternative text. The
 * addresses in raw HTML change too. Links in code stay. The file is read with
 * GitHub Flavored Markdown, as the pages read it.
 *
 * @param markdown - Text of the file.
 * @param file - Absolute path of the file.
 * @param options - Places of the files of the plugin and of its pages.
 * @returns The text with new links.
 */
export function rewriteLinks(
  markdown: string,
  file: string,
  options: LinkOptions,
): string {
  if (markdown.startsWith(BYTE_ORDER_MARK)) {
    let rest = rewriteLinks(markdown.slice(1), file, options)
    return `${BYTE_ORDER_MARK}${rest}`
  }
  let destinations = new Map<LinkNode, Range>()
  let nodes = getNodes(
    fromMarkdown(markdown, {
      mdastExtensions: [gfmFromMarkdown(), recordDestinations(destinations)],
      extensions: [gfm()],
    }),
  )
  let source: Source = {
    resolver: {
      resolveImage: address =>
        escapeAddress(address, resolveImage(address, file, options)),
      resolveLink: href =>
        escapeAddress(href, resolveLink(href, file, options)),
    },
    images: new Set(
      nodes
        .filter(node => node.type === 'imageReference')
        .map(node => node.identifier),
    ),
    definitions: nodes.filter(node => node.type === 'definition'),
    destinations,
    markdown,
  }
  return applyChanges(
    markdown,
    nodes.flatMap(node => getChanges(node, source)),
  )
}

/**
 * Puts the text of a link or an image in its place, as written in the file, so
 * its emphasis and escapes stay.
 *
 * @param node - Link, image or a reference to one.
 * @param source - The file of the node.
 * @returns Changes around the text. The text of a link keeps its own changes,
 *   such as of an image in it.
 */
function toText(node: LinkNode, { destinations, markdown }: Source): Change[] {
  let start = getStart(node)
  let end = getEnd(node)
  if (node.type === 'link' || node.type === 'linkReference') {
    let [first] = node.children!
    return first === undefined ?
        [{ text: '', start, end }]
      : [
          { end: getStart(first), text: '', start },
          { start: getEnd(node.children!.at(-1)!), text: '', end },
        ]
  }
  let text = markdown.slice(start, end)
  /* In a reference such as `![alt]`, without a label of its own, the text ends
     at the last bracket, where the index -1 of a missing `][` leads as well. */
  let textEnd =
    node.type === 'image' ?
      text.lastIndexOf('](', destinations.get(node)!.start - start)
    : text.lastIndexOf('][')
  return [{ text: text.slice(2, textEnd), start, end }]
}

/**
 * Finds the changes of one node, without those of the nodes inside it.
 *
 * @param node - Node of the tree.
 * @param source - The file of the node.
 * @returns Changes of the text.
 */
function getChanges(node: LinkNode, source: Source): Change[] {
  switch (node.type) {
    case 'imageReference':
    case 'linkReference': {
      let definition = source.definitions.find(
        ({ identifier }) => identifier === node.identifier,
      )
      return resolveNode(definition!, source) === null ?
          toText(node, source)
        : []
    }
    case 'definition':
    case 'image':
    case 'link': {
      let url = resolveNode(node, source)
      if (url === node.url) {
        return []
      }
      if (url !== null) {
        return [changeDestination(node, url, source)]
      }
      return node.type === 'definition' ?
          [removeDefinition(node, source)]
        : toText(node, source)
    }
    case 'html':
      return getRawChanges(node, source)
    default:
      return []
  }
}

/**
 * Removes a definition. A definition on lines of its own goes away with these
 * lines, while one inside a quote leaves the marks of the quote.
 *
 * @param node - Definition whose link has no address on the site.
 * @param source - The file of the node.
 * @returns Change that removes the definition.
 */
function removeDefinition(node: LinkNode, { markdown }: Source): Change {
  let start = getStart(node)
  let end = getEnd(node)
  let lineStart =
    Math.max(
      markdown.lastIndexOf('\n', start),
      markdown.lastIndexOf('\r', start),
    ) + 1
  if (markdown.slice(lineStart, start).trim() !== '') {
    return { text: '', start, end }
  }
  let [lineEnd] = DEFINITION_END_PATTERN.exec(markdown.slice(end))!
  return { end: end + lineEnd.length, start: lineStart, text: '' }
}

/**
 * Finds the changes of the addresses in raw HTML. The lines of the HTML can
 * have the marks of a quote or a list before them in the text. Spaces in place
 * of the marks keep the offsets.
 *
 * @param node - Node with raw HTML.
 * @param source - The file of the node.
 * @returns Changes of the attributes with addresses.
 */
function getRawChanges(
  node: LinkNode,
  { markdown, resolver }: Source,
): Change[] {
  let offset = getStart(node)
  let lines = node.value!.split(LINE_END_PATTERN)
  let html = markdown
    .slice(offset, getEnd(node))
    .split(LINE_END_PATTERN)
    .map((line, index) => lines[index]!.trimStart().padStart(line.length))
    .join('')
  return getHtmlChanges(html, resolver).map(({ start, text, end }) => ({
    start: offset + start,
    end: offset + end,
    text,
  }))
}

/**
 * Extends the parser so that it tells where the destinations stand in the text.
 * The tree has only the decoded addresses.
 *
 * @param destinations - Filled with the place of the destination of each node
 *   that has one.
 * @returns Extension of `mdast-util-from-markdown`.
 */
function recordDestinations(destinations: Map<LinkNode, Range>): Extension {
  function record(this: CompileContext, { start, end }: Token): undefined {
    let node = this.stack.at(-1) as LinkNode
    destinations.set(node, { start: start.offset, end: end.offset })
  }
  return {
    exit: { definitionDestination: record, resourceDestination: record },
  }
}

/**
 * Puts a new address in place of the destination of a node.
 *
 * @param node - Link, image or definition.
 * @param url - Address on the site or on GitHub.
 * @param source - The file of the node.
 * @returns The change, which keeps the angle brackets around the address.
 */
function changeDestination(
  node: LinkNode,
  url: string,
  { destinations, markdown }: Source,
): Change {
  let { start, end } = destinations.get(node)!
  /* Markdown would decode a query such as `?a&copy;` once more. */
  let text = url.replaceAll(/&(?=#?\w+;)/gu, '&amp;')
  return { text: markdown[start] === '<' ? `<${text}>` : text, start, end }
}

/**
 * Encodes the characters of a new address that could end it in Markdown or in a
 * cell of a table.
 *
 * @param address - Address as the file has it.
 * @param url - Address on the site or on GitHub, the same address, or null.
 * @returns The address for Markdown. Null and the same address stay as they
 *   are.
 */
function escapeAddress(address: string, url: string | null): string | null {
  if (url === null || url === address) {
    return url
  }
  return url.replaceAll(
    /[()\\`|]/gu,
    character => `%${character.codePointAt(0)!.toString(16).toUpperCase()}`,
  )
}

/**
 * Finds the new address of a node.
 *
 * @param node - Link, image or definition.
 * @param source - The file of the node.
 * @returns The new address, the address as it is, or null for a node that
 *   should become its text.
 */
function resolveNode(
  node: LinkNode,
  { resolver, images }: Source,
): string | null {
  return node.type === 'image' || images.has(node.identifier) ?
      resolver.resolveImage(node.url!)
    : resolver.resolveLink(node.url!)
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

/**
 * Reads where a parsed node starts in the text.
 *
 * @param node - Node of the tree, which the parser gives a position.
 * @returns Offset of its first character.
 */
function getStart(node: LinkNode): number {
  return node.position!.start.offset!
}

/**
 * Reads where a parsed node ends in the text.
 *
 * @param node - Node of the tree, which the parser gives a position.
 * @returns Offset after its last character.
 */
function getEnd(node: LinkNode): number {
  return node.position!.end.offset!
}
