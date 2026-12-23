import { ImageResponse } from 'takumi-js/response'
import { describe, expect, it, vi } from 'vitest'
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import { measure } from 'takumi-js'

import type {
  OpenGraphFonts,
  OpenGraphCard,
} from '../../../app/utils/render-open-graph'

import {
  getOpenGraphMarkup,
  renderOpenGraph,
} from '../../../app/utils/render-open-graph'

vi.mock(import('takumi-js/response'), { spy: true })

/**
 * Places of the texts on a card in pixels.
 */
interface Layout {
  /**
   * Texts from the top down, each with its lines.
   */
  texts: {
    lines: { height: number; right: number; text: string }[]
    bottom: number
    top: number
  }[]

  /**
   * Bottom of the wordmark.
   */
  headerBottom: number

  /**
   * Left side of the logo.
   */
  logoLeft: number
}

let require = createRequire(import.meta.url)

/**
 * Font files of `@mootant/design`, as `virtual:moopress/paths` gives them.
 */
const FONTS: OpenGraphFonts = {
  regular: require.resolve('@mootant/design/fonts/sora-regular.woff2'),
  mono: require.resolve('@mootant/design/fonts/jetbrains-mono.woff2'),
  bold: require.resolve('@mootant/design/fonts/sora-bold.woff2'),
}

/**
 * Description that takes more lines than a card shows.
 */
const LONG_DESCRIPTION =
  'Find the gaps in your tests of data loading. The plugin breaks requests, caches, retries and cancellation the way real bugs do, and shows which of them your tests do not notice at all, one page at a time.'

/**
 * Word that is wider than a card and has no place for a line to break.
 */
const LONG_WORD = 'VeryLongName'.repeat(16)

/**
 * First bytes of every PNG file.
 */
const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10]

/**
 * Lays out a card as its image shows it.
 *
 * @param card - Text of the image.
 * @returns Bottom of the wordmark, left side of the logo and the text elements
 *   from the top down with their lines.
 */
async function getLayout(card: OpenGraphCard): Promise<Layout> {
  renderOpenGraph(card, FONTS)
  let [markup, options] = vi.mocked(ImageResponse).mock.lastCall!
  let { children } = await measure(markup, options)
  let [header, body] = children
  let [content, logo] = body!.children
  let texts = [...header!.children.slice(1), ...content!.children]
  return {
    texts: texts.map(({ transform, height, runs }) => ({
      lines: runs.map(run => ({
        right: transform[4] + run.x + run.width,
        height: run.height,
        text: run.text,
      })),
      bottom: transform[5] + height,
      top: transform[5],
    })),
    headerBottom: header!.transform[5] + header!.height,
    logoLeft: logo!.transform[4],
  }
}

/**
 * Reads the image of a response with its size from the PNG header.
 *
 * @param response - Response with a PNG image.
 * @returns The first bytes of the file and the size of the image.
 */
async function readImage(
  response: Response,
): Promise<{ signature: number[]; height: number; width: number }> {
  let image = new Uint8Array(await response.arrayBuffer())
  let view = new DataView(image.buffer, image.byteOffset, image.byteLength)
  return {
    signature: [...image.slice(0, PNG_SIGNATURE.length)],
    height: view.getUint32(20),
    width: view.getUint32(16),
  }
}

/**
 * Lists the elements of the card with their text, in their order, without the
 * layers of the wordmark and the logo.
 *
 * @param markup - HTML of the card.
 * @returns Class and text of each element with text.
 */
function getTexts(markup: string): [string, string][] {
  return Array.from(
    markup.matchAll(/<div class="(?<name>[a-z]+)">(?<text>[^<]+)<\/div>/gu),
    match => [match.groups!['name']!, match.groups!['text']!],
  )
}

describe('getOpenGraphMarkup', () => {
  it('writes the escaped name of the plugin, section, title and description', () => {
    let markup = getOpenGraphMarkup({
      description: 'Removes `await` & keeps <the> call.',
      site: 'Mootant <Example> & "Async" Plugin',
      title: 'a<very>-long-name & "more"',
      label: 'Mutators & <More>',
    })

    expect(markup).toContain('<div class="card" data-theme="dark">')
    expect(getTexts(markup)).toStrictEqual([
      ['site', 'Mootant &lt;Example&gt; &amp; &quot;Async&quot; Plugin'],
      ['label', 'Mutators &amp; &lt;More&gt;'],
      ['title', 'a&lt;very&gt;-long-name &amp; &quot;more&quot;'],
      ['description', 'Removes `await` &amp; keeps &lt;the&gt; call.'],
    ])
    expect(markup).toContain('<div class="wordmark"><div class="layer"')
    expect(markup).toContain('<div class="logo"><div class="layer"')
  })

  it('writes the card of the home page without the name and a section', () => {
    let markup = getOpenGraphMarkup({
      description: 'Async mutators for Mootant',
      title: 'Example Plugin',
      home: true,
    })

    expect(markup).toContain('<div class="card home" data-theme="dark">')
    expect(getTexts(markup)).toStrictEqual([
      ['title', 'Example Plugin'],
      ['description', 'Async mutators for Mootant'],
    ])
  })

  it('leaves out the description when the page has none', () => {
    expect(getTexts(getOpenGraphMarkup({ title: 'Mutators' }))).toStrictEqual([
      ['title', 'Mutators'],
    ])
  })
})

