/**
 * Node of a Markdown or an HTML tree with the fields the search reads.
 */
interface TreeNode {
  /**
   * Nodes inside the node.
   */
  children?: TreeNode[]

  /**
   * Text of the node, for one with text such as raw HTML.
   */
  value?: string

  /**
   * Kind of the node: `html` or `raw` for raw HTML.
   */
  type: string
}

/**
 * Id in a tag of raw HTML, such as `<a id="setup">`.
 */
const ID_PATTERN = /\sid\s*=\s*["']?(?<id>[^\s"'>]+)/giu

/**
 * Lists the ids that raw HTML gives its elements, such as `<a id="setup"></a>`
 * before a heading. Links from other places lead to them, so the headings of
 * the page cannot have the same ids.
 *
 * @param node - Tree of a page before its raw HTML is parsed.
 * @returns Ids in the order of the page.
 */
export function getHtmlIds(node: TreeNode): string[] {
  if (node.type === 'html' || node.type === 'raw') {
    return [...node.value!.matchAll(ID_PATTERN)].map(
      match => match.groups!['id']!,
    )
  }
  return (node.children ?? []).flatMap(child => getHtmlIds(child))
}
