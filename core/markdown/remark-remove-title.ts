import type { RemarkPlugin } from '@astrojs/markdown-remark'

import type { MarkdownNode } from './markdown-node'

import { levelReleases } from '../../app/utils/level-releases'
import { getTitleId } from '../../app/utils/get-title-id'
import { findTitle } from '../../app/utils/remove-title'

/**
 * Drops the title of a page: a first level heading that starts its file, after
 * HTML comments such as `<!-- markdownlint-disable -->`, which a file has so
 * that it reads well on GitHub. The template of every page shows a title of its
 * own, such as the title in the frontmatter of a mutator page, so the page
 * keeps one `h1`, and the lead and the first line of the changelog come right
 * after it. That `h1` gets the anchor that the dropped title has on GitHub: the
 * plugin passes it as `titleId` in the frontmatter, so links such as `[Back to
 * top](#contributing)` lead to the title of the page. A version is not a title
 * and becomes a second level heading, and any other first level heading further
 * down stays.
 *
 * @returns Transformer that drops the title of a page.
 */
export let remarkRemoveTitle: RemarkPlugin = () => (tree, file) => {
  let { children } = tree as { children: MarkdownNode[] }
  let titleId = getTitleId(children)
  if (titleId !== null) {
    children.splice(findTitle(children), 1)
    file.data.astro = {
      ...file.data.astro,
      frontmatter: { ...file.data.astro?.frontmatter, titleId },
    }
  }
  levelReleases(children, [1])
}
