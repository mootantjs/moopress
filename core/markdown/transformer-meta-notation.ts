import type { ShikiConfig } from '@astrojs/markdown-remark'

/**
 * Transformer of the code that Shiki colors.
 */
type ShikiTransformer = NonNullable<ShikiConfig['transformers']>[number]

/**
 * Notation that the meta of a code block can give a line.
 */
type Notation = 'highlight' | 'remove' | 'add'

/**
 * Classes that each notation gives a line and its code block, the same as the
 * comments `[!code highlight]`, `[!code --]` and `[!code ++]` of Shiki give.
 */
const CLASSES: Record<Notation, { line: string; pre: string }> = {
  highlight: { pre: 'has-highlighted', line: 'highlighted' },
  remove: { line: 'diff remove', pre: 'has-diff' },
  add: { line: 'diff add', pre: 'has-diff' },
}

/**
 * Part of the meta that gives lines a notation, such as `remove=2` or
 * `highlight=1,3`, with lines counted from one.
 */
const NOTATION_PATTERN =
  /(?<=^|\s)(?<notation>add|highlight|remove)=(?<lines>\d+(?:,\d+)*)(?=\s|$)/gu

/**
 * Gives lines of a code block the classes of Shiki's notations when the meta of
 * the block names them, such as `remove=2 add=3` after the language of the
 * block. A comment such as `// [!code --]` works only where the language allows
 * a comment of this kind, while the meta works on any line: in JSX children, in
 * a template of Vue and in a language without comments. The section "Kill a
 * surviving mutant" of a mutator page marks its lines this way.
 *
 * @returns Transformer for the Shiki settings of the site.
 */
export function transformerMetaNotation(): ShikiTransformer {
  return {
    line(node, line) {
      let notations = readNotations(this.options.meta?.__raw)
      for (let [notation, lines] of notations) {
        if (lines.includes(line)) {
          this.addClassToHast(node, CLASSES[notation].line)
        }
      }
    },
    code() {
      let notations = readNotations(this.options.meta?.__raw)
      for (let notation of notations.keys()) {
        this.addClassToHast(this.pre, CLASSES[notation].pre)
      }
    },
    name: 'moopress:meta-notation',
  }
}

/**
 * Reads the notations of lines from the meta of a code block.
 *
 * @param meta - Text after the language of the block, if any.
 * @returns Lines of each notation that the meta names.
 */
function readNotations(meta: undefined | string): Map<Notation, number[]> {
  let notations = new Map<Notation, number[]>()
  if (meta === undefined) {
    return notations
  }
  let matches = meta.matchAll(NOTATION_PATTERN)
  for (let match of matches) {
    let { notation, lines } = match.groups as {
      notation: Notation
      lines: string
    }
    notations.set(notation, [
      ...(notations.get(notation) ?? []),
      ...lines.split(',').map(Number),
    ])
  }
  return notations
}
