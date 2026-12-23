import type { RemarkPlugin } from '@astrojs/markdown-remark'

import type { MarkdownNode } from './markdown-node'

import { cleanChangelog } from '../../app/utils/clean-changelog'

/**
 * Which file is the changelog and how the site is named.
 */
export interface ChangelogOptions {
  /**
   * Absolute path of the changelog, or null without one.
   */
  file: string | null

  /**
   * Full name of the site, such as `Mootant React Plugin`, for the line that
   * starts the changelog.
   */
  siteName: string
}

/**
 * Renders the changelog of the plugin as mootant.org renders Mootant's: without
 * decorative emoji, with breaking changes marked in words, with stable anchors
 * for the sections of each release, such as `v1.2.0-features`, and with a line
 * on what the page is right under the title of the page. The title of the file
 * is gone by then, since the page shows its own. Runs before section grouping,
 * heading collection and search indexing. Other files stay as they are, and a
 * changelog in another format than the one of changelogen keeps its notes.
 *
 * @param options - Changelog and name of the site.
 * @returns Transformer scoped to the changelog.
 */
export let remarkChangelog: RemarkPlugin<[ChangelogOptions]> =
  options => (tree, file) => {
    if (file.path !== options.file) {
      return
    }
    let root = tree as { children: MarkdownNode[] }
    let titleId: unknown = file.data.astro?.frontmatter?.['titleId']
    cleanChangelog(root, typeof titleId === 'string' ? titleId : undefined)
    root.children.unshift({
      children: [
        {
          value: `What’s new in ${options.siteName}, release by release.`,
          type: 'text',
        },
      ],
      type: 'paragraph',
    })
  }
