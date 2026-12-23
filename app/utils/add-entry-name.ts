/**
 * Puts the name of the plugin entry before the message of an error that stops
 * the entry, since a build shows only the message. The name may be there
 * already: Node.js throws the same error again each time that a package which
 * has failed is imported.
 *
 * @param thrown - What the entry threw, usually an error.
 * @param entry - Path of the entry in the plugin, such as `index.js`.
 * @returns The same value.
 */
export function addEntryName(thrown: unknown, entry: string): unknown {
  if (thrown instanceof Error) {
    let start = `Cannot load ${entry}: `
    let message = `${start}${thrown.message || thrown.name}`
    if (!message.startsWith(start, start.length)) {
      /* An assignment fails for the errors of the platform, such as those of
         `structuredClone`: their message has only a getter. */
      Reflect.defineProperty(thrown, 'message', {
        configurable: true,
        writable: true,
        value: message,
      })
    }
  }
  return thrown
}
