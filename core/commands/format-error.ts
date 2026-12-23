import { fileURLToPath } from 'node:url'
import path from 'node:path'

import { getErrorMessage } from '../config/get-error-message'

/**
 * Details that Astro and Vite give an error in a file.
 */
interface ErrorDetails {
  /**
   * Place of the error: the file and the line and column in it.
   */
  loc?: {
    column?: number
    file?: string
    line?: number
  }

  /**
   * Lines of the file around the error, with a mark at the error.
   */
  frame?: string

  /**
   * What to do about the error.
   */
  hint?: string
}

/**
 * Name of the error that Astro gives broken frontmatter. Astro counts its line
 * and column from 0, while other errors count them from 1, as editors do.
 */
const FRONTMATTER_ERROR = 'MarkdownError'

/**
 * Name of the error that Astro gives frontmatter with missing or wrong fields.
 */
const FIELDS_ERROR = 'InvalidContentEntryDataError'

/**
 * Line about one field in the message of that error, such as ` **title**:
 * **title**: Required`. Astro names the field twice, unless the schema of the
 * pages has its own text for the problem.
 */
const FIELD_PATTERN =
  /^ {2}\*\*(?<field>.*?)\*\*: (?:\*\*.*?\*\*: )?(?<problem>.+)$/gmu

/**
 * Problem of a field with a value of another type.
 */
const TYPE_PATTERN = /^Expected type `"(?<type>\w+)"`/u

/**
 * Most causes of an error that are printed, in case they form a loop.
 */
const MAX_CAUSES = 10

/**
 * Formats an error for the terminal. An error of Astro or Vite in a file starts
 * with the place of the error, such as `docs/timer-delay.md:2:1`, relative to
 * the current directory, and ends with the lines of the file around the error
 * and the hint. The causes of the error come last, unless the text already
 * tells them, since a wrapped error may tell only where it happened.
 *
 * @param error - Error that ended a command, or another thrown value.
 * @returns Text of the error.
 */
export function formatError(error: unknown): string {
  let message = getErrorMessage(error)
  if (!(error instanceof Error)) {
    return message
  }
  let { frame, hint, loc } = error as ErrorDetails & Error
  let problems = error.name === FIELDS_ERROR ? listFieldProblems(message) : []
  if (problems.length > 0) {
    message = 'the frontmatter has missing or wrong fields.'
    /* It is a link to the documentation of Astro. */
    hint = undefined
  }
  let location =
    loc?.file ?
      formatLocation(loc.file, loc, error.name === FRONTMATTER_ERROR)
    : null
  let lines = [
    location === null ? message : `${location}: ${message}`,
    ...problems,
  ]
  if (frame?.trim()) {
    lines.push(frame.trimEnd())
  }
  if (hint) {
    lines.push(`Hint: ${hint}`)
  }
  for (let cause of getCauses(error.cause)) {
    if (cause.trim() !== '' && !lines.join('\n').includes(cause)) {
      lines.push(`Cause: ${cause}`)
    }
  }
  return lines.join('\n')
}

/**
 * Lists what is wrong with the fields of the frontmatter of a page. The error
 * of Astro has them only in its message, which is written for its error page in
 * the browser.
 *
 * @param message - Message of the error.
 * @returns A line for each wrong field, such as ` title is required`, or an
 *   empty list when the message has another form.
 */
function listFieldProblems(message: string): string[] {
  return Array.from(message.matchAll(FIELD_PATTERN), ({ groups }) => {
    let { problem, field } = groups as { problem: string; field: string }
    let type = TYPE_PATTERN.exec(problem)?.groups?.['type']
    if (type !== undefined) {
      let article = ['object', 'array'].includes(type) ? 'an' : 'a'
      return `  ${field} must be ${article} ${type}`
    }
    return problem === 'Required' ?
        `  ${field} is required`
      : `  ${field}: ${problem}`
  })
}

/**
 * Formats the place of an error as editors and terminals link it.
 *
 * @param file - Path or `file:` URL of the file.
 * @param position - Line and column of the error, if they are known.
 * @param position.line - Line of the error.
 * @param position.column - Column of the error.
 * @param isZeroBased - Whether the line and the column count from 0. When they
 *   count from 1, Astro gives 0 for a line or a column that it does not know.
 * @returns Such as `docs/timer-delay.md:2:1`, with the line and the column
 *   counted from 1.
 */
function formatLocation(
  file: string,
  { column, line }: { column?: number; line?: number },
  isZeroBased: boolean,
): string {
  let absolute = file.startsWith('file:') ? fileURLToPath(file) : file
  let location = path.relative(process.cwd(), absolute) || absolute
  let shift = isZeroBased ? 1 : 0
  for (let number of [line, column]) {
    if (number === undefined || number + shift < 1) {
      break
    }
    location += `:${number + shift}`
  }
  return location
}

/**
 * Lists the messages of the causes of an error, the closest first.
 *
 * @param cause - Cause of an error, which may have a cause of its own.
 * @param depth - Number of causes before this one.
 * @returns Messages of the causes that are errors or text.
 */
function getCauses(cause: unknown, depth = 0): string[] {
  if (depth >= MAX_CAUSES) {
    return []
  }
  if (cause instanceof Error) {
    return [cause.message, ...getCauses(cause.cause, depth + 1)]
  }
  return typeof cause === 'string' ? [cause] : []
}
