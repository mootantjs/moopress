import wordmark from '@mootant/design/branding/wordmark.svg?raw'
import colors from '@mootant/design/styles/colors.css?raw'
import logo from '@mootant/design/branding/logo.svg?raw'
import { ImageResponse } from 'takumi-js/response'
import { readFile } from 'node:fs/promises'

import { escapeHtml } from './escape-html'

/**
 * Text of the Open Graph image of a page.
 */
export interface OpenGraphCard {
  /**
   * Text under the title, cut after four lines, on the home page after three.
   */
  description?: string

  /**
   * Whether the card is the one of the home page: a smaller title that wraps,
   * the description under it in capitals and a bigger logo.
   */
  home?: boolean

  /**
   * Line above the title: the section of the page.
   */
  label?: string

  /**
   * Name of the plugin, such as `React Plugin`, next to the wordmark of
   * Mootant.
   */
  site?: string

  /**
   * Title of the page. On one line it gets smaller when it is too long for the
   * card, while a title of the home page or of more than 30 characters wraps.
   */
  title: string
}

/**
 * Font files of the card: Sora for the text and JetBrains Mono for the labels.
 */
export interface OpenGraphFonts {
  /**
   * Absolute path of Sora Regular.
   */
  regular: string

  /**
   * Absolute path of Sora Bold.
   */
  bold: string

  /**
   * Absolute path of JetBrains Mono.
   */
  mono: string
}

/**
 * Longest title in characters that keeps the usual style of the card: on one
 * line it gets no smaller than about 45 pixels, and on the home page it takes
 * three lines at most. A longer one would get too small to read or push the
 * text out of the card.
 */
const TITLE_LIMIT = 30

/**
 * Color token in a fill, such as `var(--color-content-primary)`, with an
 * optional fallback color: `var(--color-content-primary, #16171b)`.
 */
const TOKEN_PATTERN = /var\((?<token>--[\w-]+)(?:,[^)]*)?\)/gu

/**
 * Layout of the card. Colors come from the tokens of the dark theme, fonts from
 * the files of `@mootant/design`.
 */
const STYLES = `
  .card {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    inline-size: 100%;
    block-size: 100%;
    padding-block: 72px;
    padding-inline: 80px;
    font-family: Sora;
    color: var(--color-content-primary);
    background: var(--color-background-primary);
  }

  .header {
    display: flex;
    gap: 40px;
    align-items: center;
    justify-content: space-between;
  }

  .wordmark {
    display: grid;
    flex-shrink: 0;
    inline-size: 280px;
  }

  .site {
    min-inline-size: 0;
    overflow: hidden;
    font: 600 24px / 1.4 'JetBrains Mono';
    color: var(--color-content-secondary);
    text-overflow: ellipsis;
    text-align: end;
    text-transform: uppercase;
    white-space: nowrap;
  }

  .body {
    display: flex;
    gap: 64px;
    align-items: flex-end;
  }

  .content {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-inline-size: 0;
  }

  .label {
    margin-block-end: 20px;
    font: 600 24px / 1.4 'JetBrains Mono';
    color: var(--color-content-brand);
    text-transform: uppercase;
  }

  .title {
    font-size: 88px;
    font-weight: 600;
    line-height: 1.15;
    white-space: pre;
    text-fit: shrink;
  }

  .description {
    margin-block-start: 24px;
    font-size: 30px;
    line-height: 1.5;
    color: var(--color-content-secondary);
    text-wrap: pretty;
    overflow-wrap: anywhere;
    line-clamp: 4;
  }

  .logo {
    display: grid;
    flex-shrink: 0;
    inline-size: 220px;
  }

  .layer {
    display: flex;
    grid-area: 1 / 1;
  }

  .layer svg {
    inline-size: 100%;
  }

  .home .title {
    font-size: 72px;
    white-space: normal;
    text-wrap: balance;
    line-clamp: 3;
  }

  .home .description {
    margin-block-start: 28px;
    font: 600 24px / 1.4 'JetBrains Mono';
    text-transform: uppercase;
    line-clamp: 3;
  }

  .long .title {
    font-size: 52px;
    white-space: normal;
    text-wrap: balance;
    overflow-wrap: anywhere;
    line-clamp: 2;
  }

  .home.long .title {
    line-clamp: 3;
  }

  .home .logo {
    align-self: center;
    inline-size: 260px;
  }
`

/**
 * Colors of the site without `color-scheme`, which Takumi does not support and
 * warns about.
 */
let tokens = colors.replaceAll(/color-scheme:[^;]+;/gu, '')

/**
 * Writes the markup of the Open Graph image of a page, which Takumi draws with
 * the styles of the card. Text of the page is escaped, so it shows as written.
 *
 * @param card - Text of the image.
 * @returns HTML of the card.
 */
export function getOpenGraphMarkup({
  description,
  label,
  title,
  home,
  site,
}: OpenGraphCard): string {
  let isLong = title.length > TITLE_LIMIT
  return `
    <div class="card${home ? ' home' : ''}${isLong ? ' long' : ''}" data-theme="dark">
      <div class="header">
        <div class="wordmark">${getLayers(wordmark)}</div>
        ${site ? `<div class="site">${escapeHtml(site)}</div>` : ''}
      </div>
      <div class="body">
        <div class="content">
          ${label ? `<div class="label">${escapeHtml(label)}</div>` : ''}
          <div class="title">${escapeHtml(title)}</div>
          ${description ? `<div class="description">${escapeHtml(description)}</div>` : ''}
        </div>
        <div class="logo">${getLayers(logo)}</div>
      </div>
    </div>
  `
}

/**
 * Draws the Open Graph image of a page, 1200 by 630 pixels, in the dark theme
 * of the site: the wordmark and the name of the site at the top, the text of
 * the page at the bottom and the logo next to it.
 *
 * @param card - Text of the image.
 * @param fonts - Font files of the card.
 * @returns Response with the PNG image.
 */
export function renderOpenGraph(
  card: OpenGraphCard,
  fonts: OpenGraphFonts,
): ImageResponse {
  return new ImageResponse(getOpenGraphMarkup(card), {
    fonts: [
      { data: () => readFile(fonts.regular), name: 'Sora', weight: 400 },
      { data: () => readFile(fonts.bold), name: 'Sora', weight: 700 },
      { data: () => readFile(fonts.mono), name: 'JetBrains Mono' },
    ],
    css: [tokens, STYLES],
    emoji: false,
    height: 630,
    width: 1200,
  })
}

/**
 * Splits an SVG image of `@mootant/design` into layers, one for each color
 * token its paths are filled with. Takumi draws an SVG image without the style
 * sheets, so a token in a fill would come out in its fallback color. In its
 * layer, a path fills with `currentColor`, and the layer takes the token as its
 * color.
 *
 * @param image - Markup of the SVG image.
 * @returns Markup of the layers, from the bottom one up.
 */
function getLayers(image: string): string {
  let svg = image.slice(image.indexOf('<svg'), image.indexOf('</svg>') + 6)
  let names = new Set(
    Array.from(svg.matchAll(TOKEN_PATTERN), match => match.groups!['token']!),
  )
  return [...names]
    .map(name => {
      let layer = svg.replaceAll(TOKEN_PATTERN, (_, token: string) =>
        token === name ? 'currentColor' : 'none',
      )
      return `<div class="layer" style="color: var(${name})">${layer}</div>`
    })
    .join('')
}
