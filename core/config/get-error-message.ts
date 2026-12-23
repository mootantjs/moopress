import { inspect } from 'node:util'

/**
 * Finds the text of a thrown value. Code may throw anything, such as null, so
 * only an error surely has a message, and even that may be empty.
 *
 * @param thrown - What was thrown.
 * @returns Message of an error or its name without one, a string as it is, or
 *   another value as the console shows it.
 */
export function getErrorMessage(thrown: unknown): string {
  if (thrown instanceof Error) {
    return thrown.message || thrown.name
  }
  return typeof thrown === 'string' ? thrown : inspect(thrown)
}
