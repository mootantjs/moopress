import { fromMarkdown } from 'mdast-util-from-markdown'
import { gfmFromMarkdown } from 'mdast-util-gfm'
import { gfm } from 'micromark-extension-gfm'

import { getGitHubText } from './get-github-anchors'
import { levelReleases } from './level-releases'
import { isVersion } from './is-version'

/**
 * Node of a Markdown tree with the fields that tell the title of a file from
 * the nodes before it.
 */
export interface TitleNode {
  /**
   * Nodes inside the node, such as the text of a heading.
   */
  children?: TitleNode[]

  /**
   * Level of a heading.
   */
  depth?: number

  /**
   * Text of a node without children.
   */
  value?: string

  /**
   * Kind of the node, such as `heading`.
   */
  type: string
}

/**
 * Byte order mark, which the parser skips, so the positions of the nodes come
 * one character early when the text starts with it.
 */
const BYTE_ORDER_MARK = '\u{FEFF}'

/**
 * End of the line of a heading and the blank lines after it.
 */
const BLANK_LINES_PATTERN = /^(?:\r\n?|\n)(?:[\t ]*(?:\r\n?|\n))*/u

/**
 * HTML node that holds only comments, such as `<!-- markdownlint-disable -->`.
 */
const COMMENT_PATTERN = /^<!--[\s\S]*-->$/u

/**
 * Drops the title of a Markdown file: a first level heading, ATX or setext,
 * that starts the file after blank lines and HTML comments, with the blank
 * lines after it. The pages of the site show a title of their own, so the
 * Markdown versions of the pages start with that title instead. Releases of a
 * changelog with versions on the first level go one level down under that
 * title, as on the page. Other text stays as it is, the comments too, and so
 * does a file that starts with something else.
 *
 * @param markdown - Text of the file.
 * @returns The text without the title, or the text as it is.
 */
export function removeTitle(markdown: string): string {
  let mark = markdown.startsWith(BYTE_ORDER_MARK) ? BYTE_ORDER_MARK : ''
  let text = markdown.slice(mark.length)
  let { children } = fromMarkdown(text, {
    mdastExtensions: [gfmFromMarkdown()],
    extensions: [gfm()],
  })
  let index = findTitle(children)
  let title = children[index]
  let headings = children.filter(node => node.type === 'heading')
  for (let { position, depth } of levelReleases(headings, [1]).toReversed()) {
    let { start, end } = position!
    let heading = text.slice(start.offset, end.offset)
    text = `${text.slice(0, start.offset)}${setLevel(heading, depth)}${text.slice(end.offset)}`
  }
  if (title === undefined) {
    return `${mark}${text}`
  }
  let { start, end } = title.position!
  let before = index === 0 ? '' : text.slice(0, start.offset)
  let after = text.slice(end.offset).replace(BLANK_LINES_PATTERN, '')
  let result = `${before}${after}`
  return result.trim() === '' ? '' : result
}

/**
 * Finds the title of a Markdown file: a first level heading that starts the
 * file. HTML comments may come before it, such as `<!-- markdownlint-disable
 * -->` or the notice of a generated file, since they show nothing. A version is
 * not a title: semantic-release starts a changelog with the last release, such
 * as `# [2.0.0]`.
 *
 * @param children - Nodes at the top of the tree of the file.
 * @returns Index of the title among the nodes, or -1 without a title.
 */
export function findTitle(children: readonly TitleNode[]): number {
  let index = children.findIndex(node => !isComment(node))
  let node = children[index]
  return (
      node?.type === 'heading' &&
        node.depth === 1 &&
        !isVersion(getGitHubText(node))
    ) ?
      index
    : -1
}

/**
 * Writes a heading on another level. The result is an ATX heading, since a
 * setext one has only two levels.
 *
 * @param heading - Markdown of the heading, ATX or setext.
 * @param level - New level of the heading.
 * @returns Markdown of the heading in one line.
 */
function setLevel(heading: string, level: number): string {
  let marks = '#'.repeat(level)
  if (heading.startsWith('#')) {
    return heading.replace(/^#+/u, marks)
  }
  let lines = heading.split(/\r\n?|\n/u).slice(0, -1)
  return `${marks} ${lines.map(line => line.trim()).join(' ')}`
}

/**
 * Checks whether a node is an HTML comment, which a page does not show.
 *
 * @param node - Node at the top of the tree.
 * @returns Whether the node holds only HTML comments.
 */
function isComment(node: TitleNode): boolean {
  return node.type === 'html' && COMMENT_PATTERN.test(node.value!.trim())
}
