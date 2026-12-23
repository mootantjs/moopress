import type { AstroInlineConfig } from 'astro'

import { dev as startAstro } from 'astro'
import { watch } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'

import type { LoadProjectOptions } from '../project/load-project-options'
import type { ServerOptions, Server } from './server'
import type { Project } from '../project/types'

import { checkComponentPaths } from '../astro/check-component-paths'
import { createAstroConfig } from '../astro/create-astro-config'
import { CONFIG_FILE_NAMES } from '../config/find-config-file'
import { toCanonicalPath } from '../project/to-canonical-path'
import { loadProject } from '../project/load-project'
import { prepareRoot } from '../astro/prepare-root'
import { setEnvironment } from './set-environment'
import { resolveOptions } from './resolve-options'
import { readSnapshot } from './read-snapshot'
import { formatError } from './format-error'
import { getServerUrl } from './server'

/**
 * Settings of the development server. It writes no site, so it has no output
 * directory.
 */
export type DevelopOptions = Omit<LoadProjectOptions, 'outDir'> & ServerOptions

/**
 * Entries of the project root whose changes cannot fix a failed start: Moopress
 * writes to `.moopress` itself. The name of a changed entry may be unknown, so
 * null can be looked up too.
 */
const IGNORED_ENTRIES = new Set<string | null>(['node_modules', '.moopress'])

/**
 * Time in milliseconds that a restart waits for more changes. An editor may
 * save a file in a few steps, and each step is a change.
 */
const RESTART_DELAY = 100

/**
 * Starts a development server that rebuilds pages on changes of the docs and
 * the plugin. It restarts when the configuration or `package.json` changes, and
 * when the changelog or the contributing guide appears, goes away or gets
 * another name. A restart that fails keeps the running server, or starts the
 * previous configuration again. When even that fails, Moopress tries again on
 * the next change of a file in the project root or the docs.
 *
 * @param developOptions - Where the project is, what to override and server
 *   settings.
 * @returns The running server.
 */
