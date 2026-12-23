import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import path from 'node:path'

/**
 * Builds the site of the plugin in the working directory with `npx moopress
 * build`, as users do, into the directory of the first argument, if any. Then
 * checks the files of the site, the links and scripts of its pages, its search
 * and its sitemap, and opens its pages on the servers of `preview` and `dev`.
 */

let [, , outDirectory] = process.argv
let command = 'npx --no-install moopress build'
let build = spawnSync(
  outDirectory === undefined ? command : (
    `${command} --out-dir "${outDirectory}"`
  ),
  { stdio: 'inherit', shell: true },
)
if (build.error) {
  throw build.error
}
if (build.status !== 0) {
  throw new Error(`moopress ended with ${build.status ?? build.signal}.`)
}

let site = outDirectory ?? path.join('.moopress', 'dist')
let { repository, homepage } = JSON.parse(readFileSync('package.json', 'utf8'))
let address = new URL(homepage)
let problems = new Set()

let pages = [
  'index',
  'guide/getting-started',
  'mutators',
  'mutators/timer-delay',
  'community',
  'community/contributing',
  'community/changelog',
]
let files = [
  ...pages.flatMap(page => [
    `${page}.html`,
    `${page}.md`,
    page === 'index' ? 'open-graph.png' : `${page}/open-graph.png`,
  ]),
  '404.html',
  '404.md',
  '.nojekyll',
  'search-index.json',
  'llms.txt',
  'manifest.webmanifest',
  'sitemap-index.xml',
]

checkFiles()
let ids = new Map(
  listFiles(/\.html$/u).map(file => [file, getIds(readSite(file))]),
)
for (let file of listFiles(/\.(?:html|md|txt)$/u)) {
  checkLinks(file)
}
for (let file of ids.keys()) {
  checkPage(file)
}
checkHome()
checkSearch()
checkSitemap()
checkEditLinks()
await checkServers()

if (problems.size > 0) {
  console.error([...problems].join('\n'))
  process.exitCode = 1
} else {
  console.info('The site has every file and link it should.')
}

/**
 * Checks that the site has its files, none of them empty but the ones for hosts
 * that start with a dot, and none with a path of this computer. The build has
 * to leave nothing else behind.
 */
function checkFiles() {
  let missing = files.filter(file => !existsSync(path.join(site, file)))
  if (missing.length > 0) {
    problems.add(`The site has no ${missing.join(', ')}.`)
  }
  let root = process.cwd()
  /* On Windows, a script has the path with `/` or with escaped backslashes. */
  let paths = [
    'file://',
    root,
    root.replaceAll('\\', '/'),
    root.replaceAll('\\', String.raw`\\`),
  ]
  for (let file of listFiles(/^[^.]/u)) {
    if (statSync(path.join(site, file)).size === 0) {
      problems.add(`${file} is empty.`)
    }
    let text = readSite(file)
    if (paths.some(part => text.includes(part))) {
      problems.add(`${file} has a path of this computer.`)
    }
  }
  /* Crawlers read robots.txt only at the root of a host, and the site is served
     under a path, so it has none. */
  if (existsSync(path.join(site, 'robots.txt'))) {
    problems.add(`The site under ${address.pathname} has robots.txt.`)
  }
  let leftovers = [
    '.astro',
    path.join('.moopress', 'dist', '.prerender'),
    path.join(site, '.prerender'),
  ].filter(directory => existsSync(directory))
  if (leftovers.length > 0) {
    problems.add(`The build left ${[...new Set(leftovers)].join(', ')}.`)
  }
}

/**
 * Checks the links of a page or of a text for agents to the site itself: each
 * leads to a file of the site, and its hash to an element of the page.
 *
 * @param {string} file - Path of the file in the site.
 */
function checkLinks(file) {
  let text = readSite(file)
  let page = new URL(
    file === 'index.html' ? '' : file.replace(/\.html$/u, ''),
    address,
  )
  let links =
    file.endsWith('.html') ?
      [
        ...text.matchAll(/\s(?:href|src)="(?<link>[^"]*)"/gu),
        ...text.matchAll(/\scontent="(?<link>https?:[^"]*)"/gu),
      ].map(match => decodeHtml(match.groups.link))
    : [...text.matchAll(/\]\((?<link>[^\s)]+)\)/gu)].map(
        match => match.groups.link,
      )
  for (let link of links) {
    checkLink(new URL(link, page), `${file} links to ${link}`)
  }
}

