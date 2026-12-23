import type { MockInstance } from 'vitest'

import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { rename, utimes, watch, stat, rm } from 'node:fs/promises'
import { EventEmitter, on } from 'node:events'
import path from 'node:path'
import { dev } from 'astro'

import type { DevelopOptions } from '../../../core/commands/develop'
import type { Server } from '../../../core/commands/server'

import { checkComponentPaths } from '../../../core/astro/check-component-paths'
import { linkDependencies } from '../../../core/astro/link-dependencies'
import { readSnapshot } from '../../../core/commands/read-snapshot'
import { loadProject } from '../../../core/project/load-project'
import { createDirectory } from '../../helpers/create-directory'
import { develop } from '../../../core/commands/develop'
import { writeFiles } from '../../helpers/write-files'

vi.mock(import('astro'), async importOriginal => ({
  ...(await importOriginal()),
  dev: vi.fn(),
}))
vi.mock(import('node:fs/promises'), { spy: true })
vi.mock(import('../../../core/astro/check-component-paths'))
vi.mock(import('../../../core/astro/link-dependencies'))
vi.mock(import('../../../core/commands/read-snapshot'), { spy: true })
vi.mock(import('../../../core/project/load-project'), { spy: true })

/**
 * Astro development server whose watcher and stop the test controls.
 */
interface FakeServer {
  /**
   * Watcher of the files, which the test makes report changes.
   */
  watcher: { add: MockInstance<(files: string[]) => void> } & EventEmitter

  /**
   * Port and address the server listens on.
   */
  address: { address: string; family: string; port: number }

  /**
   * Spy of stopping the server.
   */
  stop: MockInstance<() => Promise<void>>
}

/**
 * Names of the configuration file that the server watches, in its order.
 */
const CONFIG_NAMES = [
  'moopress.config.ts',
  'moopress.config.mts',
  'moopress.config.js',
  'moopress.config.mjs',
]

/**
 * Time in milliseconds between a change and the check of the files after it.
 */
const RESTART_DELAY = 100

/**
 * Messages of the restarts.
 */
const MESSAGES = {
  failed:
    'moopress: no server runs until the error is fixed; Moopress tries again when a file changes',
  kept: 'moopress: the server keeps the previous configuration until the error is fixed',
  restored:
    'moopress: started the server again with the previous configuration',
  stopped: 'moopress: no server runs until the error is fixed',
  restarted: 'moopress: restarted the server after a change',
}

