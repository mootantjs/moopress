import { fromHtml } from 'hast-util-from-html'

/**
 * Open tag of raw HTML.
 */
export interface Tag {
  /**
   * Attributes in their order, without repeated ones, which browsers ignore.
   */
  attributes: Attribute[]

  /**
   * Offset of its first character.
   */
  start: number

  /**
   * Name of the element in lower case, such as `img`.
   */
  name: string

  /**
   * Offset after its last character.
   */
  end: number
}

/**
 * Attribute of an open tag.
 */
interface Attribute {
  /**
   * Value without its quotes and with its character references decoded.
   */
  value: string

  /**
   * Offset of its first character.
   */
  start: number

  /**
   * Name in lower case, such as `srcset`.
   */
  name: string

  /**
   * Offset after its last character.
   */
  end: number
}

/**
 * Node of the tree that the parser returns.
 */
type HtmlNode = ReturnType<typeof fromHtml>['children'][number]

/**
 * Element of the tree that the parser returns.
 */
type HtmlElement = Extract<HtmlNode, { type: 'element' }>

/**
 * Name of an attribute, the first thing in its source. In broken HTML it can
 * start with an equals sign.
 */
const NAME_PATTERN = /.[^\t\n\f\r =]*/su

/**
 * Lists the open tags of raw HTML in Markdown, read as Astro and browsers read
 * them: with quotes of both kinds or none, and without the tags in comments and
 * scripts, which are text. The HTML can be a part of an element, such as an
 * open tag alone.
 *
 * @param html - Raw HTML.
 * @returns Each open tag with its attributes.
 */
export function readTags(html: string): Tag[] {
  let root = fromHtml(html, { fragment: true, verbose: true })
  /* The parser repeats an element that another one closes too early, such as a
     link around a block, so the place of a tag tells the tags apart. */
  let tags = new Map<number, Tag>()
  for (let { properties, tagName, data } of getElements(root.children)) {
    /* The parser adds elements that have no tag, such as `tbody`. */
    if (!data?.position) {
      continue
    }
    let { properties: places, opening } = data.position
    tags.set(opening!.start.offset!, {
      attributes: Object.entries(places!).map(([property, place]) => {
        let start = place!.start.offset!
        let end = place!.end.offset!
        return {
          name: NAME_PATTERN.exec(html.slice(start, end))![0].toLowerCase(),
          value: [properties[property]].flat().join(' '),
          start,
          end,
        }
      }),
      start: opening!.start.offset!,
      end: opening!.end.offset!,
      name: tagName,
    })
  }
  return [...tags.values()]
}

/**
 * Lists the elements of a tree.
 *
 * @param nodes - Nodes to search.
 * @returns The elements among the nodes and under them, also in templates.
 */
function getElements(nodes: readonly HtmlNode[]): HtmlElement[] {
  return nodes.flatMap(node =>
    node.type === 'element' ?
      [
        node,
        ...getElements(node.children),
        ...getElements(node.content?.children ?? []),
      ]
    : [],
  )
}
