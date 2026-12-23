import type { TitleNode } from './remove-title'

import { getGitHubSlug, getGitHubText } from './get-github-anchors'
import { getUniqueIds } from './get-unique-ids'
import { findTitle } from './remove-title'

/**
 * Finds the id for the heading that a page shows instead of the title of its
 * file: the anchor of the title on GitHub, so a link such as `[Back to
 * top](#contributing)` works on the page too.
 *
 * @param children - Nodes at the top of the tree of the file.
 * @returns Id that no other element of the page has, or null for a file without
 *   a title.
 */
export function getTitleId(children: readonly TitleNode[]): string | null {
  let title = children[findTitle(children)]
  if (title === undefined) {
    return null
  }
  let [id] = getUniqueIds([getGitHubSlug(getGitHubText(title))])
  return id!
}