describe('develop', () => {
  let consoleErrorSpy: MockInstance<typeof console.error>
  let consoleInfoSpy: MockInstance<typeof console.info>
  let directory = ''
  let saves = 0

  /**
   * Commands that the test started.
   */
  let commands: Server[] = []

  /**
   * Functions that let the held servers stop.
   */
  let releases: ((value: undefined) => void)[] = []

  /**
   * Watchers that the command started itself, in their order: the directory,
   * the source of its changes and the signal that ends the watching.
   */
  let directoryWatchers: {
    emitter: EventEmitter
    signal: AbortSignal
    watched: string
  }[] = []

  /**
   * Creates an Astro server that listens on a port.
   *
   * @param port - Number the server listens on.
   * @returns Fake server with a watcher that the test controls.
   */
  function createServer(port: number): FakeServer {
    return {
      // eslint-disable-next-line unicorn/prefer-event-target -- The watcher of Vite is an EventEmitter.
      watcher: Object.assign(new EventEmitter(), {
        add: vi.fn<(files: string[]) => void>(),
      }),
      address: { address: '127.0.0.1', family: 'IPv4', port },
      stop: vi.fn(() => Promise.resolve()),
    }
  }

  /**
   * Starts the next servers of Astro on the given ports, or fails to start them
   * for errors.
   *
   * @param results - Port of each server or the error of its start, one per
   *   start.
   * @returns The servers that start, in their order.
   */
  function prepareServers(...results: (number | Error)[]): FakeServer[] {
    let servers: FakeServer[] = []
    for (let result of results) {
      if (result instanceof Error) {
        vi.mocked(dev).mockRejectedValueOnce(result)
      } else {
        let server = createServer(result)
        servers.push(server)
        vi.mocked(dev).mockResolvedValueOnce(server as never)
      }
    }
    return servers
  }

  /**
   * Starts the command. It stops after the test at the latest: left running by
   * a failed test, it would print into the next one.
   *
   * @param options - Options of the command.
   * @returns The running server.
   */
  async function start(options?: DevelopOptions): Promise<Server> {
    let server = await develop(options)
    commands.push(server)
    return server
  }

  /**
   * Makes a server stop only when the test lets it.
   *
   * @param astro - Server to hold.
   * @returns Function that lets the server stop.
   */
  function holdStop(astro: FakeServer): () => void {
    let { resolve, promise } = Promise.withResolvers<undefined>()
    astro.stop.mockReturnValueOnce(promise)
    releases.push(resolve)
    return () => {
      resolve(undefined)
    }
  }

  /**
   * Passes the time that the command waits after a change, until it has checked
   * the files and has restarted if they need it.
   */
  async function finishCheck(): Promise<void> {
    await vi.runOnlyPendingTimersAsync()
    await vi.mocked(readSnapshot).mock.results.at(-1)?.value
    await vi.waitFor(() => {
      /* The command loads the project for its start and for each restart, and
         a restart ends with a message. */
      expect(vi.mocked(loadProject).mock.calls).toHaveLength(
        consoleInfoSpy.mock.calls.length + 1,
      )
    })
  }

  /**
   * Lists the files that a server watches for restarts.
   *
   * @param extra - Files besides `package.json` and the configuration names.
   * @returns Absolute paths of the files.
   */
  function listWatchedFiles(...extra: string[]): string[] {
    return [
      path.join(directory, 'package.json'),
      ...CONFIG_NAMES.map(name => path.join(directory, name)),
      ...extra,
    ]
  }

  /**
   * Lists the directories that the command watches itself at the moment.
   *
   * @returns Absolute paths of the directories, in the order of their watchers.
   */
  function listWatchedDirectories(): string[] {
    return directoryWatchers
      .filter(({ signal }) => !signal.aborted)
      .map(({ watched }) => watched)
  }

  /**
   * Saves a file without a change of its text, so only its time is new, and
   * reports it through the watcher of a server.
   *
   * @param astro - Server whose watcher reports the change.
   * @param file - Path of the file in the project.
   */
  async function saveFile(astro: FakeServer, file: string): Promise<void> {
    let filePath = path.join(directory, file)
    saves++
    await utimes(filePath, saves, saves)
    astro.watcher.emit('change', filePath)
  }

  /**
   * Reports a change of a file through the watchers of a directory.
   *
   * @param directoryPath - Directory whose watchers report the change.
   * @param filename - Name of the changed entry, or null when it is unknown.
   */
  function reportChange(directoryPath: string, filename: string | null): void {
    for (let { emitter, watched } of directoryWatchers) {
      if (watched === directoryPath) {
        emitter.emit('change', { eventType: 'change', filename })
      }
    }
  }

  /**
   * Turns the events of a watcher into the changes that `fs.watch` gives.
   *
   * @param emitter - Watcher that the test controls.
   * @param signal - Signal that ends the watching.
   * @yields Changes of the directory.
   */
  async function* readChanges(
    emitter: EventEmitter,
    signal: AbortSignal,
  ): AsyncGenerator {
    let events = on(emitter, 'change', { signal })
    for await (let [change] of events) {
      yield change
    }
  }

  beforeEach(async () => {
    /* The command checks the files a moment after each restart by itself. With
       real timers, it could read a file while a test writes it. */
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    vi.stubEnv('NODE_ENV', 'production')
    directory = await createDirectory('develop')
    await writeFiles(directory, {
      'package.json': {
        description: 'React mutators for Mootant',
        name: '@mootant/plugin-react',
        main: './index.js',
      },
      'moopress.config.js': "export default { title: 'React' }\n",
      'docs/effect-dependencies.md': '',
      'index.js': '',
    })
    directoryWatchers = []
    commands = []
    releases = []
    vi.mocked(watch).mockImplementation(((
      watched: string,
      { signal }: { signal: AbortSignal },
    ) => {
      // eslint-disable-next-line unicorn/prefer-event-target -- Changes come as the events of Node.js.
      let emitter = new EventEmitter()
      directoryWatchers.push({ emitter, watched, signal })
      return readChanges(emitter, signal)
    }) as never)
    consoleInfoSpy = vi.spyOn(console, 'info').mockImplementation(() => {})
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(async () => {
    for (let release of releases) {
      release(undefined)
    }
    await Promise.allSettled(commands.map(command => command.stop()))
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
    vi.mocked(dev).mockReset()
    vi.mocked(watch).mockReset()
    vi.mocked(loadProject).mockReset()
    vi.mocked(checkComponentPaths).mockReset()
    vi.mocked(linkDependencies).mockReset()
    await rm(directory, { recursive: true, force: true })
  })

  it('starts Astro for the project and stops it', async () => {
    let [astro] = prepareServers(3000)

    let server = await start({
      root: directory,
      port: 3000,
      host: true,
      open: true,
    })

    let cache = path.join(directory, '.moopress')
    expect(checkComponentPaths).toHaveBeenCalledExactlyOnceWith(cache)
    expect(linkDependencies).toHaveBeenCalledExactlyOnceWith(cache)
    expect(dev).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        srcDir: expect.stringMatching(/app$/u) as string,
        server: { port: 3000, host: true, open: true },
        root: cache,
      }),
    )
    expect(astro!.watcher.add).toHaveBeenCalledExactlyOnceWith(
      listWatchedFiles(),
    )
    expect(server.url).toBe('http://localhost:3000/')

    await finishCheck()
    await server.stop()

    expect(astro!.stop).toHaveBeenCalledExactlyOnceWith()
    expect(vi.mocked(dev).mock.calls).toHaveLength(1)
    expect(listWatchedDirectories()).toStrictEqual([])
  })

  it('runs in the development mode, also after a build in the same process', async () => {
    let modes: unknown[] = []
    let [first, second] = prepareServers(4321, 4321).map(astro => ({
      ...astro,
      start: () => {
        modes.push(process.env['NODE_ENV'])
        return Promise.resolve(astro as never)
      },
    }))
    vi.mocked(dev)
      .mockReset()
      .mockImplementationOnce(first!.start)
      .mockImplementationOnce(second!.start)
    await writeFiles(directory, {
      'moopress.config.js':
        "export default { base: '/' + process.env.NODE_ENV + '/' }\n",
    })
    let server = await start({ root: directory })
    expect(server.url).toBe('http://localhost:4321/development/')

    vi.stubEnv('NODE_ENV', 'production')
    await saveFile(first!, 'moopress.config.js')
    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenCalledExactlyOnceWith(MESSAGES.restarted)
    })
    expect(server.url).toBe('http://localhost:4321/development/')
    await server.stop()

    expect(modes).toStrictEqual(['development', 'development'])
  })

  it('restarts on the port of the running server without opening the browser again', async () => {
    let [first, second, third] = prepareServers(4321, 4322, 4322)
    let server = await start({ root: directory, host: true, open: true })
    await writeFiles(directory, {
      'moopress.config.js': "export default { base: '/react/' }\n",
    })

    first!.watcher.emit('change', path.join(directory, 'moopress.config.js'))
    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenCalledExactlyOnceWith(MESSAGES.restarted)
    })

    expect(first!.stop).toHaveBeenCalledExactlyOnceWith()
    expect(dev).toHaveBeenLastCalledWith(
      expect.objectContaining({
        server: { open: false, host: true, port: 4321 },
        base: '/react/',
      }),
    )
    expect(second!.watcher.add).toHaveBeenCalledExactlyOnceWith(
      listWatchedFiles(),
    )
    /* Another program took the port of the first server. */
    expect(server.url).toBe('http://localhost:4322/react/')

    await saveFile(second!, 'moopress.config.js')
    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenCalledTimes(2)
    })

    expect(dev).toHaveBeenLastCalledWith(
      expect.objectContaining({
        server: { open: false, host: true, port: 4322 },
      }),
    )
    expect(server.url).toBe('http://localhost:4322/react/')

    await server.stop()

    expect(third!.stop).toHaveBeenCalledExactlyOnceWith()
    expect(second!.stop).toHaveBeenCalledExactlyOnceWith()
    expect(first!.stop).toHaveBeenCalledExactlyOnceWith()
  })

  it('restarts the same project after the current directory changes', async () => {
    let [first] = prepareServers(4321, 4321)
    let cwdSpy = vi
      .spyOn(process, 'cwd')
      .mockReturnValue(path.dirname(directory))
    let server = await start({
      config: path.join(path.basename(directory), 'moopress.config.js'),
      root: path.basename(directory),
    })
    cwdSpy.mockReturnValue(path.join(directory, 'docs'))

    await saveFile(first!, 'moopress.config.js')
    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenCalledExactlyOnceWith(MESSAGES.restarted)
    })

    expect(dev).toHaveBeenLastCalledWith(
      expect.objectContaining({ root: path.join(directory, '.moopress') }),
    )
    expect(server.url).toBe('http://localhost:4321/')

    await server.stop()
  })

  it('restarts when a configuration file appears or goes away', async () => {
    await rm(path.join(directory, 'moopress.config.js'))
    let [first, second, third] = prepareServers(4321, 4321, 4321)
    let server = await start({ root: directory })
    expect(first!.watcher.add).toHaveBeenCalledExactlyOnceWith(
      listWatchedFiles(),
    )

    await finishCheck()
    await writeFiles(directory, {
      'moopress.config.ts': "export default { title: 'Created' }\n",
    })
    first!.watcher.emit('add', path.join(directory, 'moopress.config.ts'))
    await vi.waitFor(() => {
      expect(second!.watcher.add).toHaveBeenCalledExactlyOnceWith(
        listWatchedFiles(),
      )
    })

    await finishCheck()
    await rm(path.join(directory, 'moopress.config.ts'))
    second!.watcher.emit('unlink', path.join(directory, 'moopress.config.ts'))
    await vi.waitFor(() => {
      expect(third!.watcher.add).toHaveBeenCalledExactlyOnceWith(
        listWatchedFiles(),
      )
    })
    await server.stop()

    expect(dev).toHaveBeenCalledTimes(3)
    expect(consoleInfoSpy).toHaveBeenCalledTimes(2)
    expect(third!.stop).toHaveBeenCalledExactlyOnceWith()
  })

  it('restarts after a change of package.json', async () => {
    let [first, second] = prepareServers(4321, 4321)
    let server = await start({ root: directory })

    await saveFile(first!, 'package.json')
    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenCalledExactlyOnceWith(MESSAGES.restarted)
    })
    await server.stop()

    expect(dev).toHaveBeenCalledTimes(2)
    expect(first!.stop).toHaveBeenCalledExactlyOnceWith()
    expect(second!.stop).toHaveBeenCalledExactlyOnceWith()
  })

  it('watches a configuration file given on the command line', async () => {
    let config = path.join(directory, 'config', 'site.config.js')
    await writeFiles(directory, {
      'config/site.config.js': "export default { base: '/react/' }\n",
    })
    let [first, second] = prepareServers(4321, 4321)
    let server = await start({ root: directory, config })

    expect(first!.watcher.add).toHaveBeenCalledExactlyOnceWith(
      listWatchedFiles(config),
    )

    await saveFile(first!, 'config/site.config.js')
    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenCalledExactlyOnceWith(MESSAGES.restarted)
    })
    await server.stop()

    expect(dev).toHaveBeenCalledTimes(2)
    expect(second!.stop).toHaveBeenCalledExactlyOnceWith()
  })

  it('ignores changes of other files', async () => {
    let [astro] = prepareServers(4321)
    let server = await start({ root: directory })
    await writeFiles(directory, { 'readme.md': '# Plugin\n' })

    astro!.watcher.emit(
      'change',
      path.join(directory, 'docs', 'effect-dependencies.md'),
    )
    astro!.watcher.emit(
      'add',
      path.join(directory, 'docs', 'moopress.config.js'),
    )
    reportChange(directory, 'readme.md')
    await finishCheck()
    await server.stop()

    expect(dev).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ root: path.join(directory, '.moopress') }),
    )
    expect(astro!.stop).toHaveBeenCalledExactlyOnceWith()
    expect(consoleInfoSpy).not.toHaveBeenCalled()
  })

  it.each([
    { file: 'moopress.config.js', given: 'the configuration' },
    { file: 'config/site.config.js', given: 'the file of config' },
  ])(
    'restarts for a change of $given while the server starts',
    async ({ file }) => {
      let config = path.join(directory, file)
      await writeFiles(directory, {
        [file]: "export default { base: '/1/' }\n",
      })
      let [first, second, third] = prepareServers(4321, 4321, 4321)
      vi.mocked(dev)
        .mockReset()
        .mockImplementationOnce(async () => {
          await writeFiles(directory, {
            [file]: "export default { base: '/2/' }\n",
          })
          return first as never
        })
        .mockImplementationOnce(async () => {
          await writeFiles(directory, {
            [file]: "export default { base: '/3/' }\n",
          })
          return second as never
        })
        .mockResolvedValueOnce(third as never)

      let server = await start({ root: directory, config })
      expect(server.url).toBe('http://localhost:4321/1/')
      await vi.waitFor(() => {
        expect(consoleInfoSpy).toHaveBeenCalledTimes(2)
      })

      expect(server.url).toBe('http://localhost:4321/3/')

      await finishCheck()
      await server.stop()

      expect(dev).toHaveBeenCalledTimes(3)
      expect(first!.stop).toHaveBeenCalledExactlyOnceWith()
      expect(second!.stop).toHaveBeenCalledExactlyOnceWith()
      expect(third!.stop).toHaveBeenCalledExactlyOnceWith()
    },
  )

  it('restarts once when the event of a change comes during its restart', async () => {
    let [first, second] = prepareServers(4321, 4321)
    let finishStop = holdStop(first!)
    vi.mocked(dev)
      .mockReset()
      .mockImplementationOnce(async () => {
        await writeFiles(directory, {
          'moopress.config.js': "export default { base: '/react/' }\n",
        })
        return first as never
      })
      .mockResolvedValue(second as never)
    let server = await start({ root: directory })
    await vi.waitFor(() => {
      expect(first!.stop).toHaveBeenCalledExactlyOnceWith()
    })

    first!.watcher.emit('change', path.join(directory, 'moopress.config.js'))
    await vi.runOnlyPendingTimersAsync()
    finishStop()
    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenCalledExactlyOnceWith(MESSAGES.restarted)
    })
    await finishCheck()
    await server.stop()

    expect(server.url).toBe('http://localhost:4321/react/')
    expect(dev).toHaveBeenCalledTimes(2)
    expect(second!.stop).toHaveBeenCalledExactlyOnceWith()
  })

  it('restarts when a changelog or a contributing guide appears, moves or goes away', async () => {
    prepareServers(4321, 4321, 4321, 4321)
    let server = await start({ root: directory })
    expect(listWatchedDirectories()).toStrictEqual([directory])

    await writeFiles(directory, { 'changelog.md': '# Changelog\n' })
    reportChange(directory, 'changelog.md')
    await vi.waitFor(() => {
      expect(consoleInfoSpy.mock.calls).toHaveLength(1)
    })

    await rename(
      path.join(directory, 'changelog.md'),
      path.join(directory, 'CHANGELOG.md'),
    )
    await writeFiles(directory, { 'Contributing.md': '# Contributing\n' })
    reportChange(directory, 'changelog.md')
    reportChange(directory, 'CHANGELOG.md')
    reportChange(directory, 'Contributing.md')
    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenCalledTimes(2)
    })

    await rm(path.join(directory, 'Contributing.md'))
    reportChange(directory, null)
    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenCalledTimes(3)
    })
    await finishCheck()
    await server.stop()

    expect(dev).toHaveBeenCalledTimes(4)
    expect(consoleErrorSpy).not.toHaveBeenCalled()
    expect(listWatchedDirectories()).toStrictEqual([])
  })

  it('does not restart when the text of the changelog changes', async () => {
    await writeFiles(directory, { 'CHANGELOG.md': '# Changelog\n' })
    prepareServers(4321)
    let server = await start({ root: directory })

    await writeFiles(directory, { 'CHANGELOG.md': '# Changelog\n\n## 1.0.0\n' })
    reportChange(directory, 'CHANGELOG.md')
    await finishCheck()

    /* Some editors replace the file when they save it. */
    await rm(path.join(directory, 'CHANGELOG.md'))
    reportChange(directory, 'CHANGELOG.md')
    await writeFiles(directory, { 'CHANGELOG.md': '# Changelog\n\n## 2.0.0\n' })
    reportChange(directory, 'CHANGELOG.md')
    await finishCheck()
    await server.stop()

    expect(vi.mocked(dev).mock.calls).toHaveLength(1)
    expect(consoleInfoSpy).not.toHaveBeenCalled()
  })

  it('shares one restart among the changes that come before it begins', async () => {
    let [first, second] = prepareServers(4321, 4321)
    let server = await start({ root: directory })

    await saveFile(first!, 'moopress.config.js')
    await saveFile(first!, 'package.json')
    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenCalledExactlyOnceWith(MESSAGES.restarted)
    })
    await server.stop()

    expect(dev).toHaveBeenCalledTimes(2)
    expect(first!.stop).toHaveBeenCalledExactlyOnceWith()
    expect(second!.stop).toHaveBeenCalledExactlyOnceWith()
  })

  it('restarts again for a change during a restart', async () => {
    let [first, second, third] = prepareServers(4321, 4321, 4321)
    let server = await start({ root: directory })
    let finishStop = holdStop(first!)

    await saveFile(first!, 'moopress.config.js')
    await vi.waitFor(() => {
      expect(first!.stop).toHaveBeenCalledExactlyOnceWith()
    })
    await saveFile(first!, 'moopress.config.js')
    finishStop()
    await vi.waitFor(() => {
      expect(dev).toHaveBeenCalledTimes(3)
    })
    await server.stop()

    expect(second!.stop).toHaveBeenCalledExactlyOnceWith()
    expect(third!.stop).toHaveBeenCalledExactlyOnceWith()
    expect(consoleInfoSpy).toHaveBeenCalledTimes(2)
  })

  it('shares one restart among the changes during a restart', async () => {
    let [first, second, third] = prepareServers(4321, 4321, 4321)
    let server = await start({ root: directory })
    let finishStop = holdStop(first!)

    await saveFile(first!, 'moopress.config.js')
    await vi.waitFor(() => {
      expect(first!.stop).toHaveBeenCalledExactlyOnceWith()
    })
    vi.mocked(readSnapshot).mockClear()
    await saveFile(first!, 'moopress.config.js')
    await vi.runOnlyPendingTimersAsync()
    await saveFile(first!, 'package.json')
    await vi.runOnlyPendingTimersAsync()
    expect(readSnapshot).not.toHaveBeenCalled()

    finishStop()
    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenCalledTimes(2)
    })
    await finishCheck()
    await server.stop()

    expect(dev).toHaveBeenCalledTimes(3)
    expect(second!.stop).toHaveBeenCalledExactlyOnceWith()
    expect(third!.stop).toHaveBeenCalledExactlyOnceWith()
  })

  it('shares one restart among the changes that come close together', async () => {
    let [first, second] = prepareServers(4321, 4321)
    let server = await start({ root: directory })
    vi.mocked(readSnapshot).mockClear()

    await saveFile(first!, 'moopress.config.js')
    vi.advanceTimersByTime(RESTART_DELAY - 1)
    await saveFile(first!, 'moopress.config.js')
    vi.advanceTimersByTime(RESTART_DELAY - 1)
    await saveFile(first!, 'moopress.config.js')
    expect(readSnapshot).not.toHaveBeenCalled()

    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenCalledExactlyOnceWith(MESSAGES.restarted)
    })
    await finishCheck()
    await server.stop()

    expect(dev).toHaveBeenCalledTimes(2)
    expect(second!.stop).toHaveBeenCalledExactlyOnceWith()
  })

  it('drops a restart that waits when it stops', async () => {
    let [first, second] = prepareServers(4321, 4321)
    let server = await start({ root: directory })
    let finishStop = holdStop(first!)

    await saveFile(first!, 'moopress.config.js')
    await vi.waitFor(() => {
      expect(first!.stop).toHaveBeenCalledExactlyOnceWith()
    })
    await saveFile(first!, 'moopress.config.js')
    await vi.runOnlyPendingTimersAsync()
    let stopped = server.stop()
    finishStop()
    await stopped

    expect(dev).toHaveBeenCalledTimes(2)
    expect(second!.stop).toHaveBeenCalledExactlyOnceWith()
    expect(consoleInfoSpy).toHaveBeenCalledExactlyOnceWith(MESSAGES.restarted)
  })

  it('keeps the server running when the changed configuration is broken', async () => {
    let [astro] = prepareServers(4321)
    let server = await start({ root: directory })
    await writeFiles(directory, {
      'moopress.config.js': "export default { theme: 'dark' }\n",
    })

    astro!.watcher.emit('change', path.join(directory, 'moopress.config.js'))
    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenCalledExactlyOnceWith(MESSAGES.kept)
    })

    expect(consoleErrorSpy).toHaveBeenCalledExactlyOnceWith(
      expect.stringMatching(
        /^moopress: moopress\.config\.js: theme is not a Moopress option\./u,
      ),
    )
    expect(astro!.stop).not.toHaveBeenCalled()
    expect(dev).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ root: path.join(directory, '.moopress') }),
    )
    expect(server.url).toBe('http://localhost:4321/')

    await finishCheck()
    expect(consoleErrorSpy.mock.calls).toHaveLength(1)

    await server.stop()

    expect(astro!.stop).toHaveBeenCalledExactlyOnceWith()
  })

  it('starts the previous configuration again when the new one fails to start', async () => {
    let [first, second] = prepareServers(
      4321,
      new Error('Cannot sync the content.'),
      4321,
    )
    let server = await start({ root: directory })
    await writeFiles(directory, {
      'moopress.config.js': "export default { base: '/react/' }\n",
    })

    first!.watcher.emit('change', path.join(directory, 'moopress.config.js'))
    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenCalledExactlyOnceWith(MESSAGES.restored)
    })

    expect(consoleErrorSpy).toHaveBeenCalledExactlyOnceWith(
      'moopress: Cannot sync the content.',
    )
    expect(dev).toHaveBeenCalledTimes(3)
    expect(dev).toHaveBeenLastCalledWith(
      expect.objectContaining({
        server: { host: undefined, open: false, port: 4321 },
        base: '/',
      }),
    )
    expect(second!.watcher.add).toHaveBeenCalledExactlyOnceWith(
      listWatchedFiles(),
    )
    expect(server.url).toBe('http://localhost:4321/')

    await finishCheck()
    await server.stop()

    expect(dev).toHaveBeenCalledTimes(3)
    expect(second!.stop).toHaveBeenCalledExactlyOnceWith()
  })

  it('reports a server that fails to stop and starts the next one', async () => {
    let [first, second] = prepareServers(4321, 4321)
    first!.stop.mockRejectedValueOnce(new Error('The port is busy.'))
    let server = await start({ root: directory })

    await saveFile(first!, 'package.json')
    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenCalledExactlyOnceWith(MESSAGES.restarted)
    })
    await server.stop()

    expect(consoleErrorSpy).toHaveBeenCalledExactlyOnceWith(
      'moopress: The port is busy.',
    )
    expect(second!.stop).toHaveBeenCalledExactlyOnceWith()
  })

  it('tries again on a change of a file when no server can start', async () => {
    let documentation = path.join(directory, 'docs')
    let [first, last] = prepareServers(
      4321,
      new Error('Cannot sync the content.'),
      new Error('Cannot sync the content again.'),
      new Error('Cannot sync the content once more.'),
      4321,
    )
    let server = await start({ root: directory })

    await saveFile(first!, 'moopress.config.js')
    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenCalledExactlyOnceWith(MESSAGES.failed)
    })
    expect(listWatchedDirectories()).toStrictEqual([
      directory,
      directory,
      documentation,
    ])

    reportChange(directory, '.moopress')
    reportChange(directory, 'node_modules')
    await finishCheck()
    expect(dev).toHaveBeenCalledTimes(3)
    expect(consoleInfoSpy.mock.calls).toHaveLength(1)

    await writeFiles(directory, {
      'moopress.config.js': "export default { theme: 'dark' }\n",
    })
    reportChange(directory, 'moopress.config.js')
    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenLastCalledWith(MESSAGES.stopped)
    })
    expect(dev).toHaveBeenCalledTimes(3)

    await writeFiles(directory, {
      'moopress.config.js': "export default { base: '/react/' }\n",
    })
    reportChange(directory, 'moopress.config.js')
    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenLastCalledWith(MESSAGES.failed)
    })
    expect(dev).toHaveBeenCalledTimes(4)
    expect(listWatchedDirectories()).toStrictEqual([
      directory,
      directory,
      documentation,
    ])

    /* The system does not always tell which file changed. */
    reportChange(documentation, null)
    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenLastCalledWith(MESSAGES.restarted)
    })
    expect(dev).toHaveBeenCalledTimes(5)
    expect(last!.watcher.add).toHaveBeenCalledExactlyOnceWith(
      listWatchedFiles(),
    )
    expect(server.url).toBe('http://localhost:4321/react/')
    expect(consoleErrorSpy.mock.calls).toStrictEqual([
      ['moopress: Cannot sync the content.'],
      ['moopress: Cannot sync the content again.'],
      [
        expect.stringMatching(
          /^moopress: moopress\.config\.js: theme is not a Moopress option\./u,
        ),
      ],
      ['moopress: Cannot sync the content once more.'],
    ])
    expect(listWatchedDirectories()).toStrictEqual([directory])

    reportChange(documentation, 'effect-dependencies.md')
    await finishCheck()
    await server.stop()

    expect(dev).toHaveBeenCalledTimes(5)
    expect(last!.stop).toHaveBeenCalledExactlyOnceWith()
  })

  it('waits for a change in the root alone when the plugin has no docs', async () => {
    await rm(path.join(directory, 'docs'), { recursive: true })
    let [first] = prepareServers(
      4321,
      new Error('Cannot read the plugin.'),
      new Error('Cannot read the plugin again.'),
      4321,
    )
    let server = await start({ root: directory })

    await saveFile(first!, 'moopress.config.js')
    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenCalledExactlyOnceWith(MESSAGES.failed)
    })
    expect(listWatchedDirectories()).toStrictEqual([directory, directory])

    reportChange(directory, 'index.js')
    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenLastCalledWith(MESSAGES.restarted)
    })
    await server.stop()

    expect(consoleErrorSpy.mock.calls).toStrictEqual([
      ['moopress: Cannot read the plugin.'],
      ['moopress: Cannot read the plugin again.'],
    ])
  })

  it('prints once the error that stops both configurations', async () => {
    let [first] = prepareServers(
      4321,
      new Error('Cannot sync the content.'),
      new Error('Cannot sync the content.'),
    )
    let server = await start({ root: directory })

    await saveFile(first!, 'package.json')
    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenCalledExactlyOnceWith(MESSAGES.failed)
    })
    await server.stop()

    expect(dev).toHaveBeenCalledTimes(3)
    expect(consoleErrorSpy).toHaveBeenCalledExactlyOnceWith(
      'moopress: Cannot sync the content.',
    )
  })

  it('tries again for a change of the configuration while no server can start', async () => {
    let [first, last] = prepareServers(4321, 4321)
    vi.mocked(dev)
      .mockReset()
      .mockResolvedValueOnce(first as never)
      .mockRejectedValueOnce(new Error('Cannot sync the content.'))
      .mockImplementationOnce(async () => {
        await writeFiles(directory, {
          'moopress.config.js': "export default { base: '/react/' }\n",
        })
        throw new Error('Cannot sync the content.')
      })
      .mockResolvedValueOnce(last as never)
    let server = await start({ root: directory })

    await saveFile(first!, 'package.json')
    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenLastCalledWith(MESSAGES.restarted)
    })

    expect(consoleInfoSpy).toHaveBeenCalledTimes(2)
    expect(server.url).toBe('http://localhost:4321/react/')

    await server.stop()

    expect(last!.stop).toHaveBeenCalledExactlyOnceWith()
  })

  it('tries again for a change of the docs during a start that fails', async () => {
    let documentation = path.join(directory, 'docs')
    let [first, last] = prepareServers(4321, 4321)
    vi.mocked(dev)
      .mockReset()
      .mockResolvedValueOnce(first as never)
      .mockRejectedValueOnce(new Error('Cannot sync the content.'))
      .mockRejectedValueOnce(new Error('Cannot sync the content.'))
      .mockImplementationOnce(() => {
        /* The author saves the page twice and only the second text is right. */
        reportChange(documentation, 'effect-dependencies.md')
        return Promise.reject(new Error('Cannot sync the content again.'))
      })
      .mockResolvedValueOnce(last as never)
    let server = await start({ root: directory })
    await saveFile(first!, 'package.json')
    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenCalledExactlyOnceWith(MESSAGES.failed)
    })

    reportChange(documentation, 'effect-dependencies.md')
    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenLastCalledWith(MESSAGES.restarted)
    })
    await finishCheck()

    expect(dev).toHaveBeenCalledTimes(5)
    expect(consoleInfoSpy).toHaveBeenCalledTimes(3)
    expect(listWatchedDirectories()).toStrictEqual([directory])

    await server.stop()

    expect(last!.stop).toHaveBeenCalledExactlyOnceWith()
  })

  it('tries again for a change of a configuration outside the root and the docs', async () => {
    let config = path.join(directory, 'config', 'site.config.js')
    await writeFiles(directory, {
      'config/site.config.js': "export default { base: '/1/' }\n",
    })
    let [first, last] = prepareServers(
      4321,
      new Error('Cannot sync the content.'),
      new Error('Cannot sync the content.'),
      4321,
    )
    let server = await start({ root: directory, config })
    await saveFile(first!, 'package.json')
    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenCalledExactlyOnceWith(MESSAGES.failed)
    })
    expect(listWatchedDirectories()).toStrictEqual([
      directory,
      directory,
      path.dirname(config),
      path.join(directory, 'docs'),
    ])

    await writeFiles(directory, {
      'config/site.config.js': "export default { base: '/2/' }\n",
    })
    reportChange(path.dirname(config), 'site.config.js')
    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenLastCalledWith(MESSAGES.restarted)
    })
    expect(server.url).toBe('http://localhost:4321/2/')
    await server.stop()

    expect(last!.stop).toHaveBeenCalledExactlyOnceWith()
  })

  it('reports a failed watcher of a directory', async () => {
    let [first] = prepareServers(
      4321,
      new Error('Cannot sync the content.'),
      new Error('Cannot sync the content again.'),
    )
    let server = await start({ root: directory })
    await saveFile(first!, 'package.json')
    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenCalledExactlyOnceWith(MESSAGES.failed)
    })

    directoryWatchers
      .at(-1)!
      .emitter.emit('error', new Error('EMFILE: too many open files'))
    await vi.waitFor(() => {
      expect(consoleErrorSpy).toHaveBeenLastCalledWith(
        'moopress: EMFILE: too many open files',
      )
    })
    await server.stop()

    expect(consoleErrorSpy).toHaveBeenCalledTimes(3)
    expect(dev).toHaveBeenCalledTimes(3)
  })

  it('serves the site when the root cannot be watched', async () => {
    let [astro] = prepareServers(4321)
    let server = await start({ root: directory })

    directoryWatchers[0]!.emitter.emit(
      'error',
      new Error('ENOSPC: too many file watchers'),
    )
    await vi.waitFor(() => {
      expect(consoleErrorSpy).toHaveBeenCalledExactlyOnceWith(
        'moopress: ENOSPC: too many file watchers',
      )
    })

    expect(astro!.stop).not.toHaveBeenCalled()

    await server.stop()

    expect(astro!.stop).toHaveBeenCalledExactlyOnceWith()
  })

  it('stops while no server runs', async () => {
    let [first] = prepareServers(
      4321,
      new Error('Cannot sync the content.'),
      new Error('Cannot sync the content again.'),
    )
    let server = await start({ root: directory })
    await saveFile(first!, 'package.json')
    await vi.waitFor(() => {
      expect(consoleInfoSpy).toHaveBeenCalledExactlyOnceWith(MESSAGES.failed)
    })

    await server.stop()
    reportChange(directory, 'moopress.config.js')
    await finishCheck()

    expect(dev).toHaveBeenCalledTimes(3)
    expect(first!.stop).toHaveBeenCalledExactlyOnceWith()
    expect(consoleErrorSpy).toHaveBeenCalledTimes(2)
    expect(listWatchedDirectories()).toStrictEqual([])
  })

  it('does not restart once it stops', async () => {
    let [astro] = prepareServers(4321)
    let server = await start({ root: directory })

    await saveFile(astro!, 'moopress.config.js')
    await server.stop()
    vi.mocked(stat).mockClear()
    await finishCheck()
    await saveFile(astro!, 'moopress.config.js')
    await finishCheck()

    expect(dev).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ root: path.join(directory, '.moopress') }),
    )
    expect(astro!.stop).toHaveBeenCalledExactlyOnceWith()
    expect(consoleInfoSpy).not.toHaveBeenCalled()
    expect(stat).not.toHaveBeenCalled()
  })

  it('reads the project in the current directory by default', async () => {
    prepareServers(4321)
    vi.spyOn(process, 'cwd').mockReturnValue(directory)

    let server = await start()

    expect(dev).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ root: path.join(directory, '.moopress') }),
    )
    await server.stop()
  })

  it('does not start Astro for a broken project', async () => {
    await rm(path.join(directory, 'package.json'))

    await expect(develop({ root: directory })).rejects.toThrow(
      'Cannot find package.json',
    )
    expect(dev).not.toHaveBeenCalled()
  })
})
