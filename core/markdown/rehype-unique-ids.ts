import type { RehypePlugin } from '@astrojs/markdown-remark'

import type { HastNode } from './wrap-elements'

import { getGitHubSlug } from '../../app/utils/get-github-anchors'
import { getUniqueIds } from '../../app/utils/get-unique-ids'
import { getHtmlIds } from '../../app/utils/get-html-ids'

/**
 * Elements whose ids the table of contents and the search link to.
 */
const HEADING_PATTERN = /^h[1-6]$/u

/**
 * Gives every heading of a page an id: its anchor on GitHub, as Astro does. But
 * Astro gives a heading of an emoji an empty id, and it does not know the other
 * ids of the page, such as `main-content` of the template, the anchor of the
 * dropped title, an id in raw HTML or an id that another plugin gave. Such a
 * heading gets an id of its own, so every link of the table of contents and of
 * the search leads to its heading. Runs before `rehypeHeadingIds`, which
 * collects the ids.
 *
 * @returns Transformer that gives the headings of a page their ids.
 */
export let rehypeUniqueIds: RehypePlugin = () => (tree, file) => {
  let titleId: unknown = file.data.astro?.frontmatter?.['titleId']
  let taken = getHtmlIds(tree)
  if (typeof titleId === 'string') {
    taken.push(titleId)
  }
  let headings: HastNode[] = []

  function collect(node: HastNode): void {
    let id = node.properties?.['id']
    if (typeof id === 'string') {
      taken.push(id)
    } else if (
      node.tagName !== undefined &&
      HEADING_PATTERN.test(node.tagName)
    ) {
      headings.push(node)
    }
    if (node.children !== undefined) {
      for (let child of node.children) {
        collect(child)
      }
    }
  }

  collect(tree)
  let ids = getUniqueIds(
    headings.map(heading => getGitHubSlug(getTitle(heading))),
    taken,
  )
  for (let [index, heading] of headings.entries()) {
    heading.properties = { ...heading.properties, id: ids[index] }
  }
}

/**
 * Reads the text of a heading without the tags of raw HTML in it.
 *
 * @param node - Heading or a node inside it.
 * @returns Text of the node and its children.
 */
function getTitle(node: HastNode): string {
  if (node.type === 'raw') {
    return ''
  }
  return node.value ?? node.children!.map(child => getTitle(child)).join('')
}
