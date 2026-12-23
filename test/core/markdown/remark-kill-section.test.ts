import type { RehypePlugin } from '@astrojs/markdown-remark'

import { afterEach, describe, expect, it, vi } from 'vitest'
import path from 'node:path'

import { remarkKillSection } from '../../../core/markdown/remark-kill-section'
import { createRenderer } from '../../helpers/create-renderer'

/**
 * Node of the HTML tree with the meta that a code block passes to Shiki.
 */
interface MetaNode {
  /**
   * Attributes of an element.
   */
  properties?: Record<string, unknown>

  /**
   * Meta of a code block, such as `title="cart.ts"`.
   */
  data?: { meta?: string | null }

  /**
   * Nodes inside the node.
   */
  children?: MetaNode[]
}

/**
 * Shows the meta of each code block as the attribute `data-meta`, since the
 * meta goes to Shiki and not into the HTML.
 *
 * @returns Transformer of the HTML tree.
 */
let rehypeShowMeta: RehypePlugin = () => tree => {
  showMeta(tree as MetaNode)
}

let render = await createRenderer({
  remarkPlugins: [remarkKillSection],
  rehypePlugins: [rehypeShowMeta],
})

/**
 * Parts of a section in the shape of mootant.org.
 */
interface SectionParts {
  /**
   * Text after the test.
   */
  verdict: string

  /**
   * Sentence with the mutant between the function and the test.
   */
  mutant: string

  /**
   * Code of the function.
   */
  source: string

  /**
   * Code of the test.
   */
  test: string
}

/**
 * Page that the tests render.
 */
const FILE = path.resolve('docs/arithmetic-operator.md')

/**
 * What a warning tells to do for each part that the page cannot mark.
 */
const ADVICE = {
  mutant:
    'Write the mutant as `before` → `after` above the test, with code that the function has in one place.',
  verdict: 'Start a paragraph after the test with "With the mutant".',
  check: 'Check the result with `expect(` in the test.',
}

/**
 * Parts of the section of mootant.org's page on arithmetic operators.
 */
const PARTS: SectionParts = {
  source: [
    'export function lineTotal(price: number, quantity: number): number {',
    '  return price * quantity',
    '}',
  ].join('\n'),
  test: [
    "it('multiplies the price by the quantity', () => {",
    '  expect(lineTotal(10, 3)).toBe(30)',
    '})',
  ].join('\n'),
  mutant:
    'A test that buys one item misses `price + quantity` → `price - quantity` and `price * quantity` → `price / quantity`.',
  verdict: 'With the mutant, `lineTotal(10, 3)` returns about 3.33.',
}

/**
 * Writes a page with the section "Kill a surviving mutant".
 *
 * @param parts - Parts that differ from the page on arithmetic operators.
 * @returns Markdown of the page.
 */
function getPage(parts: Partial<SectionParts> = {}): string {
  let { verdict, source, mutant, test } = { ...PARTS, ...parts }
  return [
    '## Kill a surviving mutant',
    '',
    'Take this function:',
    '',
    '```ts',
    source,
    '```',
    '',
    mutant,
    '',
    '```ts',
    test,
    '```',
    '',
    verdict,
    '',
    '## Configuration',
    '',
    '```ts',
    'export default defineConfig({})',
    '```',
  ].join('\n')
}

/**
 * Writes the markup that Astro gives a block of TypeScript when nothing
 * highlights it, with the meta of the block.
 *
 * @param code - Text inside the block, before escaping.
 * @param meta - Meta of the block, if any.
 * @returns Element `pre` with the escaped text.
 */
function getCodeBlock(code: string, meta?: string): string {
  let escaped = code.replaceAll('<', '&#x3C;')
  let attribute = meta === undefined ? '' : ` data-meta="${meta}"`
  return `<pre><code class="language-ts"${attribute}>${escaped}\n</code></pre>`
}

/**
 * Copies the meta of each code block under a node into its attributes.
 *
 * @param node - Node to search.
 */
