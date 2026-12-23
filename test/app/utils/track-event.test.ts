import { afterEach, describe, expect, it, vi } from 'vitest'

import { trackEvent } from '../../../app/utils/track-event'

/**
 * Stubs the page with the state of its loading.
 *
 * @param readyState - Loading state of the document.
 * @returns Stub of `addEventListener` of the window.
 */
function stubPage(
  readyState: DocumentReadyState,
): ReturnType<typeof vi.fn<typeof addEventListener>> {
  let listen = vi.fn<typeof addEventListener>()
  vi.stubGlobal('document', { readyState })
  vi.stubGlobal('addEventListener', listen)
  return listen
}

describe('trackEvent', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('sends the event when Fathom is ready', () => {
    let fathom = { trackEvent: vi.fn() }
    vi.stubGlobal('fathom', fathom)
    let listen = stubPage('loading')

    trackEvent('search: opened')

    expect(fathom.trackEvent).toHaveBeenCalledWith('search: opened')
    expect(listen).not.toHaveBeenCalled()
  })

  it('sends nothing on a loaded page without Fathom', () => {
    vi.stubGlobal('fathom', undefined)
    let listen = stubPage('complete')

    trackEvent('search: opened')

    expect(listen).not.toHaveBeenCalled()
  })

  it('waits for the page to load the script of Fathom', () => {
    vi.stubGlobal('fathom', undefined)
    let listen = stubPage('interactive')

    trackEvent('code block: copied')

    expect(listen).toHaveBeenCalledWith('load', expect.any(Function), {
      once: true,
    })
    let fathom = { trackEvent: vi.fn() }
    vi.stubGlobal('fathom', fathom)
    let onLoad = listen.mock.calls[0]![1] as () => void
    onLoad()

    expect(fathom.trackEvent).toHaveBeenCalledWith('code block: copied')
  })

  it('sends nothing after the load when Fathom is blocked', () => {
    vi.stubGlobal('fathom', undefined)
    let listen = stubPage('interactive')

    trackEvent('code block: copied')
    let onLoad = listen.mock.calls[0]![1] as () => void

    expect(() => {
      onLoad()
    }).not.toThrow()
  })
})
