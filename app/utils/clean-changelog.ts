import { getGitHubText } from './get-github-anchors'
import { levelReleases } from './level-releases'
import { getUniqueIds } from './get-unique-ids'
import { getHtmlIds } from './get-html-ids'
import { getTitleId } from './get-title-id'

/**
 * Node of the Markdown tree of a changelog with the fields the cleanup reads
 * and changes. The cleanup does not depend on the `mdast` types.
 */
export interface ChangelogNode {
  data?: { hProperties?: Record<string, unknown> }
  children?: ChangelogNode[]
  depth?: number
  value?: string
  type: string
}

/**
 * Matches an emoji inside a grapheme, including flags and key sequences.
 * Ordinary digits, hashes and asterisks are not emoji on their own.
 */
const EMOJI_PATTERN =
  /[\p{Extended_Pictographic}\p{Regional_Indicator}\u{20E3}]/u

/**
 * The release generator marks breaking changes at the start of list items.
 */
const BREAKING_PATTERN = /^⚠[\u{FE0E}\u{FE0F}]?\s*/u

/**
 * Characters that the id of a heading of the changelog does not keep.
 */
const SLUG_PATTERN = /[^\p{Letter}\p{Number}\-._]+/gu

let segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' })

/**
 * Cleans the Markdown tree of a changelog as mootant.org cleans Mootant's:
 * removes decorative emoji, marks breaking changes in words and gives the
 * headings of each release stable ids, such as `v1.2.0` for the release and
 * `v1.2.0-features` for a section of it. A version is a second level heading,
 * whatever level it has in the file, and the breaking changes that changelogen
 * lists under a fourth level heading become a section of their release. Code
 * and link destinations stay as they are. The pages and the links to the
 * changelog share this cleanup, so the links lead to the ids of the page.
 *
 * @param root - Root of the tree, changed in place.
 * @param titleId - Id that the page gives its own heading in place of the title
 *   of the file. Read from the title by default, so a tree that has lost its
 *   title needs it.
 */
export function cleanChangelog(
  root: { children: ChangelogNode[] },
  titleId: string | null = getTitleId(root.children),
): void {
  for (let node of root.children) {
    cleanText(node, false)
  }
  levelReleases(root.children, [1, 3, 4, 5, 6])
  let version = ''
  let headings = root.children.filter(
    ({ depth, type }) => type === 'heading' && depth !== 1,
  )
  let slugs = headings.map(heading => {
    let title = getGitHubText(heading).toLowerCase()
    if (title === 'breaking changes' && heading.depth === 4) {
      heading.depth = 3
    }
    let slug = title.replaceAll(SLUG_PATTERN, '-').replaceAll(/^-+|-+$/gu, '')
    if (heading.depth === 2) {
      version = slug
      return slug
    }
    return version ? `${version}-${slug}` : slug
  })
  let taken = root.children.flatMap(node => getHtmlIds(node))
  if (titleId !== null) {
    taken.push(titleId)
  }
  let ids = getUniqueIds(slugs, taken)
  for (let [index, heading] of headings.entries()) {
    heading.data = { hProperties: { id: ids[index] } }
  }
}

/**
 * Removes whole emoji graphemes from visible text, preserving code and link
 * destinations. Grapheme segmentation keeps joiners, skin tones and variation
 * selectors from being left behind after removing the visible character.
 *
 * @param node - Markdown node to clean.
 * @param inList - Whether the node belongs to a list item.
 */
function cleanText(node: ChangelogNode, inList: boolean): void {
  if (node.type === 'text') {
    let value =
      inList ?
        node.value!.replace(BREAKING_PATTERN, 'Breaking change: ')
      : node.value!
    let graphemes = Array.from(
      segmenter.segment(value),
      ({ segment }) => segment,
    )
    let kept = graphemes.filter(segment => !EMOJI_PATTERN.test(segment))
    let text = kept.join('')
    node.value = kept[0] === graphemes[0] ? text : text.trimStart()
    return
  }
  if (node.children !== undefined) {
    for (let child of node.children) {
      cleanText(child, inList || node.type === 'listItem')
    }
  }
}
