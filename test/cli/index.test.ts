import type { MockInstance } from 'vitest'

import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'

import type { Server } from '../../core/commands/server'

import { ensureExit as ensureExitSource } from '../../cli/ensure-exit'
import { develop } from '../../core/commands/develop'
import { preview } from '../../core/commands/preview'
import { HELP_TEXT } from '../../cli/parse-arguments'
import { build } from '../../core/commands/build'
import { ensureExit, run } from '../../cli/index'

vi.mock(import('../../core/commands/develop'))
vi.mock(import('../../core/commands/preview'))
vi.mock(import('../../core/commands/build'))

/**
 * Version of Moopress in its `package.json`.
 */
let { version } = JSON.parse(
  readFileSync(path.join(import.meta.dirname, '../../package.json'), 'utf8'),
) as { version: string }

describe('run', () => {
  /**
   * Signals that stop a server.
   */
  type StopSignal = 'SIGTERM' | 'SIGINT'

  let consoleErrorSpy: MockInstance<typeof console.error>
  let consoleInfoSpy: MockInstance<typeof console.info>

  /**
   * Listeners of the stop signals from before the test.
   */
  let listeners: Record<StopSignal, unknown[]>

  /**
   * Creates a server that stops as told.
   *
   * @param stop - What stopping the server does.
   * @returns Server whose stop the test can check.
   */
  function createServer(stop: () => Promise<void>): Server {
    return { url: 'http://localhost:4321/', stop: vi.fn(stop) }
  }

  /**
   * Waits until the command listens for a signal and sends it.
   *
   * @param signal - SIGINT for Ctrl+C or SIGTERM.
   */
  async function sendSignal(signal: StopSignal): Promise<void> {
    await vi.waitFor(() => {
      expect(process.listeners(signal)).toHaveLength(
        listeners[signal].length + 1,
      )
    })
    let stop = process
      .listeners(signal)
      .find(listener => !listeners[signal].includes(listener))!
    stop(signal)
  }

  beforeEach(() => {
    process.exitCode = undefined
    consoleInfoSpy = vi.spyOn(console, 'info').mockImplementation(() => {})
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    listeners = {
      SIGTERM: process.listeners('SIGTERM'),
      SIGINT: process.listeners('SIGINT'),
    }
  })

  afterEach(() => {
    process.exitCode = undefined
    vi.restoreAllMocks()
    vi.mocked(build).mockReset()
    vi.mocked(develop).mockReset()
    vi.mocked(preview).mockReset()
  })

  it.each([
    { given: 'no arguments', argv: [] },
    { argv: ['--help'], given: '--help' },
  ])('prints the help text for $given', async ({ argv }) => {
    await run(argv)

    expect(consoleInfoSpy).toHaveBeenCalledExactlyOnceWith(HELP_TEXT)
    expect(consoleErrorSpy).not.toHaveBeenCalled()
    expect(process.exitCode).toBeUndefined()
  })

  it('prints the version from package.json', async () => {
    await run(['--version'])

    expect(consoleInfoSpy).toHaveBeenCalledExactlyOnceWith(version)
    expect(process.exitCode).toBeUndefined()
  })

  it('reads the arguments of the process by default', async () => {
    vi.spyOn(process, 'argv', 'get').mockReturnValue(['node', 'moopress', '-v'])

    await run()

    expect(consoleInfoSpy).toHaveBeenCalledExactlyOnceWith(version)
  })

  it('builds the site and prints where it is', async () => {
    vi.mocked(build).mockResolvedValue({
      outDir: path.join(process.cwd(), 'plugin', 'site'),
    })

    await run(['build', '--root', 'plugin', '--out-dir', 'plugin/site'])

    expect(build).toHaveBeenCalledExactlyOnceWith({
      outDir: 'plugin/site',
      config: undefined,
      host: undefined,
      open: undefined,
      port: undefined,
      root: 'plugin',
    })
    expect(consoleInfoSpy).toHaveBeenCalledExactlyOnceWith(
      `moopress: built the site in ${path.join('plugin', 'site')}`,
    )
    expect(process.exitCode).toBeUndefined()
  })

  it('names the current directory when the site is built there', async () => {
    vi.mocked(build).mockResolvedValue({ outDir: process.cwd() })

    await run(['build'])

    expect(consoleInfoSpy).toHaveBeenCalledExactlyOnceWith(
      'moopress: built the site in .',
    )
  })

  it.each([
    { command: 'dev', start: develop },
    { command: 'preview', start: preview },
  ])(
    'runs $command until a signal stops the server',
    async ({ command, start }) => {
      let server = createServer(() => Promise.resolve())
      vi.mocked(start).mockResolvedValue(server)

      let running = run([command, '--port', '3000', '--open'])
      await sendSignal('SIGINT')
      await running

      expect(start).toHaveBeenCalledExactlyOnceWith({
        outDir: undefined,
        config: undefined,
        root: undefined,
        host: undefined,
        port: 3000,
        open: true,
      })
      expect(server.stop).toHaveBeenCalledExactlyOnceWith()
      expect(process.listeners('SIGINT')).toStrictEqual(listeners.SIGINT)
      expect(process.listeners('SIGTERM')).toStrictEqual(listeners.SIGTERM)
      expect(process.exitCode).toBeUndefined()
    },
  )

  it('stops the server on SIGTERM and ends even when stopping fails', async () => {
    let server = createServer(() => Promise.reject(new Error('Port is busy')))
    vi.mocked(develop).mockResolvedValue(server)

    let running = run(['dev'])
    await sendSignal('SIGTERM')

    await expect(running).resolves.toBeUndefined()
    expect(server.stop).toHaveBeenCalledExactlyOnceWith()
    expect(process.listeners('SIGINT')).toStrictEqual(listeners.SIGINT)
    expect(process.listeners('SIGTERM')).toStrictEqual(listeners.SIGTERM)
  })

  it.each([
    {
      message: 'moopress: Unknown command deploy. Run moopress --help.',
      argv: ['deploy'],
    },
    {
      message: "moopress: Unknown option '--watch'. Run moopress --help.",
      argv: ['build', '--watch'],
    },
    {
      message: '--port must be a number from 0 to 65535.',
      argv: ['dev', '--port', 'http'],
    },
  ])(
    'prints the error and sets exit code 1 for $argv',
    async ({ message, argv }) => {
      await expect(run(argv)).resolves.toBeUndefined()

      expect(consoleErrorSpy).toHaveBeenCalledExactlyOnceWith(
        expect.stringContaining(message),
      )
      expect(consoleErrorSpy.mock.calls[0]![0]).toMatch(/^moopress: /u)
      expect(consoleInfoSpy).not.toHaveBeenCalled()
      expect(process.exitCode).toBe(1)
    },
  )

  it('prints a failed build and sets exit code 1', async () => {
    vi.mocked(build).mockRejectedValue(
      new Error('Cannot find package.json in /plugin.'),
    )

    await run(['build'])

    expect(consoleErrorSpy).toHaveBeenCalledExactlyOnceWith(
      'moopress: Cannot find package.json in /plugin.',
    )
    expect(process.exitCode).toBe(1)
  })

  it('prints the place of an error in a file of the project', async () => {
    vi.mocked(build).mockRejectedValue(
      Object.assign(new Error('Flow sequence must end with a ].'), {
        loc: {
          file: path.join(process.cwd(), 'docs', 'timer-delay.md'),
          column: 1,
          line: 2,
        },
        hint: 'Check the frontmatter of the page.',
      }),
    )

    await run(['build'])

    expect(consoleErrorSpy).toHaveBeenCalledExactlyOnceWith(
      `moopress: ${path.join('docs', 'timer-delay.md')}:2:1: Flow sequence must end with a ].\nHint: Check the frontmatter of the page.`,
    )
    expect(process.exitCode).toBe(1)
  })

  it('exports ensureExit for the executable', () => {
    expect(ensureExit).toBe(ensureExitSource)
  })
})
