/**
 * Arrow with the spaces around it. In ASCII, it means the same.
 */
const ARROW_PATTERN = /^\s*(?:→|->)\s*$/u

/**
 * Tells whether a node is the arrow between a code and its mutant, as in `a +
 * b` → `a - b`.
 *
 * @param node - Node of a Markdown or an HTML tree, if there is one.
 * @returns True for a text with nothing but an arrow.
 */
export function isArrow(
  node: { value?: string; type: string } | undefined,
): boolean {
  return node?.type === 'text' && ARROW_PATTERN.test(node.value!)
}
