# Moopress

<a href="https://raw.githubusercontent.com/mootantjs/moopress/main/assets/logo-light.svg#gh-light-mode-only">
  <img
    src="https://raw.githubusercontent.com/mootantjs/moopress/main/assets/logo-light.svg"
    alt="Moopress Logo"
    align="right"
    width="160"
  />
</a>

<a href="https://raw.githubusercontent.com/mootantjs/moopress/main/assets/logo-dark.svg#gh-dark-mode-only">
  <img
    src="https://raw.githubusercontent.com/mootantjs/moopress/main/assets/logo-dark.svg"
    alt="Moopress Logo"
    align="right"
    width="160"
  />
</a>

[![Version](https://img.shields.io/npm/v/moopress.svg?color=b8f12a&labelColor=f4f2ec)](https://npmjs.com/package/moopress)
[![Code Coverage](https://img.shields.io/codecov/c/github/mootantjs/moopress.svg?color=b8f12a&labelColor=f4f2ec)](https://codecov.io/gh/mootantjs/moopress)
[![GitHub License](https://img.shields.io/badge/license-MIT-232428.svg?color=b8f12a&labelColor=f4f2ec)](https://github.com/mootantjs/moopress/blob/main/license.md)

Static site generator for Mootant plugins.

[Mootant](https://mootant.org) plugins add mutators: small changes to code that
show which bugs tests miss. Moopress builds the site of a plugin in the design
of mootant.org from what the plugin already has: its mutators and presets, a
Markdown page for each mutator, `package.json`, the changelog and the
contributing guide. The site has search, social images and a Markdown version of
every page for AI agents.

## Quick start

Install Moopress in the plugin (Node.js 22.23.4 or newer):

```sh
npm install -D moopress
```

Write a page for each mutator in `docs/`, with the exact name of the mutator,
such as `docs/timer-delay.md` for the `timer-delay` mutator:

```md
---
title: timer-delay
description:
  Changes the delay of setTimeout and setInterval. Tests catch these mutants
  with fake timers that check when the callback runs.
shortDescription: Changes the delay of a timer.
example:
  before: 'setTimeout(save, 1000)'
  after: 'setTimeout(save, 0)'
---

This mutator changes the delay of `setTimeout` and `setInterval` to `0`.
```

Then run Moopress:

```sh
npx moopress dev       # Server that updates the site as files change
npx moopress build     # Static site in .moopress/dist
npx moopress preview   # Server for the built site
```

Moopress keeps its caches and the built site in `.moopress`. Add it to
`.gitignore`.

Moopress imports the plugin, ES modules or CommonJS, from the entry in
`package.json`: `exports`, `main` or `module`. Build the plugin first, or set
[`plugin.entry`](#configuration) to its source, such as `./index.ts`.

## Pages

| Page            | Address                   | Content                                                                  |
| --------------- | ------------------------- | ------------------------------------------------------------------------ |
| Home            | `/`                       | Install command, configuration, mutators and presets                     |
| Getting started | `/guide/getting-started`  | Install, configure and run; presets, all mutators, turning a mutator off |
| Mutators        | `/mutators`               | A card for each mutator with its example                                 |
| Mutator         | `/mutators/<name>`        | The page from `docs/<name>.md`, with its example                         |
| Community       | `/community`              | A card for each page of the community                                    |
| Contributing    | `/community/contributing` | `contributing.md` of the plugin                                          |
| Changelog       | `/community/changelog`    | `changelog.md` of the plugin                                             |
| Not found       | `/404`                    | Page for missing addresses                                               |

The pages of the community exist when the plugin has their files, in any letter
case, such as `CHANGELOG.md`. A plugin with presets alone has no Mutators page.
Addresses are relative to [`base`](#deployment). Pages are files such as
`mutators/timer-delay.html`, linked without `.html`.

The home page shows up to 3 mutators as cards. With more, it shows
`plugin.featuredMutator` in full with its `description` and links to all of them
by name.

The header shows the version of `package.json`, which links to the changelog, or
to the release on GitHub without one. The footer has the license of
`package.json`, which links to the license file, the copyright line with the
author and the social links. When `package.json` has `"private": true`, the
install command leaves the plugin out, and the site says to add it from its
repository or workspace.

The build also writes files for search engines, link previews and agents:

- a Markdown version of every page: `/index.md` for the home page and the
  address of every other page with `.md`, such as `/mutators/timer-delay.md`
- `/llms.txt`, a list of the Markdown pages for agents
- `/search-index.json`, the index of the search in the header
- an image for link previews of each page, such as
  `/mutators/timer-delay/open-graph.png`
- `/sitemap-index.xml`, when the address of the site is known
- `/manifest.webmanifest`
- `/robots.txt`, only for a site at the root of its host, since crawlers read it
  only there. Like mootant.org, it allows search, AI answers and AI training.
  For a site under a path, add a line with its sitemap to the `robots.txt` of
  the host, such as `Sitemap: https://mootant.org/react/sitemap-index.xml`.

## Mutator pages

Moopress reads the plugin's `mutators` and `presets` and pairs every mutator
with `docs/<name>.md`. A mutator without a page, or a page without a mutator,
stops the build with the names and paths to fix.

Each page starts with frontmatter:

| Field              | Content                                                                 |
| ------------------ | ----------------------------------------------------------------------- |
| `title`            | Heading and title of the page, usually the name of the mutator          |
| `description`      | Text for search engines, link previews and the example on the home page |
| `shortDescription` | One sentence for the cards and tables of mutators                       |
| `example.before`   | Code before the change                                                  |
| `example.after`    | Code after the change, or `''` when the mutant only removes code        |
| `keywords`         | Optional list of keywords for search engines                            |

The body follows the [mutator pages](https://mootant.org/mutators) of Mootant: a
first paragraph, then `## Changes`, `## Kill a surviving mutant`,
`## Configuration` and `## Skipped changes`. Moopress shows them as mootant.org
does:

- The first paragraph is the lead of the page. When it has a sentence with
  `Tests catch`, such as `Tests catch these mutants with…`, that sentence
  becomes the lead in a paragraph of its own.
- Inline code pairs such as `a + b` → `a - b` and tables with `Code` and
  `Mutant` columns mark what a mutant changes.
- A table with `Reason`, `Example` and `Rule` columns lists skipped changes.
  Each row needs an example such as `1000 * 60` → `1000 / 60`, and a rule with
  its category, such as `timer-delay`, noise.
- `## Kill a surviving mutant` shows the mutant in the function as a removed and
  an added line, highlights the check that catches it and sets off the verdict.
  Write the mutant as `before` → `after` above the test, and start the verdict
  with `With the mutant`:

````md
## Kill a surviving mutant

Take this function:

```ts
export function scheduleSave(): void {
  setTimeout(save, 1000)
}
```

The mutant `setTimeout(save, 1000)` → `setTimeout(save, 0)` survives a test that
only runs all timers. Check that the callback has not run before the delay:

```ts
it('saves after a second', () => {
  vi.useFakeTimers()
  scheduleSave()

  vi.advanceTimersByTime(999)
  expect(save).not.toHaveBeenCalled()

  vi.advanceTimersByTime(1)
  expect(save).toHaveBeenCalledOnce()
})
```

With the mutant, `save` runs too early, so `expect(save).not.toHaveBeenCalled()`
fails.
````

Sections of another shape stay as written, and Moopress warns when it cannot
find the mutant, the check or the verdict in this one.

To show a mutant in another code block, end the line of the original code with
`// [!code --]` and the mutant line right below it with `// [!code ++]`. The
page marks what changed and leaves the comments out:

```ts
setTimeout(save, 1000) // [!code --]
setTimeout(save, 0) // [!code ++]
```

Where `//` does not start a comment, use a comment of the language, such as
`<!-- [!code --] -->` in HTML and Vue templates. Between the tags of JSX, where
a comment would take its line with it or show as `{}`, give the numbers of the
lines after the language instead, counted from 1:

<!-- prettier-ignore -->
````md
```tsx remove=2 add=3
<p>
  {count > 0 && <Badge count={count} />}
  {count >= 0 && <Badge count={count} />}
</p>
```
````

`highlight=2` marks a line without a change. The `-` and `+` lines of a `diff`
block get no marks.

Links work as on GitHub, in Markdown and in HTML: a link to another page, such
as `./promise-all.md`, goes to its page on the site, a link to the changelog or
the contributing guide goes to its Community page, and a link to another file of
the repository goes to the file on GitHub. Without a known repository, such a
link becomes plain text. Moopress warns about a link to a page that does not
exist.

The site has copies of the images of the plugin, such as
`![Timeline](./images/timeline.png)` or
`<img src="./images/timeline.png" width="300">`, and shows other images of the
repository from GitHub. An image wider than the text shrinks to its width. The
Markdown versions of the pages link images to the files on GitHub.

## Configuration

Moopress takes the name, description, author, address and repository of the site
from `package.json`. To change them, add `moopress.config.ts` (or `.mts`, `.js`,
`.mjs`) to the plugin. With `"type": "commonjs"` in `package.json`, use `.mts`
or `.mjs`:

```ts
import { defineConfig } from 'moopress'

export default defineConfig({
  site: 'https://react.mootant.org',
  analytics: {
    fathom: { site: 'ABCDEFG' },
  },
})
```

| Option                   | Description                                                                                                                                                                                  | Default                                                                                                                                                |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `site`                   | Address of the deployed site, for canonical links, the sitemap and social images                                                                                                             | `homepage` of `package.json` when it is an HTTP(S) address without credentials, a query or a fragment, and not a page of npm or a code host            |
| `base`                   | Path the site is served under, such as `/react/`                                                                                                                                             | The path of `site`, or `/`                                                                                                                             |
| `title`                  | Name of the plugin, such as `React Plugin`. Page titles name the site after it: `Mootant React Plugin`                                                                                       | `<Namespace> Plugin` for a namespace from `plugin.namespace` or the package name, else the package name                                                |
| `description`            | Text of the home page, for search engines and link previews. Required here or in `package.json`                                                                                              | `description` of `package.json`                                                                                                                        |
| `slogan`                 | Phrase after the site name in the title of the home page and its link previews                                                                                                               | None: the title is the site name alone                                                                                                                 |
| `author`                 | Author in the copyright line of the footer: `Name <email> (url)` or `{ name, url }`, or `false` for no copyright line. The site never shows the email                                        | `author` of `package.json`                                                                                                                             |
| `socialLinks`            | Social links of the footer, HTTPS addresses for any of `x`, `bluesky`, `mastodon` and `github`, or `false` for none                                                                          | The X, Bluesky and Mastodon accounts of Mootant                                                                                                        |
| `banner`                 | Notice above the header of every page                                                                                                                                                        | None                                                                                                                                                   |
| `docs`                   | Directory with the mutator pages, relative to the plugin                                                                                                                                     | `docs`                                                                                                                                                 |
| `outDir`                 | Directory of the built site, relative to the plugin                                                                                                                                          | `.moopress/dist`                                                                                                                                       |
| `hosting`                | Host whose files the build adds: `netlify`, see [Deployment](#deployment)                                                                                                                    | `netlify` in a build on Netlify, else none                                                                                                             |
| `repository`             | GitHub repository: `owner/name`, its address or the address of the directory of the plugin, such as `https://github.com/owner/name/tree/main/packages/plugin`, or `false` for no links to it | `repository` of `package.json`, with its `directory`, when it is on GitHub                                                                             |
| `branch`                 | Branch of the links to files. Set it for a branch with a slash, such as `release/1.x`                                                                                                        | The branch in the address of the repository, else `main`                                                                                               |
| `plugin.entry`           | Module that exports the plugin, relative to the plugin, such as `./index.ts`                                                                                                                 | The entry of the package from `exports`, `main` or `module`                                                                                            |
| `plugin.export`          | Name of the export with the plugin                                                                                                                                                           | The only export that is an object with `mutators`                                                                                                      |
| `plugin.featuredMutator` | Name of the mutator shown as an example on the home page and in Getting started, such as `effect-dependencies`. The preset of Getting started must turn it on                                | The one with the shortest example                                                                                                                      |
| `plugin.namespace`       | Namespace in the examples, as `react` in `plugins: { react }`                                                                                                                                | From the package name: `@mootant/plugin-<namespace>`, `mootant-plugin-<namespace>` or `@scope/mootant-plugin-<namespace>`; else the name of the export |
| `analytics.fathom`       | Fathom Analytics, with the site ID from the dashboard in `site`                                                                                                                              | No analytics                                                                                                                                           |

Moopress checks the configuration and names an unknown option or a wrong value.

`analytics.fathom` loads the Fathom script on every page of a production build,
but not in `moopress dev`. `script` changes the address of the script, such as
to `https://cdn-eu.usefathom.com/script.js` for Extreme EU Isolation.
`honorDnt`, `canonical` and `auto` turn options of the script on and off, and
`events: false` stops the events that the site sends, such as `search: opened`.

## Command line

```text
Usage:
  $ moopress <command> [options]

Commands:
  build              Build the site of the plugin
  dev                Start a server that updates the site as files change
  preview            Serve the built site

Options:
  --root <path>      Plugin directory (default: the current directory)
  --config <path>    Configuration file (default: moopress.config.ts, .mts,
                     .js or .mjs in the plugin directory)
  --out-dir <path>   build, preview: directory of the built site (default:
                     outDir of the configuration or .moopress/dist)
  --port <number>    dev, preview: port of the server (default: 4321)
  --host             dev, preview: listen on all addresses, not only localhost
  --open             dev, preview: open the site in the browser
  -h, --help         Display this message
  -v, --version      Display version number
```

`--config` and `--out-dir` are relative to the current directory. `moopress dev`
updates the pages when the docs, the changelog, the contributing guide or the
plugin change, and restarts when the configuration or `package.json` changes.
When the new configuration has an error, Moopress prints it and keeps the server
with the previous configuration. After a change of a module that the
configuration imports, restart it yourself: Node.js keeps imported modules in
memory. Errors end the command with exit code 1 and name the file, the line and
the column when they are known.

## Deployment

`moopress build` builds the site in `.moopress/dist`. With `outDir` or
`--out-dir`, it copies the site to that directory, and `moopress preview` serves
it from there, without the headers and redirects of a host:

```sh
npx moopress build --out-dir site
npx moopress preview --out-dir site
```

Upload the directory to a static host that serves `page.html` for `/page`, such
as GitHub Pages or Cloudflare Pages. Upload its hidden files too: without
`.nojekyll`, GitHub Pages leaves out `_astro/`.

Set `site` to the address of the deployed site, or put it in `homepage` of
`package.json`. With it, pages get canonical links and link previews with
images, and the build writes the sitemap. `base` defaults to the path of `site`,
so a site at `https://mootant.org/react/` is served under `/react/`. Set `base`
yourself when the site has no known address.

The copy replaces only a site that Moopress wrote: it refuses a directory with
other files, such as `docs` or the build of the package, or with files that were
added or changed since the last copy. `.moopress` holds the list of these files,
so in a fresh clone of a repository that keeps the site, remove the directory
before the build.

On Netlify, the build also writes what mootant.org has there: headers,
redirects, and an edge function that answers a request that prefers
`text/markdown` with the Markdown version of the page. Set the build command to
`npx moopress build` and the publish directory to `.moopress/dist`, or to
`outDir`, and add `.netlify/` to `.gitignore`. Netlify looks for the edge
function in the base directory of its build settings, so in a repository with
several packages make the plugin the base or package directory. Netlify reads
rules of your own from `netlify.toml` together with these files.

A site for Netlify that is built elsewhere, such as in GitHub Actions, needs
`hosting: 'netlify'`, `SITE_NAME` with the name of the site on Netlify for the
redirect, and `netlify deploy --no-build` in the plugin directory with
`.netlify/v1` of the build. A site under a path, such as
`https://mootant.org/react/`, is a Netlify site of its own that the host shows
through a proxy, such as `/react/* https://plugin-react.netlify.app/:splat 200`
in the `_redirects` of the host.

## JavaScript API

```ts
import { build, develop, preview } from 'moopress'

let { outDir } = await build({ root: 'packages/plugin-timers' })

let server = await develop({ root: 'packages/plugin-timers', port: 3000 })
console.log(server.url)
await server.stop()
```

| Function               | Options                                            | Result                                        |
| ---------------------- | -------------------------------------------------- | --------------------------------------------- |
| `build(options)`       | `root`, `config`, `outDir`                         | `{ outDir }`: absolute path of the built site |
| `develop(options)`     | `root`, `config`, `port`, `host`, `open`           | Running server with `url` and `stop()`        |
| `preview(options)`     | `root`, `config`, `outDir`, `port`, `host`, `open` | Running server with `url` and `stop()`        |
| `defineConfig(config)` | Configuration                                      | The same configuration, with types            |

The options match those of the command line, and every one is optional. Relative
paths are relative to the current directory when the function is called. The
package also exports the types of the options, such as `BuildOptions`, and the
type of the configuration, `Config`.

Builds in one process run one after another. In several processes, run one build
of a plugin at a time, since they share its `.moopress`. While `develop()` runs,
start other commands in another process: in the same one, its server stops
following the docs. `build()` and `preview()` set `NODE_ENV` to `production`,
and `develop()` sets it to `development`.

## Contributing

See the
[Contributing Guide](https://github.com/mootantjs/moopress/blob/main/contributing.md).

## License

MIT &copy; [Azat S.](https://azat.io)
