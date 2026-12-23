/**
 * Sends an event to Fathom. Its script loads with `defer`, so an event from
 * before the page has loaded waits for it. Without the script, as in
 * development or behind a content blocker, nothing is sent.
 *
 * @param name - Name of the event: an object and what happened to it, such as
 *   `search: opened`.
 */
export function trackEvent(name: string): void {
  if (globalThis.fathom || document.readyState === 'complete') {
    globalThis.fathom?.trackEvent(name)
    return
  }
  addEventListener('load', () => globalThis.fathom?.trackEvent(name), {
    once: true,
  })
}
