/**
 * Configuration of the site, the default export of `moopress.config.ts`. Every
 * field is optional: Moopress reads the rest from `package.json`.
 */
export interface Config {
  /**
   * Plugin module and the way users register it.
   */
  plugin?: {
    /**
     * Name of the mutator that the site shows as an example on the home page
     * and in Getting started, such as `effect-dependencies`. The preset of
     * Getting started must turn it on. Default: the one with the shortest
     * example.
     */
    featuredMutator?: string

    /**
     * Namespace in examples, as `react` in `plugins: { react }`. Default: taken
     * from the package name, such as `react` for `@mootant/plugin-react`, or
     * the name of the export.
     */
    namespace?: string

    /**
     * Name of the export that holds the plugin. Default: the only export that
     * looks like a plugin.
     */
    export?: string

    /**
     * Module that exports the plugin, relative to the project root, such as
     * `./index.ts` to read the source without a build. The examples show how to
     * import this module, so a package that is published as CommonJS keeps the
     * built one here. Default: the entry of the package from `exports`, `main`
     * or `module` of `package.json`.
     */
    entry?: string
  }

  /**
   * Analytics services the site reports to.
   */
  analytics?: {
    /**
     * Fathom Analytics.
     */
    fathom?: FathomOptions
  }

  /**
   * Social links of the footer, by network, or `false` for none. Replaces the
   * default list. Default: the X, Bluesky and Mastodon accounts of Mootant.
   */
  socialLinks?: SocialLinksOptions | false

  /**
   * Author for the copyright line of the footer, or `false` for no copyright
   * line. A string takes the npm form `Name <email> (url)`; the email is never
   * shown. Default: `author` of `package.json`; without one, the footer has no
   * copyright line.
   */
  author?: AuthorOptions | string | false

  /**
   * GitHub repository for all links to it: in the header, on the home page and
   * in the footer, the edit links, and the links of pages to files of the
   * plugin that the site does not have. With `false`, the site has no such
   * links. A plugin in a subdirectory of its repository uses the address of
   * that directory, such as
   * `https://github.com/mootantjs/mootant/tree/main/packages/plugin-react`.
   * Default: `repository` of `package.json`, with its `directory`, when it is
   * on GitHub.
   */
  repository?: string | false

  /**
   * Short description for the home page and search engines. Default:
   * `description` of `package.json`.
   */
  description?: string

  /**
   * Host of the site. With `netlify`, the build adds the files that Netlify
   * reads: headers and redirects in `_headers` and `_redirects`, and an edge
   * function in `.netlify/v1/edge-functions` of the project that answers a
   * request for Markdown with the Markdown version of the page, as mootant.org
   * does. Default: `netlify` for a build on Netlify, else none.
   */
  hosting?: 'netlify'

  /**
   * Phrase after the name of the site in the title of the home page and its
   * link previews, such as `Mutation testing for React`. Default: none, the
   * title is the name alone.
   */
  slogan?: string

  /**
   * Directory the build writes the site to, relative to the project root.
   * Default: `.moopress/dist`.
   */
  outDir?: string

  /**
   * Notice shown above the header of every page, such as `This plugin is in
   * early development.`.
   */
  banner?: string

  /**
   * Branch the links to the files of the plugin point to, such as the edit
   * links. Default: the branch in the address of the repository, as in
   * `/tree/next` or `#next`, else `main`.
   */
  branch?: string

  /**
   * Name of the plugin on the home page and social images, such as `React
   * Plugin`. Page titles and link previews add `Mootant` before it unless it
   * already has that word. Default: `<Namespace> Plugin` for a namespace from
   * `plugin.namespace` or the package name, else the package name.
   */
  title?: string

  /**
   * Directory with the mutator pages, one `<mutator>.md` per mutator, relative
   * to the project root. Default: `docs`.
   */
  docs?: string

  /**
   * Path the site is served under, such as `/react/`. Default: the path of
   * `site`, or `/`.
   */
  base?: string

  /**
   * Address of the deployed site, such as `https://react.mootant.org`, for
   * canonical links, the sitemap and social images. Default: `homepage` of
   * `package.json` when it is an HTTP(S) address without credentials, a query
   * or a fragment, and not a page of npm or of a code host such as GitHub.
   */
  site?: string
}

/**
 * Settings of Fathom Analytics. With them, production builds load the Fathom
 * script on every page.
 */
export interface FathomOptions {
  /**
   * Whether Fathom counts pageviews under the canonical URL of a page instead
   * of the URL in the address bar. Default: `true`.
   */
  canonical?: boolean

  /**
   * Whether visitors with Do Not Track turned on are left out. Default:
   * `false`.
   */
  honorDnt?: boolean

  /**
   * Whether the actions that the components report, such as opening search or
   * copying a command, are sent to Fathom as events. Default: `true`.
   */
  events?: boolean

  /**
   * URL of the Fathom script. Default: `https://cdn.usefathom.com/script.js`.
   * Use `https://cdn-eu.usefathom.com/script.js` for Extreme EU Isolation.
   */
  script?: string

  /**
   * Whether Fathom counts a pageview on every page load. Turn it off to send
   * pageviews yourself. Default: `true`.
   */
  auto?: boolean

  /**
   * Site ID from the Fathom dashboard, such as `ABCDEFG`.
   */
  site: string
}

/**
 * Social links of the footer. Each is an `https:` address of the account.
 */
export interface SocialLinksOptions {
  /**
   * Mastodon account, such as `https://mastodon.social/@mootantjs`.
   */
  mastodon?: string

  /**
   * Bluesky account, such as `https://bsky.app/profile/mootant.org`.
   */
  bluesky?: string

  /**
   * GitHub account or repository.
   */
  github?: string

  /**
   * X account, such as `https://x.com/mootantjs`.
   */
  x?: string
}

/**
 * Author for the copyright line of the footer.
 */
export interface AuthorOptions {
  /**
   * Address the name links to.
   */
  url?: string

  /**
   * Name of the author, such as `Azat S.`.
   */
  name: string
}