describe('renderOpenGraph', () => {
  it('draws the card of the home page as a PNG image', async () => {
    let response = renderOpenGraph(
      {
        description: 'Async mutators for Mootant',
        title: 'Example Plugin',
        home: true,
      },
      FONTS,
    )

    expect(response.headers.get('content-type')).toBe('image/png')
    await expect(readImage(response)).resolves.toStrictEqual({
      signature: PNG_SIGNATURE,
      height: 630,
      width: 1200,
    })
  })

  it('draws the markup of the card with the fonts of the design', async () => {
    let card = {
      description: 'Removes await before a call.',
      site: 'Example Plugin',
      title: 'await-removal',
      label: 'Mutators',
    }

    renderOpenGraph(card, FONTS)

    expect(ImageResponse).toHaveBeenLastCalledWith(
      getOpenGraphMarkup(card),
      expect.objectContaining({ emoji: false, height: 630, width: 1200 }),
    )
    let [, options] = vi.mocked(ImageResponse).mock.lastCall!
    let fonts = options!.fonts as {
      data(): Promise<Buffer>
      weight?: number
      name: string
    }[]
    expect(fonts.map(({ weight, name }) => ({ weight, name }))).toStrictEqual([
      { name: 'Sora', weight: 400 },
      { name: 'Sora', weight: 700 },
      { name: 'JetBrains Mono', weight: undefined },
    ])
    await expect(
      Promise.all(fonts.map(font => font.data())),
    ).resolves.toStrictEqual(
      await Promise.all(
        [FONTS.regular, FONTS.bold, FONTS.mono].map(file => readFile(file)),
      ),
    )
  })

  it('draws the card of a page with the name of the plugin and a section', async () => {
    let response = renderOpenGraph(
      {
        description: 'Removes await before a call.',
        title: 'a-very-long-name-of-a-mutator',
        site: 'Example Plugin',
        label: 'Mutators',
      },
      FONTS,
    )

    await expect(readImage(response)).resolves.toStrictEqual({
      signature: PNG_SIGNATURE,
      height: 630,
      width: 1200,
    })
  })

  it.each<[string, OpenGraphCard]>([
    [
      'a name of three lines',
      { title: 'Server Side Rendering Mutators', home: true },
    ],
    [
      'a name of wide letters',
      { title: 'WWWWWWW WWWWWWW WWWWWWW WWWWWW', home: true },
    ],
    [
      'a name of many words',
      {
        title: 'Asynchronous Data Loading, Caching and Cancellation Plugin',
        home: true,
      },
    ],
    ['a name of one word', { title: LONG_WORD, home: true }],
    [
      'a page title of many words',
      { title: 'Changes the return value of asynchronous iterators' },
    ],
    ['a page title of one word', { title: LONG_WORD }],
  ])('keeps %s inside the card and readable', async (_, card) => {
    let { headerBottom, logoLeft, texts } = await getLayout({
      ...(!card.home && { label: 'Mutators' }),
      description: LONG_DESCRIPTION,
      ...card,
    })
    let title = texts.at(-2)!
    let lines = texts.flatMap(text => text.lines)

    expect(texts[0]!.top - headerBottom).toBeGreaterThan(40)
    expect(texts.at(-1)!.bottom).toBeLessThanOrEqual(630 - 72)
    expect(Math.min(...title.lines.map(line => line.height))).toBeGreaterThan(
      50,
    )
    expect(lines.filter(line => line.right > logoLeft)).toStrictEqual([])
  })

  it.each<OpenGraphCard>([
    {
      title: 'Asynchronous Data Loading, Caching and Cancellation Plugin',
      home: true,
    },
    { title: 'Changes the return value of asynchronous iterators' },
    { title: 'Server Side Rendering Mutators', home: true },
  ])('shows all words of the title "$title"', async card => {
    let { texts } = await getLayout(card)

    expect(texts[0]!.lines.map(line => line.text).join(' ')).toBe(card.title)
  })

  it('shrinks a title of up to 30 characters and wraps a longer one', async () => {
    let longest = await getLayout({ title: 'a'.repeat(30) })
    let longer = await getLayout({ title: 'a'.repeat(31) })
    let word = await getLayout({ title: 'Internationalization', home: true })

    expect(longest.texts[0]!.lines).toHaveLength(1)
    expect(longer.texts[0]!.lines).toHaveLength(2)
    expect(word.texts[0]!.lines).toHaveLength(1)
  })

  it('cuts a word that is wider than the name of the plugin or the description', async () => {
    let { logoLeft, texts } = await getLayout({
      title: 'await-removal',
      description: LONG_WORD,
      site: LONG_WORD,
    })
    let site = texts[0]!
    let description = texts[2]!

    expect(site.lines.at(-1)!.text).toBe('…')
    expect(site.lines.at(-1)!.right).toBeLessThanOrEqual(1200 - 80)
    expect(description.lines.at(-1)!.text).toBe('…')
    expect(
      description.lines.filter(line => line.right > logoLeft),
    ).toStrictEqual([])
  })
})
