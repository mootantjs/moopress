/**
 * Milliseconds the process gets to end by itself once its command is over,
 * before it is ended anyway.
 */
const EXIT_LIMIT = 10_000

/**
 * Makes sure the process ends once its command is over. The process ends by
 * itself at once when nothing else runs in it, as the timer this arms does not
 * hold it. When something keeps it running, such as a worker that a build left
 * behind, it prints a warning to stderr after 10 seconds and exits with the
 * exit code it would end with by itself.
 */
export function ensureExit(): void {
  let timer = setInterval(() => {
    if (
      process.stdout.writableLength === 0 &&
      process.stderr.writableLength === 0
    ) {
      clearInterval(timer)
      console.warn(
        `moopress: the process was still running ${EXIT_LIMIT / 1000} seconds after the command finished, so it was ended with the exit code of the command.`,
      )
      process.stderr.write('', () => {
        // eslint-disable-next-line unicorn/no-process-exit -- Reached only when something keeps the process running after the command.
        process.exit()
      })
    }
  }, EXIT_LIMIT).unref()
}
