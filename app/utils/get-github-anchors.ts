import type { ChangelogNode } from './clean-changelog'

import { numberIds } from './get-unique-ids'

/**
 * Characters that GitHub drops from the text of a heading for its anchor: all
 * but letters, marks, digits, connectors such as `_`, spaces and hyphens.
 */
const GITHUB_DROPPED_PATTERN = /[^\p{Alphabetic}\p{M}\p{Nd}\p{Pc} -]/gu

/**
 * Reads the text of a heading as GitHub shows it, without the markup of raw
 * HTML.
 *
 * @param node - Node of the heading.
 * @returns Text of the node and its children.
 */
export function getGitHubText(node: ChangelogNode): string {
  if (node.type === 'html') {
    return ''
  }
  return (
    node.value ??
    (node.children ?? []).map(child => getGitHubText(child)).join('')
  )
}

/**
 * Turns the text of a heading into its anchor on GitHub, before GitHub numbers
 * the repeated ones.
 *
 * @param title - Text of the heading.
 * @returns Anchor; an empty string for a text without letters and spaces.
 */
export function getGitHubSlug(title: string): string {
  return title
    .toLowerCase()
    .replaceAll(GITHUB_DROPPED_PATTERN, '')
    .replaceAll(' ', '-')
}

/**
 * Gives a list of headings the anchors that GitHub gives them: the text in
 * lower case without punctuation and emoji, spaces turned into hyphens, and a
 * number after a repeated anchor, as `github-slugger` does.
 *
 * @param titles - Text of each heading, in document order.
 * @returns Anchor of each heading.
 */
export function getGitHubAnchors(titles: readonly string[]): string[] {
  return numberIds(titles.map(title => getGitHubSlug(title)))
}