export async function develop(
  developOptions: DevelopOptions = {},
): Promise<Server> {
  /**
   * Running Astro development server.
   */
  type AstroServer = Awaited<ReturnType<typeof startAstro>>

  setEnvironment('development')
  /* Restarts load the project again from the same paths. */
  let options = resolveOptions(developOptions)
  let root = toCanonicalPath(options.root!)
  let files = listConfigFiles(root, options.config)
  /* Read before the project, so a change while the server starts makes a
     difference. */
  let snapshot = await readSnapshot(root, files)
  let project = await loadProject(options)
  let server: AstroServer | null = await startAstro(
    await prepare(project, options),
  )
  let { port } = server.address
  let closing = new AbortController()
  let waiting: AbortController | null = null
  let delay: NodeJS.Timeout | undefined
  let restarting = Promise.resolve()
  let retry = false

  /**
   * Watches the files whose changes need a restart.
   *
   * @param current - Server whose watcher to use.
   */
  function watchConfig(current: AstroServer): void {
    current.watcher.add(files)
    for (let event of ['add', 'change', 'unlink'] as const) {
      current.watcher.on(event, requestCheck)
    }
  }

  /**
   * Watches the directories of the configuration, `package.json` and the docs
   * until a server runs, to try again after a change of any file there.
   */
  function waitForChange(): void {
    waiting = new AbortController()
    let { documentationDirectory } = project
    let directories = new Set(files.map(file => path.dirname(file)))
    /* A plugin with presets alone may have no docs. */
    if (existsSync(documentationDirectory)) {
      directories.add(documentationDirectory)
    }
    for (let directory of directories) {
      void listen(directory, waiting.signal, requestRetry)
    }
  }

  /**
   * Asks to try the failed start again.
   *
   * @param name - Name of the changed entry, or null when it is unknown.
   */
  function requestRetry(name: string | null): void {
    if (!IGNORED_ENTRIES.has(name)) {
      retry = true
      requestCheck()
    }
  }

  /**
   * Checks the files after the restarts in progress, once the changes stop for
   * a moment. The change of any file may ask for it, since the check itself
   * finds out whether the server needs a restart.
   */
  function requestCheck(): void {
    clearTimeout(delay)
    if (!closing.signal.aborted) {
      delay = setTimeout(() => {
        restarting = check(restarting)
      }, RESTART_DELAY)
    }
  }

  /**
   * Restarts the server if the files differ from those of its last start, or to
   * retry a failed start. The watcher of a new server does not tell when it is
   * ready and what changed before, so another check follows each restart.
   *
   * @param previous - Restarts in progress.
   */
  async function check(previous: Promise<void>): Promise<void> {
    await previous
    let current = await readSnapshot(root, files)
    if ((retry || current !== snapshot) && !closing.signal.aborted) {
      snapshot = current
      retry = false
      await restart()
      requestCheck()
    }
  }

  /**
   * Starts Astro for a project and watches the files that need a restart.
   *
   * @param target - Project to serve.
   * @param config - Configuration of Astro for the project, when it is ready.
   * @returns Text of the error that stopped the start, or null when the server
   *   runs.
   */
  async function tryStart(
    target: Project,
    config?: AstroInlineConfig,
  ): Promise<string | null> {
    try {
      server = await startAstro(config ?? (await prepareRestart(target)))
    } catch (error) {
      return formatError(error)
    }
    project = target
    ;({ port } = server.address)
    waiting?.abort()
    waiting = null
    watchConfig(server)
    return null
  }

  /**
   * Prepares Astro to run a project on the port of the server before it. The
   * browser does not open again.
   *
   * @param target - Project to serve.
   * @returns Configuration of Astro.
   */
  function prepareRestart(target: Project): Promise<AstroInlineConfig> {
    return prepare(target, { host: options.host, open: false, port })
  }

  /**
   * Loads the project again and replaces the server. The running server stops
   * only once the new configuration is ready.
   */
  async function restart(): Promise<void> {
    let next: Project
    let config: AstroInlineConfig
    /* A build in the same process may have changed the mode. */
    setEnvironment('development')
    try {
      next = await loadProject(options)
      config = await prepareRestart(next)
    } catch (error) {
      report(formatError(error))
      console.info(
        server === null ?
          'moopress: no server runs until the error is fixed'
        : 'moopress: the server keeps the previous configuration until the error is fixed',
      )
      return
    }
    let previous = server
    server = null
    try {
      await previous?.stop()
    } catch (error) {
      report(formatError(error))
    }
    let failure = await tryStart(next, config)
    if (failure === null) {
      console.info('moopress: restarted the server after a change')
      return
    }
    report(failure)
    if (previous !== null) {
      let previousFailure = await tryStart(project)
      if (previousFailure === null) {
        console.info(
          'moopress: started the server again with the previous configuration',
        )
        return
      }
      /* A broken page stops both configurations with the same error. */
      if (previousFailure !== failure) {
        report(previousFailure)
      }
      waitForChange()
    }
    console.info(
      'moopress: no server runs until the error is fixed; Moopress tries again when a file changes',
    )
  }

  watchConfig(server)
  /* The names of the changelog and of the contributing guide may have any
     letter case, so the watcher of the server cannot wait for them by path. */
  void listen(root, closing.signal, requestCheck)
  requestCheck()
  return {
    async stop() {
      closing.abort()
      clearTimeout(delay)
      await restarting
      waiting?.abort()
      await server?.stop()
    },
    get url() {
      return getServerUrl(port, project.base)
    },
  }
}

/**
 * Tells about every change of an entry of a directory, until the watching ends.
 *
 * @param directory - Directory to watch.
 * @param signal - Signal that ends the watching.
 * @param onChange - Called with the name of the entry, or null when the system
 *   does not tell it.
 */
async function listen(
  directory: string,
  signal: AbortSignal,
  onChange: (name: string | null) => void,
): Promise<void> {
  let changes = watch(directory, { signal })
  try {
    for await (let { filename } of changes) {
      onChange(filename)
    }
  } catch (error) {
    if (!signal.aborted) {
      report(formatError(error))
    }
  }
}

/**
 * Prepares Astro to run a project.
 *
 * @param project - Resolved project.
 * @param options - Server settings.
 * @returns Configuration of Astro.
 */
async function prepare(
  project: Project,
  options: ServerOptions,
): Promise<AstroInlineConfig> {
  checkComponentPaths(project.cacheDirectory)
  await prepareRoot(project.cacheDirectory)
  return createAstroConfig(project, {
    host: options.host,
    open: options.open,
    port: options.port,
  })
}

/**
 * Lists the files whose changes need a restart: `package.json` and every name
 * of the configuration file, so a new or removed file counts too.
 *
 * @param root - Project directory.
 * @param configFile - Absolute path of the configuration file from the options.
 * @returns Absolute paths of the files.
 */
function listConfigFiles(root: string, configFile?: string): string[] {
  let files = [
    path.join(root, 'package.json'),
    ...CONFIG_FILE_NAMES.map(name => path.join(root, name)),
  ]
  return configFile === undefined ? files : [...files, configFile]
}

/**
 * Prints an error of the running command.
 *
 * @param text - Text of the error.
 */
function report(text: string): void {
  console.error(`moopress: ${text}`)
}
