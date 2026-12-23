import type { LoaderContext, Loader } from 'astro/loaders'

import { parseFrontmatter } from '@astrojs/markdown-remark'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { setInterval } from 'node:timers/promises'
import { defineCollection } from 'astro:content'
import { readFile } from 'node:fs/promises'
import paths from 'virtual:moopress/paths'
import { existsSync } from 'node:fs'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'
import path from 'node:path'

import { ASTRO_IMAGE_PATTERN } from './utils/resolve-link'
import { escapeHtml } from './utils/escape-html'
import { listPages } from './utils/list-pages'
import { readTags } from './utils/read-tags'

/**
 * Entry of a collection as a loader gives it to Astro.
 */
type Entry = Parameters<LoaderContext['store']['set']>[0]

/**
 * Time in milliseconds between two looks at files that may appear or go away.
 * An editor may also remove a file right before it writes the new one.
 */
const LOOK_DELAY = 200

/**
 * Attribute that Astro gives an image in the HTML of a page. It holds the other
 * attributes as JSON until the image has its file in the site.
 */
const IMAGE_ATTRIBUTE_PATTERN = /__ASTRO_IMAGE_="[^"]+"/gu

/**
 * Text that the pages show, so it needs something to see.
 */
let visibleText = z
  .string()
  .refine(text => text.trim() !== '', 'must not be empty')

/**
 * Pages of the mutators, one `<name>.md` per mutator in the docs directory of
 * the plugin. The id of a page is the name of its file without `.md`, in the
 * letter case of the file.
 */
let mutators = defineCollection({
  schema: z.object({
    example: z.object({
      before: visibleText,
      after: z.string(),
    }),
    keywords: z.array(z.string()).optional(),
    shortDescription: visibleText,
    description: visibleText,
    title: visibleText,
  }),
  loader: createPagesLoader(),
})

/**
 * Changelog of the plugin: one entry with the id `changelog`, or none when the
 * plugin has no changelog.
 */
let changelog = defineCollection({
  loader: createFileLoader(paths.changelog, 'changelog'),
})

/**
 * Contributing guide of the plugin: one entry with the id `contributing`, or
 * none when the plugin has no `contributing.md`.
 */
let contributing = defineCollection({
  loader: createFileLoader(paths.contributing, 'contributing'),
})

export let collections = { contributing, changelog, mutators }

/**
 * Markdown file of the project that a collection holds as its only entry.
 */
interface ProjectFile {
  /**
   * Absolute path of the file.
   */
  file: string

  /**
   * Id of the entry, such as `changelog`.
   */
  id: string
}

/**
 * Stores an entry unless the site cannot show one of its images. Astro stops on
 * a missing image without the name of the page, and leaves an empty place for a
 * format that it does not know. The development server stops all pages then,
 * since Astro imports the images of the site together, and some mistakes keep
 * it so until a restart. So there the page shows the text of the image until
 * its file is right.
 *
 * @param context - Context of the loader.
 * @param entry - Entry with the images of its page.
 * @returns Whether the entry is stored.
 * @throws {Error} When the site cannot show an image and no server runs.
 */
function storeEntry(context: LoaderContext, entry: Entry): boolean {
  let { assetImports: images = [], rendered } = entry
  let { watcher, logger, config, store } = context
  let file = path.resolve(fileURLToPath(config.root), entry.filePath!)
  let files = images.map(image => path.resolve(file, '..', image))
  let problems = new Map<string, string>()
  for (let [index, image] of images.entries()) {
    let subject = `the image ${image} of ${path.relative('.', file)}`
    if (!existsSync(files[index]!)) {
      problems.set(
        image,
        `Cannot find ${subject}. Check the spelling and the letter case, or add the image.`,
      )
    } else if (!ASTRO_IMAGE_PATTERN.test(image)) {
      problems.set(
        image,
        `Cannot show ${subject}. Save it as AVIF, GIF, JPEG, PNG, SVG, TIFF or WebP.`,
      )
    }
  }
  if (!watcher && problems.size > 0) {
    throw new Error([...problems.values()].join('\n'))
  }
  for (let problem of problems.values()) {
    logger.warn(problem)
  }
  /* Astro skips an entry with the same text, even if its images differ. It also
     goes on to import the images of an entry that has lost them all, and stops
     once their files are gone too. The removal of the old entry helps both. */
  store.delete(entry.id)
  let isStored = store.set({
    ...entry,
    rendered: rendered && {
      ...rendered,
      html: showImageTexts(rendered.html, problems),
    },
    assetImports: images.filter(image => !problems.has(image)),
  })
  if (watcher && images.length > 0) {
    void followImages(context, entry, files)
  }
  return isStored
}

/**
 * Makes a loader that renders one Markdown file of the project into a
 * collection with one entry. During development, the entry follows the file: it
 * is rendered again when the file changes, and it is gone while the file is.
 *
 * @param file - Absolute path of the file, or null when the project has none.
 * @param id - Id of the entry, such as `changelog`.
 * @returns Loader of the collection.
 */
function createFileLoader(file: string | null, id: string): Loader {
  return prepareLoader({
    async load(context) {
      if (file === null) {
        return
      }
      let source = { file, id }
      await syncFile(context, source)
      let { watcher } = context
      watcher?.add(file)
      for (let event of ['change', 'add']) {
        watcher?.on(event, (changed: string) => {
          if (changed === file) {
            void reloadFile(context, source)
          }
        })
      }
      watcher?.on('unlink', removed => {
        if (removed === file) {
          void followRemovedFile(context, source)
        }
      })
    },
    name: `moopress-${id}`,
  })
}