/**
 * Checks that an address of the site leads to a file and, with a hash, to an
 * element of the page.
 *
 * @param {URL} target - Address to check; another host is left alone.
 * @param {string} subject - What leads to the address, for the error.
 */
function checkLink(target, subject) {
  if (target.origin !== address.origin) {
    return
  }
  let local = toFile(target)
  if (local === null || !existsSync(path.join(site, local))) {
    problems.add(`${subject}, which the site does not have.`)
    return
  }
  let id = decodeURIComponent(target.hash.slice(1))
  if (id !== '' && ids.has(local) && !ids.get(local).has(id)) {
    problems.add(`${subject}, but ${local} has no such id.`)
  }
}

/**
 * Checks what a browser needs in a page: one main heading, ids that do not
 * repeat, a link to the Markdown version and a Content Security Policy that
 * allows the scripts of the page.
 *
 * @param {string} file - Path of the page in the site.
 */
function checkPage(file) {
  let html = readSite(file)
  let headings = html.match(/<h1[\s>]/gu)?.length ?? 0
  if (headings !== 1) {
    problems.add(`${file} has ${headings} h1 elements instead of one.`)
  }
  let all = [...html.matchAll(/\sid="(?<id>[^"]*)"/gu)].map(
    match => match.groups.id,
  )
  if (all.length !== new Set(all).size || all.includes('')) {
    problems.add(`${file} has an empty or a repeated id.`)
  }
  if (!/<link[^>]+type="text\/markdown"/u.test(html)) {
    problems.add(`${file} has no link to its Markdown version.`)
  }
  let policy = /<meta[^>]+content-security-policy[^>]+>/iu.exec(html)?.[0] ?? ''
  let scripts = html.matchAll(
    /<script(?<attributes>[^>]*)>(?<code>[\s\S]*?)<\/script>/gu,
  )
  for (let { groups } of scripts) {
    let isInline = !/\ssrc=|\stype="(?!module)/u.test(groups.attributes)
    let hash = createHash('sha256').update(groups.code).digest('base64')
    if (isInline && !policy.includes(`'sha256-${hash}'`)) {
      problems.add(`The policy of ${file} blocks a script of the page.`)
    }
  }
}

/**
 * Checks that the home page leads to the other pages and has the Fathom script
 * of the configuration.
 */
function checkHome() {
  let home = readSite('index.html')
  let absent = [
    `href="${address.pathname}guide/getting-started"`,
    `href="${address.pathname}mutators/timer-delay"`,
    'data-site="SMOKE" src="https://cdn.usefathom.com/script.js"',
  ].filter(text => !home.includes(text))
  if (absent.length > 0) {
    problems.add(`The home page has no ${absent.join(', ')}.`)
  }
}

/**
 * Checks that the search knows the pages with text and leads to their headings.
 */
function checkSearch() {
  let sections = JSON.parse(readSite('search-index.json'))
  for (let page of [
    'guide/getting-started',
    'mutators/timer-delay',
    'community/contributing',
    'community/changelog',
  ]) {
    let url = `${address.pathname}${page}`
    if (!sections.some(section => section.url.split('#')[0] === url)) {
      problems.add(`The search does not know ${url}.`)
    }
  }
  for (let { url } of sections) {
    checkLink(new URL(url, address), `search-index.json leads to ${url}`)
  }
}

/**
 * Checks that the sitemap index leads to a sitemap with every page.
 */
function checkSitemap() {
  let addresses = readAddresses('sitemap-index.xml').flatMap(map => {
    checkLink(new URL(map), `sitemap-index.xml leads to ${map}`)
    let file = toFile(new URL(map))
    return file !== null && existsSync(path.join(site, file)) ?
        readAddresses(file)
      : []
  })
  for (let page of addresses) {
    checkLink(new URL(page), `The sitemap leads to ${page}`)
  }
  let listed = new Set(addresses.map(page => toFile(new URL(page))))
  let absent = pages.filter(page => !listed.has(`${page}.html`))
  if (absent.length > 0) {
    problems.add(`The sitemap has no ${absent.join(', ')}.`)
  }
}

/**
 * Checks that the pages with a file of the plugin link to the file on GitHub.
 */
function checkEditLinks() {
  for (let [page, file] of [
    ['mutators/timer-delay.html', 'docs/timer-delay.md'],
    ['community/contributing.html', 'contributing.md'],
    ['community/changelog.html', 'changelog.md'],
  ]) {
    let link = `https://github.com/${repository}/edit/main/${file}`
    if (!readSite(page).includes(`href="${link}"`)) {
      problems.add(`${page} has no link to ${link}.`)
    }
  }
}

