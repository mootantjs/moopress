import type { ShikiConfig } from '@astrojs/markdown-remark'

import { createShikiHighlighter } from '@astrojs/markdown-remark/shiki'
import { transformerNotationDiff } from '@shikijs/transformers'
import { describe, expect, it } from 'vitest'
import { shikiTheme } from '@mootant/design'

import { transformerNoTimeLimit } from '../../../app/utils/transformer-no-time-limit'

/**
 * Transformer of the code that Shiki colors.
 */
type ShikiTransformer = NonNullable<ShikiConfig['transformers']>[number]

/**
 * Stands for a machine so busy that Shiki runs out of time on every line: a
 * negative time limit is over before Shiki reads the first token.
 */
let busyMachine: ShikiTransformer = {
  preprocess(_code, options) {
    options.tokenizeTimeLimit = -1
  },
  name: 'busy-machine',
}

let highlighter = await createShikiHighlighter({ theme: shikiTheme })

/**
 * Colors a line with a `[!code --]` comment on a busy machine.
 *
 * @param transformers - Transformers between the busy machine and the notation
 *   of removed lines.
 * @returns HTML of the code block.
 */
function render(transformers: ShikiTransformer[]): Promise<string> {
  return highlighter.codeToHtml(
    'let total = price * quantity // [!code --]',
    'ts',
    {
      transformers: [
        busyMachine,
        ...transformers,
        transformerNotationDiff({ matchAlgorithm: 'v3' }),
      ],
    },
  )
}

describe('transformerNoTimeLimit', () => {
  it('colors the whole line however long Shiki takes', async () => {
    let cut = await render([])
    let whole = await render([transformerNoTimeLimit()])

    expect(cut).toContain('price * quantity // [!code --]')
    expect(whole).not.toContain('[!code')
    expect(whole).toContain('<span class="line diff remove">')
  })
})
