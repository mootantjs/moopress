/**
 * Node of the Markdown tree that the docs plugins change. The plugins do not
 * depend on the `mdast` types, so it lists only the fields they use.
 */
export interface MarkdownNode {
  data?: { hProperties?: Record<string, unknown> }
  children?: MarkdownNode[]
  meta?: string | null
  identifier?: string
  spread?: boolean
  depth?: number
  value?: string
  url?: string
  type: string
}
