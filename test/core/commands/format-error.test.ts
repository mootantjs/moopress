import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { access, rm } from 'node:fs/promises'
import { build as buildAstro } from 'astro'
import { pathToFileURL } from 'node:url'
import path from 'node:path'

import { formatError } from '../../../core/commands/format-error'
import { buildQuietly } from '../../helpers/build-quietly'
import { copyFixture } from '../../helpers/copy-fixture'
import { writeFiles } from '../../helpers/write-files'
import { build } from '../../../core/commands/build'

vi.mock(import('astro'), { spy: true })

/**
 * Directory the tests run from.
 */
let cwd = path.resolve('/projects/plugin')

/**
 * Builds the site of a plugin whose page has the given frontmatter, and formats
 * the error that Astro stops the build with.
 *
 * @param frontmatter - Lines of the frontmatter.
 * @returns Text of the error, as the CLI prints it in the plugin directory.
 */
async function formatPageError(frontmatter: string[]): Promise<string> {
  let root = await copyFixture('minimal')
  await writeFiles(root, {
    'docs/timer-delay.md': `---\n${frontmatter.join('\n')}\n---\n\nText.\n`,
  })
  vi.stubEnv('NODE_ENV', process.env['NODE_ENV'])
  try {
    await build({ root })
    return 'The site is built.'
  } catch (error) {
    vi.spyOn(process, 'cwd').mockReturnValue(root)
    return formatError(error)
  } finally {
    vi.unstubAllEnvs()
    /* Astro writes this file a moment after the error. */
    await vi.waitFor(
      () => access(path.join(root, '.moopress', 'cache', 'data-store.json')),
      { timeout: 5000 },
    )
    await rm(root, { recursive: true, force: true })
  }
}

/**
 * Builds an error with the details that Astro and Vite give an error in a file.
 *
 * @param message - Text of the error.
 * @param details - Place, lines around the error and hint.
 * @returns Error with the details as Astro and Vite give them.
 */
function createError(
  message: string,
  details: Record<string, unknown>,
): Record<string, unknown> & Error {
  return Object.assign(new Error(message), details)
}