/**
 * Stores an entry again once the file of an image appears or goes away. The
 * watcher of the server sees only the docs and the files that it was told
 * about, so it also gets the images: Vite keeps an image as it was, with its
 * size, until the watcher tells about a change.
 *
 * @param context - Context of the loader.
 * @param entry - Entry with all images of its page.
 * @param files - Absolute paths of the images.
 */
async function followImages(
  context: LoaderContext,
  entry: Entry,
  files: string[],
): Promise<void> {
  let { watcher, store } = context
  let stored = store.get(entry.id)
  let known = files.map(file => existsSync(file))
  watcher!.add(files.filter((_, index) => known[index]))
  for await (let _ of lookAgain(watcher!)) {
    /* The page has changed or is gone. */
    if (store.get(entry.id) !== stored) {
      return
    }
    if (files.some((file, index) => existsSync(file) !== known[index])) {
      storeEntry(context, entry)
      return
    }
  }
}

/**
 * Reads and renders a file of the project into the store of its collection. The
 * entry has the fields that Astro itself gives a Markdown file: the text
 * without the frontmatter, and the images with the path that they are relative
 * to.
 *
 * @param context - Context of the loader.
 * @param source - The file and the id of its entry.
 */
async function syncFile(
  { renderMarkdown, generateDigest, config, store }: LoaderContext,
  { file, id }: ProjectFile,
): Promise<void> {
  let text = await readFile(file, 'utf8')
  let rendered = await renderMarkdown(text, { fileURL: pathToFileURL(file) })
  store.set({
    filePath: path
      .relative(fileURLToPath(config.root), file)
      .split(path.sep)
      .join('/'),
    assetImports: rendered.metadata?.imagePaths,
    body: parseFrontmatter(text).content.trim(),
    digest: generateDigest(text),
    data: {},
    rendered,
    id,
  })
}

/**
 * Renders a file of the project again after a change.
 *
 * @param context - Context of the loader.
 * @param source - The file and the id of its entry.
 */
async function reloadFile(
  context: LoaderContext,
  source: ProjectFile,
): Promise<void> {
  try {
    await syncFile(context, source)
  } catch (error) {
    let { message, code } = error as NodeJS.ErrnoException
    /* A file that is gone by now has another event, the one of its removal. */
    if (code !== 'ENOENT') {
      context.logger.error(
        `Failed to reload ${path.basename(source.file)}: ${message}`,
      )
    }
  }
}

/**
 * Removes the entry of a removed file, and renders the file again once it is
 * back. The watcher does not always tell about the return. On Linux and Windows
 * it forgets a removed file and waits only for one missing file in a directory,
 * while the development server also waits there for a configuration file.
 *
 * @param context - Context of the loader.
 * @param source - The file and the id of its entry.
 */
async function followRemovedFile(
  context: LoaderContext,
  source: ProjectFile,
): Promise<void> {
  let { store } = context
  let watcher = context.watcher!
  for await (let _ of lookAgain(watcher)) {
    if (existsSync(source.file)) {
      watcher.add(source.file)
      await reloadFile(context, source)
      return
    }
    if (store.has(source.id)) {
      store.delete(source.id)
    }
  }
}

/**
 * Gives the images that the site cannot show their text back, so a browser
 * shows it in their place. Astro would leave them without any attributes.
 *
 * @param html - HTML of the page.
 * @param problems - What is wrong, by the address of the image in the page.
 * @returns HTML in which Astro fills in only the other images.
 */
function showImageTexts(html: string, problems: Map<string, string>): string {
  return html.replaceAll(IMAGE_ATTRIBUTE_PATTERN, attribute => {
    let [tag] = readTags(`<img ${attribute}>`)
    let { alt = '', src } = JSON.parse(tag!.attributes[0]!.value) as {
      alt?: string
      src: string
    }
    return problems.has(src) ? `alt="${escapeHtml(alt)}"` : attribute
  })
}

/**
 * Makes the loader of the mutator pages. Astro warns about a directory without
 * pages, so a build of a plugin with presets alone leaves the loader out. The
 * development server needs it then too, since the first page may appear while
 * it runs.
 *
 * @returns Loader of the collection.
 */
function createPagesLoader(): Loader {
  let loader = glob({
    generateId: ({ entry }) => entry.slice(0, -'.md'.length),
    base: pathToFileURL(paths.docs),
    pattern: '*.md',
  })
  return prepareLoader({
    ...loader,
    async load(context) {
      if (context.watcher || listPages(paths.docs).length > 0) {
        await loader.load(context)
      }
    },
  })
}

/**
 * Tells when to look for a file again, until the server stops.
 *
 * @param watcher - Watcher of the server.
 * @yields {null} After each delay.
 */
async function* lookAgain(
  watcher: NonNullable<LoaderContext['watcher']>,
): AsyncGenerator<null> {
  let looks = setInterval(LOOK_DELAY, null, { ref: false })
  for await (let look of looks) {
    /* The server has closed the watcher when nobody listens to it. */
    if (watcher.listenerCount('unlink') === 0) {
      return
    }
    yield look
  }
}

/**
 * Adapts a loader to the pages of a plugin.
 *
 * It starts with an empty collection. Astro keeps the rendered pages between
 * runs and renders a page again only when its file changes, while the HTML also
 * depends on the headings of the changelog, on Moopress and on the design.
 *
 * It also checks the images of the pages before Astro does, see `storeEntry`.
 *
 * @param loader - Loader that renders Markdown.
 * @returns Loader that renders all of it at every start.
 */
function prepareLoader(loader: Loader): Loader {
  return {
    ...loader,
    async load(context) {
      let { store } = context
      store.clear()
      await loader.load({
        ...context,
        store: { ...store, set: entry => storeEntry(context, entry) },
      })
    },
  }
}
