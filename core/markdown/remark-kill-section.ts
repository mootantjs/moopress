import type { RemarkPlugin } from '@astrojs/markdown-remark'

import type { MarkdownNode } from './markdown-node'

import { warnAbout } from './warn-about'
import { isArrow } from './is-arrow'
import { getText } from './get-text'

/**
 * Place of a code in a code block.
 */
interface Place {
  /**
   * Code block with the code.
   */
  block: MarkdownNode

  /**
   * The code as the block has it, maybe in several lines.
   */
  code: string

  /**
   * Text of the block before the code.
   */
  head: string
}

/**
 * Test that catches the mutant of an example.
 */
interface Catch {
  /**
   * Paragraph under the test on what it gives with the mutant.
   */
  verdict?: MarkdownNode

  /**
   * Code block of the test.
   */
  test?: MarkdownNode
}

/**
 * Mutant written as `before` → `after`.
 */
interface Mutant {
  /**
   * Code of the function that the mutant replaces.
   */
  before: string

  /**
   * Code of the mutant.
   */
  after: string
}

/**
 * Part of the section that the page marks.
 */
type Part = 'verdict' | 'mutant' | 'check'

/**
 * Title of the section of a mutator page that shows a test catching a mutant.
 */
const SECTION_TITLE = 'Kill a surviving mutant'

/**
 * How to write each part, so the page can mark it, in the order of the section.
 */
const ADVICE: [Part, string][] = [
  [
    'mutant',
    'Write the mutant as `before` → `after` above the test, with code that the function has in one place.',
  ],
  ['check', 'Check the result with `expect(` in the test.'],
  ['verdict', 'Start a paragraph after the test with "With the mutant".'],
]

/**
 * Line of a test that checks the result.
 */
const EXPECT_PATTERN = /\bexpect\(/u

/**
 * Comments of Shiki in the code of a block, such as `// [!code --]`.
 */
const COMMENT_PATTERN = /\[!code [^\]]*\]/gu

/**
 * Marks of a changed line that a page gives on its own.
 */
