import { describe, expect, it, vi } from 'vitest'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import vm from 'node:vm'

/**
 * Page that the script runs on.
 */
interface Page {
  /**
   * Listeners the script added to the window, by event.
   */
  listeners: Map<string, () => void>

  /**
   * Sidebar content of the page, or null without a sidebar.
   */
  content: HTMLElement | null
}

/**
 * Storage that keeps its items in a map, like `sessionStorage`.
 */
class MemoryStorage {
  /**
   * Saved texts by their keys.
   */
  public items = new Map<string, string>()

  /**
   * Reads the text saved under a key.
   *
   * @param key - Name the text is saved under.
   * @returns The text, or null when nothing is saved under the key.
   */
  public getItem(key: string): string | null {
    return this.items.get(key) ?? null
  }

  /**
   * Saves a text under a key, replacing the text it had.
   *
   * @param key - Name the text is saved under.
   * @param value - Text to save.
   */
  public setItem(key: string, value: string): void {
    this.items.set(key, value)
  }
}

/**
 * Element of the page as the script reads it.
 */
class HTMLElement {
  /**
   * Data attributes of the element.
   */
  public dataset: Record<string, undefined | string> = {}

  /**
   * Scroll position of the element.
   */
  public scrollTop = 0
}

/**
 * Source of the script that keeps the scroll position of the sidebar.
 */
let source = await readFile(
  path.join(
    import.meta.dirname,
    '../../../../app/components/Sidebar/sidebar-scroll.js',
  ),
  'utf8',
)

/**
 * Runs the script on a page with a sidebar of a site.
 *
 * @param storage - Storage of the tab, or a function that throws as browsers
 *   that block site data do.
 * @param key - Key of the site in the sidebar, or null without a sidebar.
 * @returns The page after the script.
 */
function runScript(
  storage: MemoryStorage | (() => never),
  key: string | null,
): Page {
  let content = null
  if (key !== null) {
    content = new HTMLElement()
    content.dataset['scrollKey'] = key
  }
  let listeners = new Map<string, () => void>()
  let context = vm.createContext({
    addEventListener: (event: string, listener: () => void) => {
      listeners.set(event, listener)
    },
    document: { querySelector: () => content },
    HTMLElement,
  })
  Object.defineProperty(context, 'sessionStorage', {
    get: typeof storage === 'function' ? storage : () => storage,
  })
  vm.runInContext(source, context)
  return { listeners, content }
}

describe('sidebar-scroll', () => {
  it('restores the position of the sidebar of the same site', () => {
    let storage = new MemoryStorage()
    storage.setItem('sidebar-scroll:/react/', '120')

    let { content } = runScript(storage, '/react/')

    expect(content?.scrollTop).toBe(120)
  })

  it('keeps the positions of sites on one origin apart', () => {
    let storage = new MemoryStorage()
    storage.setItem('sidebar-scroll', '600')
    storage.setItem('sidebar-scroll:/vue/', '300')

    let { content } = runScript(storage, '/react/')

    expect(content?.scrollTop).toBe(0)
  })

  it('saves the position when the page is left', () => {
    let storage = new MemoryStorage()
    let { listeners, content } = runScript(storage, '/react/')
    content!.scrollTop = 42
    listeners.get('pagehide')!()

    expect(storage.items).toStrictEqual(
      new Map([['sidebar-scroll:/react/', '42']]),
    )
  })

  it('does nothing on a page without a sidebar', () => {
    let storage = new MemoryStorage()
    let getItem = vi.spyOn(storage, 'getItem')

    let { listeners } = runScript(storage, null)

    expect(getItem).not.toHaveBeenCalled()
    expect(listeners.size).toBe(0)
  })

  it('leaves the sidebar alone when the browser blocks the storage', () => {
    let { listeners, content } = runScript(() => {
      throw new Error('The operation is insecure.')
    }, '/react/')

    expect(content?.scrollTop).toBe(0)
    expect(listeners.size).toBe(0)
  })

  it('keeps the page working when the position cannot be saved', () => {
    let storage = new MemoryStorage()
    vi.spyOn(storage, 'setItem').mockImplementation(() => {
      throw new Error('The quota has been exceeded.')
    })
    let { listeners } = runScript(storage, '/react/')

    expect(() => {
      listeners.get('pagehide')!()
    }).not.toThrow()
  })
})
