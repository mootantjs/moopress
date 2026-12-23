import { afterEach, describe, expect, it, vi } from 'vitest'
import path from 'node:path'

import { warnAbout } from '../../../core/markdown/warn-about'

describe('warnAbout', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('names the file relative to the current directory', () => {
    let warn = vi.spyOn(console, 'warn').mockReturnValue(undefined)
    warnAbout(path.resolve('docs', 'timer-delay.md'), 'The test has no check.')
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      `moopress: ${path.join('docs', 'timer-delay.md')}: The test has no check.`,
    )
  })

  it('tells about Markdown without a file', () => {
    let warn = vi.spyOn(console, 'warn').mockReturnValue(undefined)
    warnAbout(undefined, 'The test has no check.')
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      'moopress: The test has no check.',
    )
  })
})