const CHANGE_PATTERN = /\[!code (?:--|\+\+)|(?:^|\s)(?:add|remove)=\d/u

/**
 * Marks of a highlighted line that a page gives on its own.
 */
const HIGHLIGHT_PATTERN = /\[!code h|(?:^|\s)highlight=\d/u

/**
 * Number of a line that the meta of a code block highlights.
 */
const HIGHLIGHTED_LINE_PATTERN = /(?<=(?:^|\s)highlight=[\d,]*)\d+/gu

/**
 * Characters with a meaning in a regular expression.
 */
const SYNTAX_PATTERN = /[$()*+./?[\\\]^{|}]/gu

/**
 * Parts of a code that a block may have spaces between: strings, whose own
 * spaces matter, and single characters. A sign at the start belongs to its
 * value, since `a - 1` has no `-1`.
 */
const PART_PATTERN =
  /(?:^[+-])?(?:(?<quote>["'`])(?:\\.|(?!\k<quote>)[^\\])*\k<quote>|\S)/gu

/**
 * Spaces inside a string, where a block may break the line. The ones next to
 * the quotes of the string are not among them: they may be all that it has.
 */
const INNER_SPACE_PATTERN = /(?<=.\S)\s+(?=\S.)/gsu

/**
 * Start of two characters that belong to one word, number, operator or tag,
 * such as `10`, `$1`, `0.5`, `=>` or `/>`.
 */
const JOINED_PATTERN = String.raw`[\w$]\w|\d\.\d|\.\d|[!%&*+\-/<=>?^|]=|[\-/<=]>|<\/|\?[.:]|\+\+|--|\*\*|<<|>>|&&|\|\||\?\?|\.\.|\/[*/]|\*\/`

/**
 * Place that is not inside a word, a number, an operator or a tag.
 */
const EDGE = `(?<!(?=${JOINED_PATTERN}).)`

/**
 * Such a place where a code may start. A quote right after a word closes a
 * string, so the comma of `['a', 'b']` is not the string `', '`.
 */
const START = String.raw`(?<!\w(?=["']))${EDGE}`

/**
 * Joins the parts of a section in a warning.
 */
const LIST_FORMAT = new Intl.ListFormat('en-GB')

/**
 * Shows the mutant of a mutator page in place, as mootant.org does. The section
 * has a function, a sentence with the mutant as `before` → `after`, the test
 * that catches it and a paragraph that starts with "With the mutant". The
 * function gets the mutant as `-` and `+` lines, the checks of the test stand
 * out and the paragraph becomes the verdict. The meta of the code blocks names
 * these lines for `transformerMetaNotation`, since a comment such as `// [!code
 * --]` would show as text in JSX children or in a template of Vue.
 *
 * Plugins write their pages in their own way, so the page gets each of the
 * three parts without the others, also in the steps of a list, and a section
 * with examples under headings of their own gets them in every example. A
 * warning tells how to write a part that no example has.
 *
 * @returns Transformer that changes the section of a page.
 */
export let remarkKillSection: RemarkPlugin = () => (tree, file) => {
  let { children } = tree as { children: MarkdownNode[] }
  let start = children.findIndex(
    node =>
      node.type === 'heading' &&
      node.depth === 2 &&
      getText(node) === SECTION_TITLE,
  )
  if (start === -1) {
    return
  }
  let examples: MarkdownNode[][] = [[]]
  let following = children.slice(start + 1)
  for (let node of following) {
    if (node.type !== 'heading') {
      examples.at(-1)!.push(...getBlocks(node))
    } else if (node.depth! > 2) {
      examples.push([])
    } else {
      break
    }
  }
  let marked = new Set(examples.flatMap(example => markExample(example)))
  let missing = ADVICE.filter(([part]) => !marked.has(part))
  if (missing.length > 0) {
    let parts = LIST_FORMAT.format(missing.map(([part]) => `the ${part}`))
    let advice = missing.map(([, sentence]) => sentence).join(' ')
    warnAbout(
      file.path,
      `The page cannot mark ${parts} in "${SECTION_TITLE}". ${advice}`,
    )
  }
}

/**
 * Marks the parts of an example. A part that the page marks on its own stays as
 * it is.
 *
 * @param nodes - Nodes of the section between two headings.
 * @returns Parts that the example shows.
 */
function markExample(nodes: MarkdownNode[]): Part[] {
  let { verdict, test } = findCatch(nodes)
  let shown = test ? nodes.slice(0, nodes.indexOf(test) + 1) : nodes
  let blocks = shown.filter(node => node.type === 'code')
  let functions = blocks.filter(
    code => code !== test && !EXPECT_PATTERN.test(code.value!),
  )
  let mutants = shown.flatMap(node => getMutants(node)).toReversed()
  let marked: Part[] = []
  if (
    blocks.some(code => CHANGE_PATTERN.test(getMarks(code))) ||
    mutants.some(
      mutant => showMutant(functions, mutant) || showMutant(blocks, mutant),
    )
  ) {
    marked.push('mutant')
  }
  if (
    test &&
    (HIGHLIGHT_PATTERN.test(getMarks(test)) || showChecks(test, verdict))
  ) {
    marked.push('check')
  }
  if (verdict) {
    verdict.data = { hProperties: { className: ['verdict'] } }
    marked.push('verdict')
  }
  return marked
}

/**
 * Puts a mutant under the code that it replaces.
 *
 * @param blocks - Code blocks that may have the code.
 * @param mutant - Mutant to show.
 * @returns True when the blocks have one place for the mutant.
 */
function showMutant(
  blocks: MarkdownNode[],
  { before, after }: Mutant,
): boolean {
  let place = findCode(blocks, before)
  if (!place) {
    return false
  }
  let { block, code, head } = place
  let tail = block.value!.slice(head.length + code.length)
  let [rest] = tail.split('\n', 1)
  let start = head.split('\n')
  let removed = code.split('\n').map((_, index) => start.length + index)
  let added = removed.at(-1)! + 1
  block.value = `${head}${code}${rest}\n${start.at(-1)}${after}${tail}`
  /* The page may highlight lines on its own, and these numbers move too. */
  block.meta = block.meta?.replaceAll(HIGHLIGHTED_LINE_PATTERN, line =>
    Number(line) < added ? line : String(Number(line) + 1),
  )
  addMeta(block, `remove=${removed.join(',')} add=${added}`)
  return true
}

/**
 * Finds the only line of code blocks that a code starts in, whatever spaces and
 * line breaks the blocks have in the code outside its strings. A string may
 * have line breaks in place of its spaces. A part of a longer word or operator
 * is another code, such as `1` in `10` or `>` in `=>`.
 *
 * @param blocks - Code blocks to search.
 * @param code - Code in one line, as in the text of the page.
 * @returns First place of the code in the line, or nothing when the blocks have
 *   the code in no line or in several ones.
 */
function findCode(blocks: MarkdownNode[], code: string): undefined | Place {
  let parts = Array.from(code.matchAll(PART_PATTERN), ([part]) =>
    part
      .replaceAll(SYNTAX_PATTERN, String.raw`\$&`)
      .replaceAll(INNER_SPACE_PATTERN, String.raw`\s+`),
  )
  let pattern = new RegExp(
    `${START}${parts.join(String.raw`\s*`)}${EDGE}`,
    'gu',
  )
  let places = blocks.flatMap(block =>
    [...block.value!.matchAll(pattern)].map(match => ({
      head: block.value!.slice(0, match.index),
      code: match[0],
      block,
    })),
  )
  let [place] = places
  return (
      places.every(
        ({ block, head }) =>
          block === place!.block &&
          !head.slice(place!.head.length).includes('\n'),
      )
    ) ?
      place
    : undefined
}

/**
 * Highlights the checks of a test. When the verdict names the call of a check,
 * such as `cartTotal(50)`, only that check tells the mutant from the function.
 *
 * @param test - Code block of the test.
 * @param verdict - Paragraph on what the mutant does in the test, if any.
 * @returns True when the test has a check.
 */
function showChecks(
  test: MarkdownNode,
  verdict: MarkdownNode | undefined,
): boolean {
  let lines = test.value!.split('\n')
  let checks = [...lines.keys()].filter(index =>
    EXPECT_PATTERN.test(lines[index]!),
  )
  let calls = (verdict?.children ?? []).filter(
    ({ value, type }) => type === 'inlineCode' && value!.endsWith(')'),
  )
  let named = checks.filter(index =>
    calls.some(({ value }) => lines[index]!.includes(value!)),
  )
  let shown = named.length > 0 ? named : checks
  if (shown.length === 0) {
    return false
  }
  addMeta(test, `highlight=${shown.map(index => index + 1).join(',')}`)
  return true
}

/**
 * Finds the test that catches the mutant. An example may also show tests that
 * miss it, so this is the test above the verdict, or the first test of an
 * example without a verdict.
 *
 * @param nodes - Nodes of an example.
 * @returns The test, which is the second code block when no block has a check,
 *   and the verdict.
 */
function findCatch(nodes: MarkdownNode[]): Catch {
  let blocks = nodes.filter(node => node.type === 'code')
  let tests = blocks.filter(({ value }) => EXPECT_PATTERN.test(value!))
  if (tests.length === 0) {
    tests = blocks.slice(1, 2)
  }
  let test: MarkdownNode | undefined
  for (let node of nodes) {
    if (tests.includes(node)) {
      test = node
    } else if (test && isVerdict(node)) {
      return { verdict: node, test }
    }
  }
  return { test: tests[0] }
}

/**
 * Finds the mutants written as two pieces of inline code with an arrow, also in
 * lists and in emphasized text.
 *
 * @param node - Node to search, usually a paragraph.
 * @returns Code before and after each mutant, in order.
 */
function getMutants(node: MarkdownNode): Mutant[] {
  let children = node.children ?? []
  return children.flatMap((child, index) => {
    let after = children[index + 2]
    return (
        child.type === 'inlineCode' &&
          isArrow(children[index + 1]) &&
          after?.type === 'inlineCode'
      ) ?
        [{ before: child.value!, after: after.value! }]
      : getMutants(child)
  })
}

/**
 * Lists the blocks of a node: those in the items of a list, or the node itself.
 *
 * @param node - Node of the section.
 * @returns Blocks in the order of the page.
 */
function getBlocks(node: MarkdownNode): MarkdownNode[] {
  if (!['listItem', 'list'].includes(node.type)) {
    return [node]
  }
  /* A list without empty lines loses its paragraphs, and the verdict is one. */
  if (node.children!.some(child => isVerdict(child))) {
    node.spread = true
  }
  return node.children!.flatMap(child => getBlocks(child))
}

/**
 * Reads what may mark the lines of a code block.
 *
 * @param code - Code block that the page may mark on its own.
 * @returns Meta of the block and the comments of Shiki in its code.
 */
function getMarks(code: MarkdownNode): string {
  let comments = code.value!.match(COMMENT_PATTERN) ?? []
  return [code.meta, ...comments].join(' ')
}

/**
 * Tells whether a node is a paragraph on what the mutant does in the test.
 *
 * @param node - Node of the section.
 * @returns True for a paragraph that starts with "With the mutant".
 */
function isVerdict(node: MarkdownNode): boolean {
  return (
    node.type === 'paragraph' && getText(node).startsWith('With the mutant')
  )
}

/**
 * Adds notations of lines to the meta of a code block, after the meta that the
 * page gives it.
 *
 * @param code - Code block to change.
 * @param notations - Notations, such as `remove=2 add=3`.
 */
function addMeta(code: MarkdownNode, notations: string): void {
  code.meta = code.meta ? `${code.meta} ${notations}` : notations
}
