import { afterEach, describe, expect, it, vi } from 'vitest'
import path from 'node:path'

import { resolveOptions, runFrom } from '../../../core/commands/resolve-options'

/**
 * Directory the tests start from.
 */
const START = path.resolve('/projects')

/**
 * Root of a plugin that a task runs from.
 */
const ROOT = path.join(START, 'plugin-react')

describe('resolveOptions', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('resolves the paths against the current directory', () => {
    vi.spyOn(process, 'cwd').mockReturnValue(START)

    expect(
      resolveOptions({
        config: 'plugin-react/site.config.ts',
        root: 'plugin-react',
        outDir: '../site',
        port: 4321,
      }),
    ).toStrictEqual({
      config: path.join(ROOT, 'site.config.ts'),
      outDir: path.resolve('/site'),
      port: 4321,
      root: ROOT,
    })
    expect(resolveOptions({})).toStrictEqual({ root: START })
  })

  it('resolves the paths against the directory from before a task', async () => {
    let directory = START
    vi.spyOn(process, 'cwd').mockImplementation(() => directory)
    let chdirSpy = vi
      .spyOn(process, 'chdir')
      .mockImplementation((next: string) => {
        directory = next
      })
    let inside: unknown

    let result = await runFrom(ROOT, () => {
      inside = resolveOptions({ root: 'plugin-vue' })
      return Promise.resolve(process.cwd())
    })

    expect(result).toBe(ROOT)
    expect(inside).toStrictEqual({ root: path.join(START, 'plugin-vue') })
    expect(chdirSpy.mock.calls).toStrictEqual([[ROOT], [START]])
    expect(resolveOptions({ root: 'plugin-vue' })).toStrictEqual({
      root: path.join(START, 'plugin-vue'),
    })
  })
})

describe('runFrom', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('comes back to the current directory when the task fails', async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(START)
    let chdirSpy = vi.spyOn(process, 'chdir').mockImplementation(() => {})
    let error = new Error('Cannot render the page.')

    await expect(runFrom(ROOT, () => Promise.reject(error))).rejects.toBe(error)
    expect(chdirSpy.mock.calls).toStrictEqual([[ROOT], [START]])
  })
})
