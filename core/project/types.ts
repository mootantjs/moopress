/**
 * Everything Moopress knows about a project before Astro runs.
 */
export interface Project {
  /**
   * Plugin module settings from the configuration.
   */
  plugin: {
    /**
     * Name of the mutator of the examples from the configuration, or null for
     * the one with the shortest example.
     */
    featuredMutator: string | null

    /**
     * Namespace from the configuration or the package name, or null to take the
     * export name.
     */
    namespace: string | null

    /**
     * Name of the plugin export from the configuration, or null to find it.
     */
    export: string | null
  }

  /**
   * Analytics with defaults applied.
   */
  analytics: {
    fathom: ResolvedFathom | null
  }

  /**
   * Absolute path of the contributing guide, or null without one.
   */
  contributingFile: string | null

  /**
   * Absolute path of the directory with the mutator pages.
   */
  documentationDirectory: string

  /**
   * GitHub repository, or null without links to it.
   */
  repository: Repository | null

  /**
   * Absolute path of the changelog, or null without one.
   */
  changelogFile: string | null

  /**
   * Social links of the footer, in the order X, Bluesky, Mastodon, GitHub.
   */
  socialLinks: SocialLink[]

  /**
   * Absolute path of the configuration file, or null.
   */
  configFile: string | null

  /**
   * Host whose files the build adds, or null for none.
   */
  hosting: 'netlify' | null

  /**
   * License for the footer, or null when `package.json` names none.
   */
  license: License | null

  /**
   * Absolute path of the output directory: `.moopress/dist`, where Astro builds
   * the site, or a directory the build copies the site to.
   */
  outputDirectory: string

  /**
   * Accounts that the head of the pages names as the accounts of the site: the
   * configured social links, or the accounts of Mootant for a package of the
   * `@mootant` scope; empty for the default links of another plugin.
   */
  accounts: SocialLink[]

  /**
   * Absolute path of `.moopress`: the Astro root with its caches.
   */
  cacheDirectory: string

  /**
   * Notice above the header, or null.
   */
  banner: string | null

  /**
   * Phrase after the name of the site in the title of the home page, or null.
   */
  slogan: string | null

  /**
   * Author for the copyright line of the footer, or null for no such line.
   */
  author: Author | null

  /**
   * Facts from `package.json`.
   */
  package: PackageInfo

  /**
   * Absolute path of the module that exports the plugin.
   */
  pluginEntry: string

  /**
   * Description of the site: the text of the home page.
   */
  description: string

  /**
   * Address of the deployed site, or null when it is unknown.
   */
  site: null | URL

  /**
   * Full name of the site, such as `Mootant React Plugin`.
   */
  siteName: string

  /**
   * Name of the plugin, such as `React Plugin`.
   */
  title: string

  /**
   * Absolute path of the project directory.
   */
  root: string

  /**
   * Path the site is served under, starting and ending with a slash.
   */
  base: string
}

/**
 * Facts about the plugin from its `package.json`.
 */
export interface PackageInfo {
  /**
   * Peer dependencies and their version ranges.
   */
  peerDependencies: Record<string, string>

  /**
   * The full `package.json`, for the fields that are read later, such as
   * `exports`.
   */
  manifest: Record<string, unknown>

  /**
   * License from `license`, or null for `UNLICENSED` or without the field.
   */
  license: PackageLicense | null

  /**
   * Value of `description`, or null.
   */
  description: string | null

  /**
   * Peer dependencies marked optional in `peerDependenciesMeta`.
   */
  optionalPeers: string[]

  /**
   * Value of `homepage`, or null.
   */
  homepage: string | null

  /**
   * Version, or null when it is missing or stands in for the one that a release
   * tool sets.
   */
  version: string | null

  /**
   * Author from `author`, without the email, or null.
   */
  author: Author | null

  /**
   * Value of `repository`: a string, an object with `url` and `directory`, or
   * null.
   */
  repository: unknown

  /**
   * Whether the package is private, so it is not on npm.
   */
  private: boolean

  /**
   * Name of the package on npm, such as `@mootant/plugin-react`.
   */
  name: string
}

/**
 * GitHub repository of the plugin.
 */
export interface Repository {
  /**
   * Path of the plugin inside the repository, without slashes at the ends;
   * empty at the top.
   */
  directory: string

  /**
   * Branch for links to files.
   */
  branch: string

  /**
   * Address of the repository, such as
   * `https://github.com/mootantjs/plugin-react`.
   */
  url: string
}

/**
 * License of a package as `license` of `package.json` names it.
 */
export interface PackageLicense {
  /**
   * SPDX expression, such as `MIT`, or null for `SEE LICENSE IN <file>`.
   */
  expression: string | null

  /**
   * Path of the file from `SEE LICENSE IN <file>`, relative to the project, or
   * null for an SPDX expression.
   */
  file: string | null
}

/**
 * Account of the plugin or its authors on a social network.
 */
export interface SocialLink {
  /**
   * Network of the account, which picks the icon.
   */
  network: 'mastodon' | 'bluesky' | 'github' | 'x'

  /**
   * Name of the network for screen readers, such as `Bluesky`.
   */
  title: string

  /**
   * Address of the account.
   */
  url: string
}

/**
 * License of a project with the file that holds its text.
 */
export interface License {
  /**
   * SPDX expression, such as `MIT`, or null for `SEE LICENSE IN <file>`.
   */
  expression: string | null

  /**
   * Absolute path of the license file, or null without one.
   */
  file: string | null
}

/**
 * Author of a plugin: a name and the address it links to. The email of the
 * author is never kept.
 */
export interface Author {
  /**
   * Address of the author, or null.
   */
  url: string | null

  /**
   * Name of the author, such as `Example Author`.
   */
  name: string
}

/**
 * Settings of Fathom Analytics with the defaults applied.
 */
export interface ResolvedFathom {
  canonical: boolean
  honorDnt: boolean
  events: boolean
  script: string
  auto: boolean
  site: string
}
