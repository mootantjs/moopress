import type { LoaderContext, Loader } from 'astro/loaders'
import type { Mock } from 'vitest'

import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { parseFrontmatter } from '@astrojs/markdown-remark'
import { setTimeout } from 'node:timers/promises'
import { rename, rm } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import path from 'node:path'

import type { ServerPaths } from '../../core/astro/site-data'

import { createDirectory } from '../helpers/create-directory'
import { writeFiles } from '../helpers/write-files'

/**
 * Watcher that tells only what a test makes it tell.
 */
interface FakeWatcher {
  /**
   * Adds a listener, such as the ones of a loader.
   */
  on(event: string, listener: (file: string) => void): void

  /**
   * Watches a file or several ones.
   */
  add: Mock<(files: string[] | string) => void>

  /**
   * Tells the listeners about an event of a file.
   */
  emit(event: string, file: string): void

  /**
   * Counts the listeners of an event.
   */
  listenerCount(event: string): number

  /**
   * Removes all the listeners, as the watcher of a stopped server does.
   */
  close(): void
}

/**
 * Collection as `app/content.config.ts` defines it.
 */
interface Collection {
  /**
   * Checks the frontmatter of a page.
   */
  schema: { safeParse(data: unknown): unknown }

  /**
   * Reads the files of the collection.
   */
  loader: Loader
}

/**
 * Frontmatter of the page of a mutator.
 */
const FRONTMATTER = {
  example: { before: 'setTimeout(save, 100)', after: '' },
  description: 'Changes the delay of a timer.',
  shortDescription: 'Changes the delay',
  title: 'Timer Delay',
}

/**
 * White space that a page shows and a check for an empty text may miss.
 */
const NO_BREAK_SPACE = '\u{A0}'

