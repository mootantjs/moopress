/**
 * Facts about the site that its pages show. Pages import them from the
 * `virtual:moopress/data` module.
 */
export interface SiteData {
  /**
   * License for the footer, or null without one. `license` of `package.json`
   * gives the SPDX expression; `UNLICENSED` and a missing field give null.
   */
  license: {
    /**
     * SPDX expression, such as `MIT` or `(MIT OR Apache-2.0)`, or null for `SEE
     * LICENSE IN <file>`.
     */
    expression: string | null
    /**
     * Address of the license file on GitHub, or null without a repository or a
     * license file. The file comes from `SEE LICENSE IN <file>`, or else is
     * `license`, `license.md`, `license.txt`, `licence`, `licence.md` or
     * `licence.txt` in the project, in any letter case.
     */
    url: string | null
  } | null

  /**
   * Facts from `package.json`.
   */
  package: {
    peerDependencies: Record<string, string>
    optionalPeers: string[]
    /**
     * Version of the plugin, or null when `package.json` has none.
     */
    version: string | null
    /**
     * `private` of `package.json`: a private package is not on npm, so the site
     * has no npm link.
     */
    private: boolean
    name: string
  }

  /**
   * GitHub repository: its address and the prefixes of links to the files of
   * the plugin, ending with a slash; null without a repository. The prefixes
   * are encoded, so a path that follows them must be encoded too.
   */
  repository: {
    /**
     * Path of the plugin inside the repository, without slashes at the ends;
     * empty at the top.
     */
    directory: string
    editUrl: string
    blobUrl: string
    /**
     * Prefix of links to the raw files, such as images, through GitHub's `raw`
     * route.
     */
    rawUrl: string
    url: string
  } | null

  /**
   * Social links of the footer, in this order: X, Bluesky, Mastodon, GitHub.
   * Default: the social links of mootant.org (X, Bluesky, Mastodon).
   */
  socialLinks: {
    network: 'mastodon' | 'bluesky' | 'github' | 'x'
    /**
     * Name of the network for screen readers: X, Bluesky, Mastodon or GitHub.
     */
    title: string
    url: string
  }[]

  /**
   * Analytics with defaults applied.
   */
  analytics: {
    fathom: {
      canonical: boolean
      honorDnt: boolean
      events: boolean
      script: string
      auto: boolean
      site: string
    } | null
  }

  /**
   * Plugin settings from the configuration.
   */
  plugin: {
    featuredMutator: string | null
    namespace: string | null
    export: string | null
  }

  /**
   * Author for the copyright line of the footer: `author` of the configuration,
   * else of `package.json`; null without one or with `author: false`, and the
   * footer then has no copyright line. Never holds an email.
   */
  author: {
    url: string | null
    name: string
  } | null

  /**
   * Accounts that the head of the pages names as the accounts of the site, with
   * `rel="me"`, `twitter:site` and `fediverse:creator`: the configured social
   * links, or the accounts of Mootant for a package of the `@mootant` scope;
   * empty for the default links of another plugin, whose site is not theirs.
   */
  accounts: SiteData['socialLinks']

  /**
   * Path of the contributing guide (`contributing.md` in the project, in any
   * letter case) relative to the project, or null without one.
   */
  contributing: string | null

  /**
   * Path of the changelog relative to the project, with `/` between segments,
   * or null without one.
   */
  changelog: string | null

  /**
   * Notice above the header, or null.
   */
  banner: string | null

  /**
   * Phrase after the name of the site in the title of the home page and its
   * link previews: `slogan` of the configuration, or null for the name alone.
   */
  slogan: string | null

  /**
   * Address of the deployed site with a trailing slash, or null.
   */
  site: string | null

  /**
   * Text of the home page, for search engines and link previews: `description`
   * of the configuration, else of `package.json`.
   */
  description: string

  /**
   * Name of the configuration file for errors, `moopress.config.ts` when the
   * plugin has none.
   */
  configFile: string

  /**
   * Full name of the site for page titles, link previews, the manifest and the
   * Markdown versions: `Mootant React Plugin`. It is `Mootant ${title}`, or the
   * title itself when the title already has the word Mootant.
   */
  siteName: string

  /**
   * Name of the plugin for the home page and social images: `title` of the
   * configuration. Default: `React Plugin` for the `react` namespace, the
   * package name without a namespace.
   */
  title: string

  /**
   * Directory with mutator pages relative to the project, with `/` between
   * segments.
   */
  docs: string

  /**
   * Path the site is served under, starting and ending with a slash.
   */
  base: string
}

/**
 * Absolute local paths the server side of the pages needs. Pages import them
 * from `virtual:moopress/paths`, never from code that runs in the browser.
 */
export interface ServerPaths {
  /**
   * Font files of `@mootant/design` for social images.
   */
  fonts: {
    regular: string
    bold: string
    mono: string
  }

  /**
   * Contributing guide, or null without one.
   */
  contributing: string | null

  /**
   * Changelog, or null without one.
   */
  changelog: string | null

  /**
   * Directory with mutator pages.
   */
  docs: string

  /**
   * Project directory.
   */
  root: string
}
