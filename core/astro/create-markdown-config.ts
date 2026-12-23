import type { AstroUserConfig } from 'astro'

import {
  transformerNotationHighlight,
  transformerNotationDiff,
} from '@shikijs/transformers'
import {
  rehypeHeadingIds,
  rehypeShiki,
  unified,
} from '@astrojs/markdown-remark'
import { rehypeSearchSections, shikiTheme } from '@mootant/design'
import rehypeExternalLinks from 'rehype-external-links'
import remarkSectionize from 'remark-sectionize'

import type { Project } from '../project/types'

import { transformerNoTimeLimit } from '../../app/utils/transformer-no-time-limit'
import { transformerMetaNotation } from '../markdown/transformer-meta-notation'
import { rehypeHeadingAnchors } from '../markdown/rehype-heading-anchors'
import { rehypeMutantChanges } from '../markdown/rehype-mutant-changes'
import { remarkRemoveTitle } from '../markdown/remark-remove-title'
import { rehypeCopyButtons } from '../markdown/rehype-copy-buttons'
import { remarkKillSection } from '../markdown/remark-kill-section'
import { rehypeUniqueIds } from '../markdown/rehype-unique-ids'
import { rehypeChangelog } from '../markdown/rehype-changelog'
import { remarkChangelog } from '../markdown/remark-changelog'
import { remarkPageLead } from '../markdown/remark-page-lead'
import { rehypeTables } from '../markdown/rehype-tables'
import { remarkLinks } from '../markdown/remark-links'
import { createSiteData } from './create-site-data'

/**
 * Builds the Markdown settings of the site: the plugins of the docs of
 * mootant.org in their order, after one that turns the relative links of the
 * plugin docs into links of the site and one that drops the title of each file,
 * which the pages show on their own, with one that gives the headings ids that
 * the page does not have yet, and code colors from `@mootant/design` with no
 * time limit for a line. Shiki runs as the first rehype plugin, as Astro would
 * run it, rather than through `syntaxHighlight`: Astro warns about Shiki
 * whenever the content security policy is on, while the policy of the site
 * allows the inline styles of Shiki.
 *
 * @param project - Resolved project.
 * @returns The `markdown` setting of Astro.
 */
export function createMarkdownConfig(
  project: Project,
): NonNullable<AstroUserConfig['markdown']> {
  let { repository } = createSiteData(project)
  return {
    processor: unified({
      rehypePlugins: [
        [
          rehypeShiki,
          {
            transformers: [
              transformerNoTimeLimit(),
              transformerNotationDiff({
                matchAlgorithm: 'v3',
              }),
              transformerNotationHighlight({
                matchAlgorithm: 'v3',
              }),
              transformerMetaNotation(),
            ],
            theme: shikiTheme,
          },
        ],
        [
          rehypeExternalLinks,
          {
            rel: ['noopener', 'noreferrer'],
            target: '_blank',
          },
        ],
        [rehypeChangelog, { file: project.changelogFile }],
        rehypeUniqueIds,
        rehypeHeadingIds,
        rehypeSearchSections,
        rehypeHeadingAnchors,
        rehypeCopyButtons,
        rehypeMutantChanges,
        rehypeTables,
      ],
      remarkPlugins: [
        [
          remarkLinks,
          {
            documentationDirectory: project.documentationDirectory,
            contributingFile: project.contributingFile,
            changelogFile: project.changelogFile,
            root: project.root,
            base: project.base,
            repository,
          },
        ],
        remarkRemoveTitle,
        [
          remarkChangelog,
          { file: project.changelogFile, siteName: project.siteName },
        ],
        [remarkPageLead, { changelogFile: project.changelogFile }],
        remarkKillSection,
        remarkSectionize,
      ],
    }),
    syntaxHighlight: false,
  }
}