/**
 * Opens the pages on the servers of `moopress preview` and `moopress dev`,
 * which the package starts through its JavaScript API: the home page and a
 * mutator page with its picture.
 */
async function checkServers() {
  let entry = createRequire(path.resolve('package.json')).resolve('moopress')
  let { develop, preview } = await import(pathToFileURL(entry).href)
  for (let [name, start] of [
    ['preview', () => preview({ outDir: outDirectory, port: 0 })],
    ['dev', () => develop({ port: 0 })],
  ]) {
    let server = await start()
    try {
      await open(name, server.url)
      let page = await open(name, `${server.url}mutators/timer-delay`)
      let picture = /<article[\s\S]*?<img[^>]+src="(?<source>[^"]+)"/u.exec(
        page,
      )?.groups.source
      if (picture === undefined) {
        problems.add(`${name} shows the mutator page without its picture.`)
      } else {
        await open(name, new URL(decodeHtml(picture), server.url).href)
      }
    } finally {
      await server.stop()
    }
  }
}

/**
 * Requests an address of a server.
 *
 * @param {string} name - Name of the command that started the server.
 * @param {string} url - Address to request.
 * @returns {Promise<string>} Body of the answer.
 */
async function open(name, url) {
  let response = await fetch(url)
  let body = await response.text()
  if (!response.ok || body === '') {
    problems.add(`${name} answers ${url} with ${response.status}.`)
  }
  return body
}

/**
 * Lists the files of the site.
 *
 * @param {RegExp} pattern - Pattern of the paths to list.
 * @returns {string[]} Paths in the site, with `/` between segments.
 */
function listFiles(pattern) {
  return readdirSync(site, { withFileTypes: true, recursive: true })
    .filter(entry => entry.isFile())
    .map(entry =>
      path
        .relative(site, path.join(entry.parentPath, entry.name))
        .split(path.sep)
        .join('/'),
    )
    .filter(file => pattern.test(file))
}

/**
 * Reads a text file of the site.
 *
 * @param {string} file - Path of the file in the site.
 * @returns {string} Its text, or an empty string for a missing file, which is a
 *   problem of its own.
 */
function readSite(file) {
  let source = path.join(site, file)
  return existsSync(source) ? readFileSync(source, 'utf8') : ''
}

/**
 * Reads the addresses that a sitemap lists.
 *
 * @param {string} file - Path of the sitemap in the site.
 * @returns {string[]} Addresses of pages or of other sitemaps.
 */
function readAddresses(file) {
  return [...readSite(file).matchAll(/<loc>(?<url>[^<]+)<\/loc>/gu)].map(
    match => decodeHtml(match.groups.url),
  )
}

/**
 * Collects the ids of a page.
 *
 * @param {string} html - Text of the page.
 * @returns {Set<string>} Ids of its elements.
 */
function getIds(html) {
  return new Set(
    [...html.matchAll(/\sid="(?<id>[^"]*)"/gu)].map(match =>
      decodeHtml(match.groups.id),
    ),
  )
}

/**
 * Turns the character references of an attribute value into characters.
 *
 * @param {string} value - Value as the HTML has it, such as `a&amp;b`.
 * @returns {string} The value as a browser reads it.
 */
function decodeHtml(value) {
  return value.replaceAll(
    /&(?:#(?<code>\d+)|#x(?<hex>[\da-f]+)|(?<name>amp|gt|lt|quot));/giu,
    (...match) => {
      let { code, name, hex } = match.at(-1)
      if (code !== undefined) {
        return String.fromCodePoint(Number(code))
      }
      if (hex !== undefined) {
        return String.fromCodePoint(Number.parseInt(hex, 16))
      }
      return { quot: '"', amp: '&', lt: '<', gt: '>' }[name.toLowerCase()]
    },
  )
}

/**
 * Finds the file of the site that a static host serves for an address:
 * `page.html` for `/page` and `index.html` for a directory.
 *
 * @param {URL} url - Address on the host of the site.
 * @returns {string | null} Path of the file in the site, or null for an address
 *   outside the path the site is served under.
 */
function toFile(url) {
  if (!url.pathname.startsWith(address.pathname)) {
    return null
  }
  let file = decodeURIComponent(url.pathname.slice(address.pathname.length))
  if (file === '' || file.endsWith('/')) {
    return `${file}index.html`
  }
  return path.extname(file) === '' ? `${file}.html` : file
}