describe('formatError', () => {
  beforeEach(() => {
    vi.mocked(buildAstro).mockImplementation(buildQuietly)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('prints the message of a plain error', () => {
    expect(formatError(new Error('Cannot find package.json.'))).toBe(
      'Cannot find package.json.',
    )
  })

  it.each([
    ['Port is busy', 'Port is busy'],
    [{ code: 'EPIPE' }, "{ code: 'EPIPE' }"],
    [undefined, 'undefined'],
    [null, 'null'],
    [42, '42'],
  ])('prints the thrown value %o', (value, text) => {
    expect(formatError(value)).toBe(text)
  })

  it('names an error without a message', () => {
    expect(formatError(createError('Unknown', { message: '' }))).toBe('Error')
  })

  it('lists the fields of the frontmatter that Astro refuses', async () => {
    let page = path.join('docs', 'timer-delay.md')

    await expect(
      formatPageError([
        'title:',
        'description: Changes the delay.',
        'keywords: [timer, 1]',
        'example: setTimeout(save, 0)',
      ]),
    ).resolves.toBe(
      [
        `${page}: the frontmatter has missing or wrong fields.`,
        '  example must be an object',
        '  keywords.1 must be a string',
        '  shortDescription is required',
        '  title must be a string',
      ].join('\n'),
    )
  })

  it('prints a problem of a field that has its own text', () => {
    vi.spyOn(process, 'cwd').mockReturnValue(cwd)
    let error = createError(
      [
        '**mutators → timer-delay** data does not match collection schema.\n',
        '  **title**: **title**: Invalid input',
        '  **description**: Describe the mutator.',
        '',
      ].join('\n'),
      {
        loc: {
          file: path.join(cwd, 'docs', 'timer-delay.md'),
          column: 0,
          line: 0,
        },
        name: 'InvalidContentEntryDataError',
      },
    )

    expect(formatError(error)).toBe(
      [
        `${path.join('docs', 'timer-delay.md')}: the frontmatter has missing or wrong fields.`,
        '  title: Invalid input',
        '  description: Describe the mutator.',
      ].join('\n'),
    )
  })

  it('shows where Astro cannot read the frontmatter', async () => {
    let page = path.join('docs', 'timer-delay.md')

    await expect(
      formatPageError(['title: [timer-delay', 'description: Delay.']),
    ).resolves.toMatch(
      new RegExp(
        `^${RegExp.escape(page)}:3:1: Flow sequence in block collection`,
        'u',
      ),
    )
  })

  it('keeps the message of Astro about wrong fields that it cannot read', () => {
    let error = createError('The data is wrong.', {
      name: 'InvalidContentEntryDataError',
      hint: 'See the documentation.',
    })

    expect(formatError(error)).toBe(
      'The data is wrong.\nHint: See the documentation.',
    )
  })

  it('leaves out a line or a column that Astro does not know', () => {
    vi.spyOn(process, 'cwd').mockReturnValue(cwd)
    let file = path.join(cwd, 'changelog.md')

    expect(
      formatError(
        createError('Broken link', { loc: { column: 0, line: 0, file } }),
      ),
    ).toBe('changelog.md: Broken link')
    expect(
      formatError(
        createError('Broken link', { loc: { column: 0, line: 3, file } }),
      ),
    ).toBe('changelog.md:3: Broken link')
  })

  it('starts with the place of the error relative to the current directory', () => {
    vi.spyOn(process, 'cwd').mockReturnValue(cwd)
    let error = createError(
      'Flow sequence in block collection must be sufficiently indented.',
      {
        loc: {
          file: path.join(cwd, 'docs', 'timer-delay.md'),
          column: 1,
          line: 2,
        },
        frame: '1 | ---\n2 | title: [timer-delay\n  | ^\n',
        hint: 'Check the frontmatter of the page.',
      },
    )

    expect(formatError(error)).toBe(
      [
        `${path.join('docs', 'timer-delay.md')}:2:1: Flow sequence in block collection must be sufficiently indented.`,
        '1 | ---\n2 | title: [timer-delay\n  | ^',
        'Hint: Check the frontmatter of the page.',
      ].join('\n'),
    )
  })

  it('reads the file of the place from a file URL', () => {
    vi.spyOn(process, 'cwd').mockReturnValue(cwd)
    let file = path.join(cwd, 'index.ts')
    let error = createError('Unexpected token', {
      loc: { file: pathToFileURL(file).href, line: 3 },
    })

    expect(formatError(error)).toBe('index.ts:3: Unexpected token')
  })

  it('prints as much of the place as is known', () => {
    vi.spyOn(process, 'cwd').mockReturnValue(cwd)
    let outside = path.resolve('/shared/changelog.md')

    expect(
      formatError(
        createError('Unexpected token', {
          loc: { file: path.join(cwd, 'index.ts'), column: 5 },
        }),
      ),
    ).toBe('index.ts: Unexpected token')
    expect(
      formatError(createError('Broken link', { loc: { file: outside } })),
    ).toBe(`${path.relative(cwd, outside)}: Broken link`)
    expect(
      formatError(createError('Broken link', { loc: { file: cwd } })),
    ).toBe(`${cwd}: Broken link`)
  })

  it('counts the line and the column of broken frontmatter from 1', () => {
    vi.spyOn(process, 'cwd').mockReturnValue(cwd)
    let error = createError(
      'Flow sequence in block collection must be sufficiently indented at line 3, column 1',
      {
        loc: {
          file: path.join(cwd, 'docs', 'timer-delay.md'),
          column: 0,
          line: 2,
        },
        name: 'MarkdownError',
      },
    )

    expect(formatError(error)).toBe(
      `${path.join('docs', 'timer-delay.md')}:3:1: Flow sequence in block collection must be sufficiently indented at line 3, column 1`,
    )
  })

  it('prints the causes that the message does not tell', () => {
    let parse = new SyntaxError('Unexpected token, is not valid JSON')
    let read = new Error('Unable to read /projects/plugin/package.json', {
      cause: parse,
    })

    expect(formatError(read)).toBe(
      'Unable to read /projects/plugin/package.json\nCause: Unexpected token, is not valid JSON',
    )
    expect(
      formatError(
        new Error(`Cannot parse package.json: ${parse.message}`, {
          cause: parse,
        }),
      ),
    ).toBe(`Cannot parse package.json: ${parse.message}`)
    expect(
      formatError(
        new Error('Cannot build', {
          cause: new Error('Cannot render', { cause: 'Port is busy' }),
        }),
      ),
    ).toBe('Cannot build\nCause: Cannot render\nCause: Port is busy')
  })

  it('leaves out a cause that the message and the lines tell together', () => {
    let error = createError('Unexpected token', {
      cause: new SyntaxError('Unexpected token\n1 | let title'),
      frame: '1 | let title\n  | ^',
    })

    expect(formatError(error)).toBe('Unexpected token\n1 | let title\n  | ^')
  })

  it('leaves out causes without a message', () => {
    expect(formatError(new Error('Cannot build', { cause: { code: 1 } }))).toBe(
      'Cannot build',
    )
    expect(
      formatError(new Error('Cannot build', { cause: new Error('  ') })),
    ).toBe('Cannot build')
  })

  it('prints at most ten causes', () => {
    let error = Array.from({ length: 12 }, (_, index) => index).reduce(
      (cause, index) => new Error(`Step ${index} failed`, { cause }),
      new Error('Start'),
    )

    expect(formatError(error).split('\n')).toStrictEqual([
      'Step 11 failed',
      ...Array.from(
        { length: 10 },
        (_, index) => `Cause: Step ${10 - index} failed`,
      ),
    ])
  })

  it('prints the hint and the lines without a file', () => {
    let error = createError('Invalid configuration', {
      loc: { column: 1, line: 1 },
      hint: 'See the readme.',
      frame: '   \n',
    })

    expect(formatError(error)).toBe(
      'Invalid configuration\nHint: See the readme.',
    )
  })
})