function showMeta(node: MetaNode): void {
  if (node.data?.meta) {
    node.properties = { ...node.properties, dataMeta: node.data.meta }
  }
  if (node.children !== undefined) {
    for (let child of node.children) {
      showMeta(child)
    }
  }
}

let warn = vi.spyOn(console, 'warn').mockReturnValue(undefined)

describe('remarkKillSection', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it('shows the mutant and the check of a section in the shape of mootant.org', async () => {
    let { html } = await render(getPage())

    expect(html).toBe(
      [
        '<h2 id="kill-a-surviving-mutant">Kill a surviving mutant</h2>',
        '<p>Take this function:</p>',
        getCodeBlock(
          [
            'export function lineTotal(price: number, quantity: number): number {',
            '  return price * quantity',
            '  return price / quantity',
            '}',
          ].join('\n'),
          'remove=2 add=3',
        ),
        '<p>A test that buys one item misses <code>price + quantity</code> → <code>price - quantity</code> and <code>price * quantity</code> → <code>price / quantity</code>.</p>',
        getCodeBlock(
          [
            "it('multiplies the price by the quantity', () => {",
            '  expect(lineTotal(10, 3)).toBe(30)',
            '})',
          ].join('\n'),
          'highlight=2',
        ),
        '<p class="verdict">With the mutant, <code>lineTotal(10, 3)</code> returns about 3.33.</p>',
        '<h2 id="configuration">Configuration</h2>',
        getCodeBlock('export default defineConfig({})'),
      ].join('\n'),
    )
  })

  it('changes only the first match in the line of the mutant', async () => {
    let { html } = await render(
      getPage({
        mutant: '`price * quantity` → `price / quantity`',
        source: 'let total = price * quantity * 2',
      }).replace(/\n## Configuration[\s\S]*/u, ''),
    )

    expect(html).toContain(
      getCodeBlock(
        [
          'let total = price * quantity * 2',
          'let total = price / quantity * 2',
        ].join('\n'),
        'remove=1 add=2',
      ),
    )
  })

  it('keeps the meta of the code blocks', async () => {
    let page = getPage()
      .replace('```ts\nexport', '```ts title="cart.ts"\nexport')
      .replace("```ts\nit('", "```ts {1}\nit('")

    let { html } = await render(page)

    expect(html).toContain(
      'data-meta="title=&#x22;cart.ts&#x22; remove=2 add=3"',
    )
    expect(html).toContain('data-meta="{1} highlight=2"')
  })

  it('puts the mutant as it is, even with signs of replacement patterns', async () => {
    let { html } = await render(
      getPage({
        source: 'let total = price * quantity',
        mutant: '`price * quantity` → `$&`',
      }).replace(/\n## Configuration[\s\S]*/u, ''),
    )

    expect(html).toContain(
      getCodeBlock(
        'let total = price * quantity\nlet total = $&#x26;',
        'remove=1 add=2',
      ),
    )
  })

  it.each([
    ['->', 'It misses `price * quantity` ->\n`price / quantity`.'],
    ['→ without spaces', '`price * quantity`→`price / quantity`'],
  ])('takes %s for the arrow of a mutant', async (_, mutant) => {
    let { html } = await render(getPage({ mutant }), FILE)

    expect(html).toContain(
      '  return price * quantity\n  return price / quantity\n',
    )
    expect(warn).not.toHaveBeenCalled()
  })

  it('takes the last mutant above the test whose code the function has', async () => {
    let { html } = await render(
      getPage({
        mutant:
          '`price * quantity` → `price + quantity`, `price * quantity` → `quantity`, `a` → `b`',
      }),
      FILE,
    )

    expect(html).toContain('  return price * quantity\n  return quantity\n')
    expect(warn).not.toHaveBeenCalled()
  })

  it('finds the mutant in a list', async () => {
    let { html } = await render(
      getPage({ mutant: '- **`price * quantity` → `price`**\n- `a` → `b`' }),
      FILE,
    )

    expect(html).toContain('  return price * quantity\n  return price\n')
    expect(warn).not.toHaveBeenCalled()
  })

  it('takes the code of a mutant for whole words', async () => {
    let { html } = await render(
      getPage({
        source: 'let data = 10 * a + 1',
        mutant: '`a` → `b`, `1` → `0`',
      }),
      FILE,
    )

    expect(html).toContain('let data = 10 * a + 1\nlet data = 10 * a + 0\n')
    expect(warn).not.toHaveBeenCalled()
  })

  it('takes an operator for a whole one', async () => {
    let { html } = await render(
      getPage({
        source: 'let find = list => list.filter(item => item >= 1 && item > 0)',
        mutant: '`>` → `>=`',
      }),
      FILE,
    )

    expect(html).toContain(
      getCodeBlock(
        [
          'let find = list => list.filter(item => item >= 1 && item > 0)',
          'let find = list => list.filter(item => item >= 1 && item >= 0)',
        ].join('\n'),
        'remove=1 add=2',
      ).replaceAll('&&', '&#x26;&#x26;'),
    )
    expect(warn).not.toHaveBeenCalled()
  })

  it.each([
    [
      "codes.split(',').join(', ')",
      "`', '` → `''`",
      "codes.split(',').join('')",
    ],
    ['f(",").join(", ")', '`", "` → `""`', 'f(",").join("")'],
    ['f(`,`).join(`, `)', '`` `, ` `` → `` `a` ``', 'f(`,`).join(`a`)'],
    [
      String.raw`f('\' a', '\'a')`,
      String.raw`${'`'}'\'a'${'`'} → ${'`'}''${'`'}`,
      String.raw`f('\' a', '')`,
    ],
    ["['a', 'b'].join(', ')", "`', '` → `''`", "['a', 'b'].join('')"],
    ["name !== '' && ' '", "`' '` → `''`", "name !== '' && ''"],
    ["(' ').join('')", "`''` → `'mootant'`", "(' ').join('mootant')"],
    ["call( 'a b',\n1)", "`call('a b', 1)` → `call()`", 'call()'],
    ["call('a',\n'b')", "`call('a', 'b')` → `call()`", 'call()'],
    ['a="{\n  b: 1,\n  c\n}"', '`a="{ b: 1, c }"` → `a="{}"`', 'a="{}"'],
    ["f(`a or\n'b'`)", "`` `a or 'b'` `` → `` `a` ``", 'f(`a`)'],
    ['total * 0.5 + 0', '`0` → `1`', 'total * 0.5 + 1'],
    ['total * 1.5 + 5', '`5` → `6`', 'total * 1.5 + 6'],
    ['a1.b', '`a1` → `a2`', 'a2.b'],
    ['id = $1 LIMIT 1', '`1` → `2`', 'id = $1 LIMIT 2'],
    ['a[b - 1] = a.at(-1)', '`-1` → `1`', 'a[b - 1] = a.at(1)'],
    ["a - '1' + -'1'", "`-'1'` → `+'1'`", "a - '1' + +'1'"],
    ['/\\d+/u', '`+` → `*`', '/\\d*/u'],
    ['!!a', '`!` → `+`', '+!a'],
    ['(a?: b) => a ? 1 : 2', '`?` → `:`', '(a?: b) => a : 1 : 2'],
  ])('finds the whole code in %s: %s', async (source, mutant, result) => {
    let { html } = await render(getPage({ source, mutant }), FILE)

    expect(html).toContain(`\n${result.replaceAll('&', '&#x26;')}\n</code>`)
    expect(warn).not.toHaveBeenCalled()
  })

  it.each([
    ['+', ['++', '+=']],
    ['-', ['--', '-=', '->']],
    ['*', ['**', '*=', '/*', '*/']],
    ['/', ['//', '/=', '/*', '*/', '/>', '</']],
    ['%', ['%=']],
    ['&', ['&&', '&=']],
    ['|', ['||', '|=']],
    ['^', ['^=']],
    ['<', ['<<', '<=', '</', '<>']],
    ['>', ['>>', '>=', '=>', '/>', '<>', '->']],
    ['=', ['==', '!=', '=>']],
    ['?', ['??', '?.', '?:']],
    ['!', ['!=']],
    ['.', ['..', '?.', '.5']],
  ])('takes no part of a longer operator for %s', async (sign, operators) => {
    let lines = [...operators, sign].map(operator => `a ${operator} b`)

    let { html } = await render(
      getPage({ mutant: `\`${sign}\` → \`@\``, source: lines.join('\n') }),
      FILE,
    )

    expect(html).toContain(
      `data-meta="remove=${lines.length} add=${lines.length + 1}"`,
    )
    expect(warn).not.toHaveBeenCalled()
  })

  it('finds code next to other tags', async () => {
    let { html } = await render(
      getPage({
        source: 'let page = <main><Cart /></main>',
        mutant: '`<Cart />` → `<></>`',
      }),
      FILE,
    )

    expect(html).toContain('data-meta="remove=1 add=2"')
    expect(warn).not.toHaveBeenCalled()
  })

  it('marks a section that is a list of steps', async () => {
    let [, section] = getPage().split(/\n{2}(?=Take)|\n{2}(?=## C)/u, 2)
    let steps = section!
      .split(/\n{2}\b/u)
      .map(step => `1. ${step.replaceAll('\n', '\n   ')}`)
      .join('\n\n')

    let { html } = await render(`## Kill a surviving mutant\n\n${steps}`, FILE)

    expect(html.match(/<li>/gu)).toHaveLength(3)
    expect(html).toContain('data-meta="remove=2 add=3"')
    expect(html).toContain('data-meta="highlight=2"')
    expect(html).toContain('<p class="verdict">With the mutant, ')
    expect(warn).not.toHaveBeenCalled()
  })

  it('marks the verdict of a list without empty lines', async () => {
    let { html } = await render(
      getPage({ verdict: '- With the mutant, it fails.\n- Else it passes.' }),
      FILE,
    )

    expect(html).toContain('<p class="verdict">With the mutant, it fails.</p>')
    expect(warn).not.toHaveBeenCalled()
  })

  it('marks the verdict of a step that also has the test', async () => {
    let { html } = await render(
      getPage({
        verdict:
          '1. Run it:\n   ```ts\n   expect(run()).toBe(1)\n   ```\n   With the mutant, it fails.',
      }),
      FILE,
    )

    expect(html).toContain('<p class="verdict">With the mutant, it fails.</p>')
    expect(warn).not.toHaveBeenCalled()
  })

  it('shows a mutant of code that takes several lines', async () => {
    let { html } = await render(
      getPage({
        source: [
          'function List({ items }) {',
          '  return items.map(item => (',
          '    <Row',
          '      key={item.id}',
          '      name="a.b"',
          '    />',
          '  ))',
          '}',
        ].join('\n'),
        mutant: '`<Row key={item.id} name="a.b" />` → `<Row name="a.b" />`',
      }),
      FILE,
    )

    expect(html).toContain(
      getCodeBlock(
        [
          'function List({ items }) {',
          '  return items.map(item => (',
          '    <Row',
          '      key={item.id}',
          '      name="a.b"',
          '    />',
          '    <Row name="a.b" />',
          '  ))',
          '}',
        ].join('\n'),
        'remove=3,4,5,6 add=7',
      ),
    )
    expect(warn).not.toHaveBeenCalled()
  })

  it('shows the mutant in the block of the test when the function is there', async () => {
    let { html } = await render(
      [
        '## Kill a surviving mutant',
        '`a + b` → `a - b`',
        '```ts\nlet add = (a, b) => a + b\n\nit("adds", () => {\n  expect(add(1, 2)).toBe(3)\n})\n```',
        'With the mutant, it fails.',
      ].join('\n\n'),
      FILE,
    )

    expect(html).toContain(
      [
        '<pre><code class="language-ts" data-meta="remove=1 add=2 highlight=5">let add = (a, b) => a + b',
        'let add = (a, b) => a - b',
        '',
        'it("adds", () => {',
        '  expect(add(1, 2)).toBe(3)',
      ].join('\n'),
    )
    expect(html).toContain('<p class="verdict">With the mutant, it fails.</p>')
    expect(warn).not.toHaveBeenCalled()
  })

  it.each([
    ['a test', 'expect(lineTotal(10, 3)).toBe(price * quantity)'],
    ['a test without checks', 'assert.equal(total, price * quantity)'],
  ])(
    'shows the mutant in the function when %s has its code',
    async (_, test) => {
      let { html } = await render(getPage({ test }), FILE)

      expect(html).toContain('data-meta="remove=2 add=3"')
      expect(html).toContain(`>${test}\n</code>`)
    },
  )

  it('shows the mutant of a section without a test', async () => {
    let { html } = await render(
      `## Kill a surviving mutant\n\n\`\`\`ts\n${PARTS.source}\n\`\`\`\n\n${PARTS.mutant}`,
      FILE,
    )

    expect(html).toContain('data-meta="remove=2 add=3"')
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      `moopress: ${path.join('docs', 'arithmetic-operator.md')}: The page cannot mark the check and the verdict in "Kill a surviving mutant". ${ADVICE.check} ${ADVICE.verdict}`,
    )
  })

  it('finds the function in any block above the test', async () => {
    let page = getPage().replace(
      'Take this function:',
      '```ts\nlet a = 1\n```\n\nTake this function:',
    )

    let { html } = await render(page, FILE)

    expect(html).toContain(getCodeBlock('let a = 1'))
    expect(html).toContain('data-meta="remove=2 add=3"')
    expect(html).toContain('data-meta="highlight=2"')
    expect(warn).not.toHaveBeenCalled()
  })

  it('marks every check of a test', async () => {
    let { html } = await render(
      getPage({
        test: 'expect.assertions(2)\nexpect(a).toBe(1)\nawait expect(b)',
      }),
      FILE,
    )

    expect(html).toContain('data-meta="highlight=2,3"')
    expect(warn).not.toHaveBeenCalled()
  })

  it('marks only the checks of the calls that the verdict names', async () => {
    let { html } = await render(
      getPage({
        test: [
          'expect(total(1, 1)).toBe(1)',
          'expect(total(10, 3)).toBe(30)',
          'expect(total(0, 3)).toBe(0)',
        ].join('\n'),
        verdict:
          'With the mutant, `total(10, 3)` returns `3.33` and `total(9)` fails.',
      }),
      FILE,
    )

    expect(html).toContain('data-meta="highlight=2"')
  })

  it('marks every check when the verdict names other code', async () => {
    let { html } = await render(
      getPage({
        test: 'expect(total(1, 1)).toBe(1)\nexpect(total(10, 3)).toBe(30)',
        verdict: 'With the mutant, the total of `10` items is wrong.',
      }),
      FILE,
    )

    expect(html).toContain('data-meta="highlight=1,2"')
  })

  it('finds the verdict after other text', async () => {
    let { html } = await render(
      getPage({
        verdict:
          'Run it.\n\n- One\n\nWith the mutant, it fails.\n\nWith the mutant, more.',
      }),
      FILE,
    )

    expect(html).toContain(
      '<p>Run it.</p>\n<ul>\n<li>One</li>\n</ul>\n<p class="verdict">With the mutant, it fails.</p>\n<p>With the mutant, more.</p>',
    )
    expect(warn).not.toHaveBeenCalled()
  })

  it('takes the test above the verdict for the test that catches the mutant', async () => {
    let strong = getPage()
    let weak = 'expect(lineTotal(price, 1)).toBe(price * quantity)'

    let first = await render(
      strong.replace(
        "```ts\nit('",
        `\`\`\`ts\n${weak}\n\`\`\`\n\nBuy more:\n\n$&`,
      ),
      FILE,
    )
    let last = await render(
      strong.replace(
        '\n## Configuration',
        `\nThis test misses it:\n\n\`\`\`ts\n${weak}\n\`\`\`\n\nWith the mutant, it passes.\n$&`,
      ),
      FILE,
    )

    for (let { html } of [first, last]) {
      expect(html.match(/data-meta="[^"]*"/gu)).toStrictEqual([
        'data-meta="remove=2 add=3"',
        'data-meta="highlight=2"',
      ])
      expect(html).toContain(getCodeBlock(weak))
      expect(html.match(/<p class="verdict">[^,]*, <code>/gu)).toHaveLength(1)
    }

    expect(warn).not.toHaveBeenCalled()
  })

  it('marks the example under each heading of the section', async () => {
    let example = getPage()
      .replace(/^## .*/u, '')
      .replace(/\n## Configuration[\s\S]*/u, '')

    let { html } = await render(
      `## Kill a surviving mutant\n\nTwo cases.\n\n### One\n${example}\n\n### Two\n${example}\n\n### Three\n\nMore.`,
      FILE,
    )

    expect(html.match(/data-meta="[^"]*"/gu)).toStrictEqual([
      'data-meta="remove=2 add=3"',
      'data-meta="highlight=2"',
      'data-meta="remove=2 add=3"',
      'data-meta="highlight=2"',
    ])
    expect(html.match(/<p class="verdict">/gu)).toHaveLength(2)
    expect(warn).not.toHaveBeenCalled()
  })

  it.each([
    ['// [!code --]', '// [!code highlight]'],
    ['// [!code ++]', '// [!code hl]'],
  ])('leaves blocks with the comments %s and %s', async (change, highlight) => {
    let source = `${PARTS.source} ${change}`
    let test = `${PARTS.test} ${highlight}`

    let { html } = await render(getPage({ source, test }), FILE)

    expect(html).toContain(getCodeBlock(source))
    expect(html).toContain(getCodeBlock(test))
    expect(warn).not.toHaveBeenCalled()
  })

  it.each([
    ['remove=1', 'highlight=1'],
    ['title=a add=1', 'title=a highlight=1'],
  ])('leaves blocks with the meta %s and %s', async (change, highlight) => {
    let page = getPage()
      .replace('```ts\nexport', `\`\`\`ts ${change}\nexport`)
      .replace("```ts\nit('", `\`\`\`ts ${highlight}\nit('`)

    let { html } = await render(page, FILE)

    expect(html).toContain(getCodeBlock(PARTS.source, change))
    expect(html).toContain(getCodeBlock(PARTS.test, highlight))
    expect(warn).not.toHaveBeenCalled()
  })

  it('moves the lines that the page highlights on its own after the mutant', async () => {
    let page = getPage({ source: `${PARTS.source}\n\nlineTotal(1, 3)` })

    let { html } = await render(
      page.replace('ts\n', 'ts highlight=1,5 title="3" highlight=3\n'),
      FILE,
    )

    expect(html).toContain(
      'data-meta="highlight=1,6 title=&#x22;3&#x22; highlight=4 remove=2 add=3"',
    )
    expect(warn).not.toHaveBeenCalled()
  })

  it.each<[string, Partial<SectionParts>]>([
    [
      'a mutant only below the test',
      {
        verdict: 'With the mutant `price * quantity` → `price`, it fails.',
        mutant: 'Check the result.',
      },
    ],
    ['a mutant without its code', { mutant: '`price * quantity` →' }],
    ['text in place of the code', { mutant: '*price* → `price`' }],
    ['text in place of the mutant', { mutant: '`price * quantity` → *none*' }],
    ['text before the arrow', { mutant: '`price * quantity` now → `price`' }],
    ['text after the arrow', { mutant: '`price * quantity` → say `price`' }],
    ['a mutant that is not in the function', { mutant: '`a && b` → `a || b`' }],
    ['a mutant without an arrow', { mutant: '`price * quantity` or `price`' }],
    [
      'a mutant that is in two places of the function',
      { source: 'let a = price * quantity\nlet b = price *\n  quantity' },
    ],
    [
      'a mutant that is in two functions',
      {
        source: `${PARTS.source}\n\`\`\`\n\nIn short:\n\n\`\`\`ts\n${PARTS.source}`,
      },
    ],
  ])('marks the rest of a section with %s', async (_, parts) => {
    let { html } = await render(getPage(parts), FILE)

    expect(html).not.toContain('remove=')
    expect(html).toContain('data-meta="highlight=2"')
    expect(html).toContain('<p class="verdict">')
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      `moopress: ${path.join('docs', 'arithmetic-operator.md')}: The page cannot mark the mutant in "Kill a surviving mutant". ${ADVICE.mutant}`,
    )
  })

  it('marks the rest of a section with a test without checks', async () => {
    let { html } = await render(getPage({ test: 'render()' }), FILE)

    expect(html).toContain('data-meta="remove=2 add=3"')
    expect(html).toContain(getCodeBlock('render()'))
    expect(html).toContain('<p class="verdict">')
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      `moopress: ${path.join('docs', 'arithmetic-operator.md')}: The page cannot mark the check in "Kill a surviving mutant". ${ADVICE.check}`,
    )
  })

  it.each([
    ['another last sentence', 'The mutant returns about 3.33.'],
    ['a quote', '> With the mutant, it returns about 3.33.'],
    ['the words later in a text', 'Run it. With the mutant, it fails.'],
    ['nothing', ''],
  ])(
    'marks the rest of a section with %s for a verdict',
    async (_, verdict) => {
      let { html } = await render(getPage({ verdict }), FILE)

      expect(html).toContain('data-meta="remove=2 add=3"')
      expect(html).toContain('data-meta="highlight=2"')
      expect(html).not.toContain('verdict')
      expect(warn).toHaveBeenCalledExactlyOnceWith(
        `moopress: ${path.join('docs', 'arithmetic-operator.md')}: The page cannot mark the verdict in "Kill a surviving mutant". ${ADVICE.verdict}`,
      )
    },
  )

  it.each([
    ['text', 'Write a test.\n\nWith the mutant, `a` → `b` fails.'],
    ['a function', '```ts\nlet a = 1\n```\n\nWith the mutant, it fails.'],
    ['nothing', ''],
  ])('names every part that a section with only %s lacks', async (_, text) => {
    let page = `## Kill a surviving mutant\n\n${text}`
    let renderAsIs = await createRenderer()

    await expect(render(page, FILE)).resolves.toStrictEqual(
      await renderAsIs(page),
    )
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      `moopress: ${path.join('docs', 'arithmetic-operator.md')}: The page cannot mark the mutant, the check and the verdict in "Kill a surviving mutant". ${ADVICE.mutant} ${ADVICE.check} ${ADVICE.verdict}`,
    )
  })

  it('leaves pages without the section as they are', async () => {
    let renderAsIs = await createRenderer()
    let section = getPage().replace(/^## .*/u, '')
    let pages = [
      `## Changes${section}`,
      `# Kill a surviving mutant${section}`,
      `### Kill a surviving mutant${section}`,
      `Kill a surviving mutant${section}`,
      `## Changes\n\nText.\n\n${section}`,
      '',
    ]

    for (let page of pages) {
      // eslint-disable-next-line no-await-in-loop
      let [marked, asIs] = await Promise.all([
        render(page, FILE),
        renderAsIs(page),
      ])

      expect(marked).toStrictEqual(asIs)
    }

    expect(warn).not.toHaveBeenCalled()
  })

  it('ends the section at the next heading of its level or above', async () => {
    let example = getPage().replace(/^## .*/u, '')

    let first = await render(
      `## Kill a surviving mutant\n\n## Changes${example}`,
      FILE,
    )
    let second = await render(
      `## Kill a surviving mutant\n\n# Changes${example}`,
      FILE,
    )

    expect(first.html).not.toContain('data-meta')
    expect(second.html).not.toContain('data-meta')
    expect(warn).toHaveBeenCalledTimes(2)
  })
})
