import type {
  MarkdownHeading,
  RehypePlugins,
  RemarkPlugins,
} from '@astrojs/markdown-remark'

import {
  transformerNotationHighlight,
  transformerNotationDiff,
} from '@shikijs/transformers'
import { readFileSync, readdirSync } from 'node:fs'
import { unified } from '@astrojs/markdown-remark'
import { shikiTheme } from '@mootant/design'
import { pathToFileURL } from 'node:url'
import path from 'node:path'

import { transformerNoTimeLimit } from '../../app/utils/transformer-no-time-limit'
import { resolveDependency } from '../../core/astro/resolve-dependency'

/**
 * Page as a test sees it.
 */
interface RenderedPage {
  /**
   * Frontmatter after the plugins, with the search sections.
   */
  frontmatter: Record<string, unknown>

  /**
   * Headings that Astro collects for the table of contents.
   */
  headings: MarkdownHeading[]

  /**
   * HTML with each icon as `<svg icon="name"/>`, its own attributes kept, and
   * without the colors of the code.
   */
  html: string
}

/**
 * Plugins of a test renderer.
 */
interface RendererOptions {
  /**
   * Plugins of the Markdown tree.
   */
  remarkPlugins?: RemarkPlugins

  /**
   * Plugins of the HTML tree.
   */
  rehypePlugins?: RehypePlugins

  /**
   * Whether Shiki colors code blocks, with the transformers of the site.
   */
  highlight?: boolean
}

/**
 * Attributes that every icon of `@mootant/design` has.
 */
const ICON_ATTRIBUTES =
  ' xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"'

/**
 * Directory with the icons of `@mootant/design`.
 */
let iconDirectory = path.join(resolveDependency('@mootant/design'), 'icons')

/**
 * Names of the icons by their shapes.
 */
let icons = new Map(
  readdirSync(iconDirectory).map(file => [
    getShape(readFileSync(path.join(iconDirectory, file), 'utf8')),
    path.basename(file, '.svg'),
  ]),
)

/**
 * Prepares the Markdown processor of Astro with the plugins under test, as
 * Astro prepares it for the site.
 *
 * @param options - Plugins and highlighting.
 * @returns Function that renders Markdown, as the file at the given path when
 *   one is given.
 */
export async function createRenderer(
  options: RendererOptions = {},
): Promise<(markdown: string, file?: string) => Promise<RenderedPage>> {
  let renderer = await unified({
    rehypePlugins: options.rehypePlugins,
    remarkPlugins: options.remarkPlugins,
  }).createRenderer({
    shikiConfig: {
      transformers: [
        transformerNoTimeLimit(),
        transformerNotationDiff({ matchAlgorithm: 'v3' }),
        transformerNotationHighlight({ matchAlgorithm: 'v3' }),
      ],
      theme: shikiTheme,
    },
    syntaxHighlight: options.highlight ? 'shiki' : false,
  })
  return async (markdown, file) => {
    let { metadata, code } = await renderer.render(markdown, {
      fileURL: file === undefined ? undefined : pathToFileURL(file),
    })
    return {
      html: code
        .replaceAll(
          /<svg(?<attributes>[^>]*)>[\s\S]*?<\/svg>/gu,
          (svg, attributes: string) => {
            let name = icons.get(getShape(svg))
            let own = attributes.replace(ICON_ATTRIBUTES, '')
            return `<svg icon="${name}"${own}/>`
          },
        )
        .replaceAll(/ style="[^"]*"/gu, ''),
      frontmatter: metadata.frontmatter,
      headings: metadata.headings,
    }
  }
}

/**
 * Reads the shape of an icon, which tells the icons apart.
 *
 * @param svg - Markup of the icon.
 * @returns Data of its paths.
 */
function getShape(svg: string): string {
  return [...svg.matchAll(/\bd="(?<data>[^"]*)"/gu)]
    .map(match => match.groups!['data'])
    .join(' ')
}