describe('collections', () => {
  /**
   * Entry of a collection as Astro stores it.
   */
  type Entry = Parameters<LoaderContext['store']['set']>[0]

  let entries = new Map<string, Entry>()
  let removeEntry = vi.fn((id: string) => entries.delete(id))
  let logWarning = vi.fn<(message: string) => void>()
  let logError = vi.fn<(message: string) => void>()
  let renderMarkdown = vi.fn(
    (markdown: string, { fileURL }: { fileURL: URL }) =>
      Promise.resolve({
        metadata: { imagePaths: markdown.match(/\.\/[^\s()]+/gu) ?? [] },
        html: `${fileURL.href}\n${markdown}`,
      }),
  )
  let watcher = createWatcher()
  let root = ''

  beforeEach(async () => {
    watcher = createWatcher()
    root = await createDirectory('content')
  })

  afterEach(async () => {
    watcher.close()
    entries.clear()
    vi.clearAllMocks()
    vi.doUnmock('astro:content')
    vi.doUnmock('virtual:moopress/paths')
    await rm(root, { recursive: true, force: true })
  })

  /**
   * Loads `app/content.config.ts` for a project.
   *
   * @param paths - Paths of the content of the project.
   * @returns Collections of the site.
   */
  async function getCollections(
    paths: Partial<ServerPaths>,
  ): Promise<Record<string, Collection>> {
    vi.resetModules()
    vi.doMock('astro:content', () => ({
      defineCollection: (collection: unknown) => collection,
    }))
    vi.doMock('virtual:moopress/paths', () => ({
      default: { contributing: null, changelog: null, docs: root, ...paths },
    }))
    let { collections } = await import('../../app/content.config')
    return collections as never
  }

  /**
   * Runs a loader on the entries as the development server of Astro does.
   *
   * @param loader - Loader of a collection.
   * @param fields - Fields of the context that differ, as in a build, which has
   *   no watcher.
   */
  async function load(
    loader: Loader,
    fields: Partial<LoaderContext> = {},
  ): Promise<void> {
    await loader.load({
      entryTypes: new Map([
        [
          '.md',
          {
            getEntryInfo: ({ contents }: { contents: string }) => {
              let { frontmatter, content } = parseFrontmatter(contents)
              return { body: content.trim(), data: frontmatter }
            },
            getRenderFunction:
              () => (page: { filePath: string; body: string }) =>
                renderMarkdown(page.body, {
                  fileURL: pathToFileURL(page.filePath),
                }),
          },
        ],
      ]),
      store: {
        set: (entry: Entry) => {
          let isNew = entries.get(entry.id)?.digest !== entry.digest
          if (isNew) {
            entries.set(entry.id, entry)
          }
          return isNew
        },
        get: (id: string) => entries.get(id),
        has: (id: string) => entries.has(id),
        clear: entries.clear.bind(entries),
        keys: () => [...entries.keys()],
        delete: removeEntry,
      },
      config: {
        root: pathToFileURL(`${path.join(root, '.moopress')}${path.sep}`),
        srcDir: pathToFileURL(`${path.join(root, 'app')}${path.sep}`),
      },
      parseData: ({ data }: { data: unknown }) => Promise.resolve(data),
      logger: { warn: logWarning, error: logError, info: vi.fn() },
      generateDigest: (text: string) => text,
      renderMarkdown,
      watcher,
      ...fields,
    } as never)
  }

  describe('mutators', () => {
    it('names the pages after their files', async () => {
      await writeFiles(root, {
        '100% #docs/Timer Delay.md': '---\nslug: other\n---\n\nText.\n',
        '100% #docs/nested/page.md': 'Text.\n',
        '100% #docs/timer-delay.md': 'Text.\n',
        '100% #docs/notes.txt': 'Text.\n',
      })
      let { mutators } = await getCollections({
        docs: path.join(root, '100% #docs'),
      })

      await load(mutators!.loader)

      expect([...entries.keys()].toSorted()).toStrictEqual([
        'Timer Delay',
        'timer-delay',
      ])
    })

    it('renders the pages anew at every start', async () => {
      await writeFiles(root, { 'timer-delay.md': 'Text.\n' })
      let { mutators } = await getCollections({})

      await load(mutators!.loader)
      let first = entries.get('timer-delay')
      await load(mutators!.loader)

      expect(entries.get('timer-delay')).toStrictEqual(first)
      expect(entries.get('timer-delay')).not.toBe(first)
    })

    it('builds a plugin without pages in silence', async () => {
      let { mutators } = await getCollections({ docs: path.join(root, 'docs') })

      await load(mutators!.loader, { watcher: undefined })
      expect(logWarning.mock.calls).toStrictEqual([])

      await writeFiles(root, { 'docs/timer-delay.md': 'Text.\n' })
      await load(mutators!.loader, { watcher: undefined })
      expect([...entries.keys()]).toStrictEqual(['timer-delay'])
      expect(logWarning.mock.calls).toStrictEqual([])
    })

    it('waits for the first page during development', async () => {
      let { mutators } = await getCollections({ docs: path.join(root, 'docs') })

      await load(mutators!.loader)
      expect(entries.size).toBe(0)

      await writeFiles(root, { 'docs/timer-delay.md': 'Text.\n' })
      watcher.emit('add', path.join(root, 'docs', 'timer-delay.md'))
      await vi.waitFor(() => {
        expect([...entries.keys()]).toStrictEqual(['timer-delay'])
      })
    })

    it('stops a build on a missing image with the name of the page', async () => {
      await writeFiles(root, {
        'docs/timer-delay.md':
          '![One](./one.png)\n\n![Two](./two.png)\n\n![Three](./three.png)\n',
        'docs/two.png': '',
      })
      let { mutators } = await getCollections({ docs: path.join(root, 'docs') })
      let page = path.relative('.', path.join(root, 'docs', 'timer-delay.md'))

      await expect(
        load(mutators!.loader, { watcher: undefined }),
      ).rejects.toThrow(
        [
          `Cannot find the image ./one.png of ${page}. Check the spelling and the letter case, or add the image.`,
          `Cannot find the image ./three.png of ${page}. Check the spelling and the letter case, or add the image.`,
        ].join('\n'),
      )
      expect(entries.size).toBe(0)
    })

    it('stops a build on an image in a format that Astro does not know', async () => {
      await writeFiles(root, {
        'docs/timer-delay.md': '![One](./one.PNG)\n\n![Two](./two.bmp)\n',
        'docs/one.PNG': '',
        'docs/two.bmp': '',
      })
      let { mutators } = await getCollections({ docs: path.join(root, 'docs') })
      let page = path.relative('.', path.join(root, 'docs', 'timer-delay.md'))

      await expect(
        load(mutators!.loader, { watcher: undefined }),
      ).rejects.toThrow(
        new Error(
          `Cannot show the image ./two.bmp of ${page}. Save it as AVIF, GIF, JPEG, PNG, SVG, TIFF or WebP.`,
        ),
      )
    })

    it('accepts a page whose mutant only drops code', async () => {
      let { mutators } = await getCollections({})

      expect(mutators!.schema.safeParse(FRONTMATTER)).toStrictEqual({
        data: FRONTMATTER,
        success: true,
      })
    })

    it.each([
      ['title', { title: '' }],
      ['title', { title: ` ${NO_BREAK_SPACE}\t` }],
      ['description', { description: ' ' }],
      ['shortDescription', { shortDescription: '\n' }],
      ['example.before', { example: { after: 'save()', before: ' ' } }],
    ])('refuses a page without visible text in %s', async (field, fields) => {
      let { mutators } = await getCollections({})

      expect(
        mutators!.schema.safeParse({ ...FRONTMATTER, ...fields }),
      ).toMatchObject({
        error: {
          issues: [{ message: 'must not be empty', path: field.split('.') }],
        },
        success: false,
      })
    })
  })

  describe.each(['changelog', 'contributing'] as const)('%s', id => {
    let other = ''
    let file = ''

    beforeEach(() => {
      other = path.join(root, 'other.md')
      file = path.join(root, `${id}.md`)
    })

    /**
     * Writes the file and loads its collection.
     *
     * @param text - Markdown to write.
     */
    async function loadFile(text: string): Promise<void> {
      await writeFiles(root, { [`${id}.md`]: text })
      let collections = await getCollections({ [id]: file })
      await load(collections[id]!.loader)
      removeEntry.mockClear()
    }

    it('holds the text without the frontmatter, and the images', async () => {
      let text = '---\ntitle: Hidden\n---\n\n# Title\n\n![Panel](./panel.png)\n'
      await writeFiles(root, { 'panel.png': '' })

      await loadFile(text)

      expect([...entries.values()]).toStrictEqual([
        {
          rendered: {
            html: `${pathToFileURL(file).href}\n${text}`,
            metadata: { imagePaths: ['./panel.png'] },
          },
          body: '# Title\n\n![Panel](./panel.png)',
          assetImports: ['./panel.png'],
          filePath: `../${id}.md`,
          digest: text,
          data: {},
          id,
        },
      ])
    })

    it('is empty without the file', async () => {
      entries.set(id, { data: {}, id })
      let collections = await getCollections({})

      await load(collections[id]!.loader)

      expect([...entries.keys()]).toStrictEqual([])
      expect(watcher.add.mock.calls).toStrictEqual([])
    })

    it.each(['change', 'add'])('renders the file again on %s', async event => {
      await loadFile('one')

      await writeFiles(root, { [`${id}.md`]: 'two' })
      watcher.emit(event, file)

      await vi.waitFor(() => {
        expect(entries.get(id)?.body).toBe('two')
      })
    })

    it('removes the entry with the file and brings it back', async () => {
      await loadFile('one')

      await rm(file)
      watcher.emit('unlink', file)
      await vi.waitFor(() => {
        expect(removeEntry.mock.calls).toStrictEqual([[id]])
      })
      /* The next look must not remove the entry again, as Astro would save the
         entries later and later. */
      await setTimeout(300)
      expect(removeEntry.mock.calls).toHaveLength(1)
      expect(watcher.add.mock.calls).toStrictEqual([[file]])

      /* The file comes back with its text, so no look finds it still empty. */
      await writeFiles(root, { 'other.md': 'two' })
      await rename(other, file)
      await vi.waitFor(() => {
        expect(entries.get(id)?.body).toBe('two')
      })
      expect(watcher.add.mock.calls).toStrictEqual([[file], [file]])
    })

    it('keeps the entry of a file that is back at once', async () => {
      await loadFile('one')

      await writeFiles(root, { [`${id}.md`]: 'two' })
      watcher.emit('unlink', file)
      await vi.waitFor(() => {
        expect(entries.get(id)?.body).toBe('two')
      })

      /* Astro takes the new text only after the removal of the old one. */
      expect(removeEntry.mock.calls).toStrictEqual([[id]])
      expect(watcher.add.mock.calls).toStrictEqual([[file], [file]])
    })

    it('shows the page without a missing image until its file appears', async () => {
      await writeFiles(root, { 'panel.png': '' })

      await loadFile('![One](./one.png) ![Two](./two.png) ![P](./panel.png)')

      expect(entries.get(id)?.assetImports).toStrictEqual(['./panel.png'])
      expect(logWarning.mock.calls).toStrictEqual([
        [expect.stringMatching(/^Cannot find the image \.\/one\.png of /u)],
        [expect.stringMatching(/^Cannot find the image \.\/two\.png of /u)],
      ])

      /* The first look finds nothing. */
      await setTimeout(300)
      await writeFiles(root, { 'one.png': '' })
      await vi.waitFor(() => {
        expect(entries.get(id)?.assetImports).toStrictEqual([
          './one.png',
          './panel.png',
        ])
      })

      await writeFiles(root, { 'two.png': '' })
      await vi.waitFor(() => {
        expect(entries.get(id)?.assetImports).toStrictEqual([
          './one.png',
          './two.png',
          './panel.png',
        ])
      })
    })

    it('makes the server watch the images that exist', async () => {
      await writeFiles(root, { 'panel.png': '' })

      await loadFile('![One](./one.png) ![P](./panel.png)')

      expect(watcher.add.mock.calls).toContainEqual([
        [path.join(root, 'panel.png')],
      ])
    })

    it('shows the text of an image while its file is gone', async () => {
      let html = [
        String.raw`<img class="wide" __ASTRO_IMAGE_="{&#x22;src&#x22;:&#x22;./one.png&#x22;,&#x22;alt&#x22;:&#x22;It&#x27;s \&#x22;A\&#x22; &#x26; B&#x22;,&#x22;index&#x22;:0}">`,
        '<img __ASTRO_IMAGE_="{&#x22;src&#x22;:&#x22;./one.png&#x22;,&#x22;index&#x22;:1}">',
        '<img __ASTRO_IMAGE_="{&#x22;src&#x22;:&#x22;./two.png&#x22;,&#x22;alt&#x22;:&#x22;Two&#x22;,&#x22;index&#x22;:0}">',
      ]
      renderMarkdown.mockResolvedValueOnce({
        metadata: { imagePaths: ['./one.png', './two.png'] },
        html: html.join('\n'),
      })
      await writeFiles(root, { 'one.png': '', 'two.png': '' })
      await loadFile('![One](./one.png) ![Two](./two.png)')
      expect(entries.get(id)?.rendered?.html).toBe(html.join('\n'))
      /* The first look finds no change, so it must not store the entry again,
         as Astro would save the entries later and later. */
      await setTimeout(300)
      expect(removeEntry.mock.calls).toStrictEqual([])

      await rm(path.join(root, 'one.png'))
      await vi.waitFor(() => {
        expect(entries.get(id)?.rendered?.html).toBe(
          [
            '<img class="wide" alt="It\'s &quot;A&quot; &amp; B">',
            '<img alt="">',
            html[2],
          ].join('\n'),
        )
      })
      expect(entries.get(id)?.assetImports).toStrictEqual(['./two.png'])
      expect(logWarning.mock.calls).toStrictEqual([
        [expect.stringMatching(/^Cannot find the image \.\/one\.png of /u)],
      ])

      await writeFiles(root, { 'one.png': '' })
      await vi.waitFor(() => {
        expect(entries.get(id)?.rendered?.html).toBe(html.join('\n'))
      })
      expect(logWarning.mock.calls).toHaveLength(1)
    })

    it('stops to wait for an image that the page no longer has', async () => {
      await loadFile('![One](./one.png)')

      await writeFiles(root, { [`${id}.md`]: 'two' })
      watcher.emit('change', file)
      await vi.waitFor(() => {
        expect(entries.get(id)?.body).toBe('two')
      })
      await writeFiles(root, { 'one.png': '' })
      await setTimeout(500)

      expect(entries.get(id)?.body).toBe('two')
    })

    it('makes Astro forget the images of a page that has lost them', async () => {
      await writeFiles(root, { 'one.png': '' })
      await loadFile('![One](./one.png)')

      await writeFiles(root, { [`${id}.md`]: 'two' })
      watcher.emit('change', file)

      await vi.waitFor(() => {
        expect(entries.get(id)?.body).toBe('two')
      })
      expect(removeEntry.mock.calls).toStrictEqual([[id]])
    })

    it('stops to look for a removed file when the server stops', async () => {
      await loadFile('one')

      watcher.emit('unlink', file)
      watcher.close()
      await setTimeout(500)

      expect(watcher.add.mock.calls).toStrictEqual([[file]])
    })

    it('ignores other files', async () => {
      await loadFile('one')
      let { length } = renderMarkdown.mock.calls

      watcher.emit('change', other)
      watcher.emit('add', other)
      watcher.emit('unlink', other)
      watcher.emit('change', file)

      await vi.waitFor(() => {
        expect(renderMarkdown.mock.calls).toHaveLength(length + 1)
      })
      await setTimeout(300)
      expect(renderMarkdown.mock.calls).toHaveLength(length + 1)
      expect(watcher.add.mock.calls).toStrictEqual([[file]])
    })

    it('says nothing about a file that is gone before it is read', async () => {
      await loadFile('one')

      await rm(file)
      watcher.emit('change', file)
      await setTimeout(100)

      expect(logError.mock.calls).toStrictEqual([])
      expect(entries.get(id)?.body).toBe('one')
    })

    it('keeps the last text of a file with a broken frontmatter', async () => {
      await loadFile('one')

      await writeFiles(root, { [`${id}.md`]: '---\ntitle: [\n---\n\ntwo\n' })
      watcher.emit('change', file)
      await vi.waitFor(() => {
        expect(logError.mock.calls).toStrictEqual([
          [expect.stringMatching(new RegExp(`^Failed to reload ${id}`, 'u'))],
        ])
      })

      expect(entries.get(id)?.body).toBe('one')
    })
  })
})

/**
 * Makes a watcher for the loaders.
 *
 * @returns Watcher without files and listeners.
 */
function createWatcher(): FakeWatcher {
  let listeners: [event: string, listener: (file: string) => void][] = []
  return {
    emit: (event, file) => {
      for (let [name, listener] of listeners) {
        if (name === event) {
          listener(file)
        }
      }
    },
    listenerCount: event => listeners.filter(([name]) => name === event).length,
    on: (event, listener) => {
      listeners.push([event, listener])
    },
    close: () => {
      listeners = []
    },
    add: vi.fn(),
  }
}
