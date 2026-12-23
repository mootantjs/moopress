import { parseArgs } from 'node:util'

/**
 * Help text shown for `--help` and when no command is given.
 */
export const HELP_TEXT = `Usage:
  $ moopress <command> [options]

Commands:
  build              Build the site of the plugin
  dev                Start a server that updates the site as files change
  preview            Serve the built site

Options:
  --root <path>      Plugin directory (default: the current directory)
  --config <path>    Configuration file (default: moopress.config.ts, .mts,
                     .js or .mjs in the plugin directory)
  --out-dir <path>   build, preview: directory of the built site (default:
                     outDir of the configuration or .moopress/dist)
  --port <number>    dev, preview: port of the server (default: 4321)
  --host             dev, preview: listen on all addresses, not only localhost
  --open             dev, preview: open the site in the browser
  -h, --help         Display this message
  -v, --version      Display version number`

/**
 * What the CLI was asked to do.
 */
export type ParsedArguments =
  | {
      options: {
        outDir?: string
        config?: string
        host?: boolean
        open?: boolean
        port?: number
        root?: string
      }
      command: Command
    }
  | { command: 'version' }
  | { command: 'help' }

/**
 * Commands of the CLI.
 */
type Command = 'preview' | 'build' | 'dev'

/**
 * Options of all commands.
 */
const OPTIONS = {
  version: { type: 'boolean', short: 'v' },
  help: { type: 'boolean', short: 'h' },
  'out-dir': { type: 'string' },
  config: { type: 'string' },
  host: { type: 'boolean' },
  open: { type: 'boolean' },
  port: { type: 'string' },
  root: { type: 'string' },
} as const

/**
 * Command line split into words and values of the options.
 */
type SplitArguments = ReturnType<
  typeof parseArgs<{ options: typeof OPTIONS; allowPositionals: true }>
>

/**
 * Commands that run a server.
 */
const SERVER_COMMANDS = new Set<Command>(['preview', 'dev'])

/**
 * Port numbers without a sign or leading zeros.
 */
const PORT_PATTERN = /^(?:0|[1-9]\d{0,4})$/u

/**
 * Parses the command line.
 *
 * @param argv - Arguments after the executable and script.
 * @returns The command and its options.
 * @throws {Error} When the command or an option is unknown or invalid.
 */
export function parseArguments(argv: readonly string[]): ParsedArguments {
  let { positionals, values } = splitArguments(argv)
  if (values.help) {
    return { command: 'help' }
  }
  if (values.version) {
    return { command: 'version' }
  }
  let [command, ...rest] = positionals
  switch (command) {
    case undefined:
      return { command: 'help' }
    case 'preview':
    case 'build':
    case 'dev':
      break
    default:
      throw new Error(`Unknown command ${command}. Run moopress --help.`)
  }
  if (rest.length > 0) {
    throw new Error(`Unexpected argument ${rest[0]}. Run moopress --help.`)
  }
  if (!SERVER_COMMANDS.has(command)) {
    for (let option of ['port', 'host', 'open'] as const) {
      if (values[option] !== undefined) {
        throw new Error(`--${option} works only with dev and preview.`)
      }
    }
  }
  if (command === 'dev' && values['out-dir'] !== undefined) {
    throw new Error('--out-dir works only with build and preview.')
  }
  let port: undefined | number
  if (values.port !== undefined) {
    port = Number(values.port)
    if (!PORT_PATTERN.test(values.port) || port > 65_535) {
      throw new Error('--port must be a number from 0 to 65535.')
    }
  }
  return {
    options: {
      outDir: values['out-dir'],
      config: values.config,
      host: values.host,
      open: values.open,
      root: values.root,
      port,
    },
    command,
  }
}

/**
 * Splits the command line into words and values of the options.
 *
 * @param argv - Arguments after the executable and script.
 * @returns The command with the words after it, and the values of the options.
 * @throws {Error} When an option is unknown, or its value is missing or extra.
 */
function splitArguments(argv: readonly string[]): SplitArguments {
  try {
    return parseArgs({
      allowPositionals: true,
      options: OPTIONS,
      args: [...argv],
      strict: true,
    })
  } catch (error) {
    /* After the first sentence, Node.js advises to use `--`, which no command
       of Moopress needs. */
    let [problem] = (error as Error).message.split(/\.(?:\s|$)/u, 1)
    throw Object.assign(error as Error, {
      message: `${problem!}. Run moopress --help.`,
    })
  }
}
