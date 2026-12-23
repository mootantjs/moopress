import type { ChangelogNode } from './clean-changelog'

import { getGitHubText } from './get-github-anchors'
import { isVersion } from './is-version'

/**
 * Moves the releases of a changelog to the levels that the pages give them: a
 * heading with a version to the second level and the headings of its sections
 * with it, so the topmost of them come to the third level. A release goes on up
 * to the next version, to a heading of the first level or to one of the second
 * level that is not under the version. So it has the headings on the level of
 * its version too: standard-version writes `### Bug Fixes` after `### 1.0.1`.
 *
 * @param nodes - Nodes at the top of the tree of the file, changed in place.
 * @param levels - Levels of the version headings to move.
 * @returns Headings whose level changed, in the order of the file.
 */
export function levelReleases<Node extends ChangelogNode>(
  nodes: readonly Node[],
  levels: readonly number[],
): Node[] {
  let headings = nodes.filter(node => node.type === 'heading')
  let moves = new Map<Node, number>()
  for (let [index, version] of headings.entries()) {
    let depth = version.depth!
    if (!levels.includes(depth) || !isVersion(getGitHubText(version))) {
      continue
    }
    let rest = headings.slice(index + 1)
    let end = rest.findIndex(
      heading =>
        heading.depth! <= Math.min(depth, 2) ||
        isVersion(getGitHubText(heading)),
    )
    let sections = end === -1 ? rest : rest.slice(0, end)
    let top = Math.min(...sections.map(section => section.depth!))
    moves.set(version, 2)
    for (let section of sections) {
      moves.set(section, Math.min(section.depth! + 3 - top, 6))
    }
  }
  let moved = [...moves].filter(([heading, level]) => heading.depth !== level)
  for (let [heading, level] of moved) {
    heading.depth = level
  }
  return moved.map(([heading]) => heading)
}
