import { describe, expect, it } from 'vitest'

import { parseArguments, HELP_TEXT } from '../../cli/parse-arguments'

/**
 * Options of a command when none are given.
 */
const NO_OPTIONS = {
  outDir: undefined,
  config: undefined,
  host: undefined,
  open: undefined,
  port: undefined,
  root: undefined,
}

describe('parseArguments', () => {
  it('pins the help text', () => {
    expect(HELP_TEXT).toBe(
      [
        'Usage:',
        '  $ moopress <command> [options]',
        '',
        'Commands:',
        '  build              Build the site of the plugin',
        '  dev                Start a server that updates the site as files change',
        '  preview            Serve the built site',
        '',
        'Options:',
        '  --root <path>      Plugin directory (default: the current directory)',
        '  --config <path>    Configuration file (default: moopress.config.ts, .mts,',
        '                     .js or .mjs in the plugin directory)',
        '  --out-dir <path>   build, preview: directory of the built site (default:',
        '                     outDir of the configuration or .moopress/dist)',
        '  --port <number>    dev, preview: port of the server (default: 4321)',
        '  --host             dev, preview: listen on all addresses, not only localhost',
        '  --open             dev, preview: open the site in the browser',
        '  -h, --help         Display this message',
        '  -v, --version      Display version number',
      ].join('\n'),
    )
  })

  it.each([
    { given: 'no arguments', argv: [] },
    { argv: ['--help'], given: '--help' },
    { argv: ['-h'], given: '-h' },
    { given: 'a command with --help', argv: ['build', '--help'] },
    { given: 'options without a command', argv: ['--root', 'plugin'] },
    { given: 'both --help and --version', argv: ['--version', '--help'] },
  ])('asks for the help text for $given', ({ argv }) => {
    expect(parseArguments(argv)).toStrictEqual({ command: 'help' })
  })

  it.each([['--version'], ['-v'], ['dev', '-v']])(
    'asks for the version for %s',
    (...argv) => {
      expect(parseArguments(argv)).toStrictEqual({ command: 'version' })
    },
  )

  it.each(['build', 'dev', 'preview'] as const)(
    'reads %s without options',
    command => {
      expect(parseArguments([command])).toStrictEqual({
        options: NO_OPTIONS,
        command,
      })
    },
  )

  it('reads the options of build', () => {
    expect(
      parseArguments([
        'build',
        '--root',
        'packages/plugin',
        '--config',
        'site.config.ts',
        '--out-dir',
        'site',
      ]),
    ).toStrictEqual({
      options: {
        ...NO_OPTIONS,
        config: 'site.config.ts',
        root: 'packages/plugin',
        outDir: 'site',
      },
      command: 'build',
    })
  })

  it('reads the options of preview wherever they appear', () => {
    expect(
      parseArguments([
        '--port=8080',
        'preview',
        '--host',
        '--open',
        '--out-dir',
        'site',
      ]),
    ).toStrictEqual({
      options: {
        ...NO_OPTIONS,
        outDir: 'site',
        port: 8080,
        host: true,
        open: true,
      },
      command: 'preview',
    })
  })

  it('reads the server options of dev', () => {
    expect(
      parseArguments(['dev', '--port', '3000', '--host', '--root', '.']),
    ).toStrictEqual({
      options: { ...NO_OPTIONS, port: 3000, host: true, root: '.' },
      command: 'dev',
    })
  })

  it.each(['0', '1', '4321', '65535'])('accepts the port %s', port => {
    expect(parseArguments(['dev', '--port', port])).toStrictEqual({
      options: { ...NO_OPTIONS, port: Number(port) },
      command: 'dev',
    })
  })

  it.each(['65536', '99999', '01', '+80', '-1', '1.5', '1e3', 'http', ''])(
    'rejects the port %j',
    port => {
      expect(() => parseArguments(['dev', `--port=${port}`])).toThrow(
        '--port must be a number from 0 to 65535.',
      )
    },
  )

  it('rejects an unknown command', () => {
    expect(() => parseArguments(['deploy'])).toThrow(
      'Unknown command deploy. Run moopress --help.',
    )
  })

  it.each([[['docs']], [['docs', 'site']]])(
    'rejects the arguments %j after the command',
    argv => {
      expect(() => parseArguments(['build', ...argv])).toThrow(
        'Unexpected argument docs. Run moopress --help.',
      )
    },
  )

  it.each([
    { argv: ['--port', '3000'], option: 'port' },
    { argv: ['--host'], option: 'host' },
    { argv: ['--open'], option: 'open' },
  ])('rejects --$option for build', ({ option, argv }) => {
    expect(() => parseArguments(['build', ...argv])).toThrow(
      `--${option} works only with dev and preview.`,
    )
  })

  it('rejects --out-dir for dev', () => {
    expect(() => parseArguments(['dev', '--out-dir', 'site'])).toThrow(
      '--out-dir works only with build and preview.',
    )
  })

  it.each([
    {
      message: "Unknown option '--watch'. Run moopress --help.",
      code: 'ERR_PARSE_ARGS_UNKNOWN_OPTION',
      argv: ['build', '--watch'],
    },
    {
      message: "Unknown option '--out.dir'. Run moopress --help.",
      code: 'ERR_PARSE_ARGS_UNKNOWN_OPTION',
      argv: ['build', '--out.dir', 'site'],
    },
    {
      message: "Option '--root <value>' argument missing. Run moopress --help.",
      code: 'ERR_PARSE_ARGS_INVALID_OPTION_VALUE',
      argv: ['build', '--root'],
    },
    {
      message: "Option '--root' argument is ambiguous. Run moopress --help.",
      code: 'ERR_PARSE_ARGS_INVALID_OPTION_VALUE',
      argv: ['build', '--root', '--config'],
    },
    {
      message:
        "Option '--host' does not take an argument. Run moopress --help.",
      code: 'ERR_PARSE_ARGS_INVALID_OPTION_VALUE',
      argv: ['dev', '--host=all'],
    },
  ])('rejects $argv and points to the help', ({ message, argv, code }) => {
    expect(() => parseArguments(argv)).toThrow(
      expect.objectContaining({ message, code }) as Error,
    )
  })
})
