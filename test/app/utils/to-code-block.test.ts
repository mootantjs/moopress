import { describe, expect, it } from 'vitest'

import { toCodeBlock } from '../../../app/utils/to-code-block'

describe('toCodeBlock', () => {
  it('fences the code with three backticks and its language', () => {
    expect(toCodeBlock('npx mootant run\n\n', 'sh')).toBe(
      '```sh\nnpx mootant run\n```',
    )
  })

  it('makes the fence longer than the longest fence in the code', () => {
    expect(toCodeBlock('```ts\nlet a\n```\n\n````md\n````', 'md')).toBe(
      '`````md\n```ts\nlet a\n```\n\n````md\n````\n`````',
    )
  })

  it('keeps a short fence for single backticks in the code', () => {
    expect(toCodeBlock('let a = `b`', 'ts')).toBe('```ts\nlet a = `b`\n```')
  })
})
