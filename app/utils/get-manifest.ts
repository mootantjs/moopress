/**
 * Facts of the site that its manifest names.
 */
interface ManifestInput {
  /**
   * What the site is about: the text of the home page.
   */
  description: string

  /**
   * Full name of the site, such as `Mootant React Plugin`.
   */
  siteName: string

  /**
   * Name of the plugin, such as `React Plugin`, where space is short.
   */
  title: string

  /**
   * Path the site is served under.
   */
  base: string
}

/**
 * Background of the dark theme of `@mootant/design`, as in the manifest of
 * mootant.org.
 */
const DARK_BACKGROUND = '#16171b'

/**
 * Writes the web app manifest of the site like the one of mootant.org: the
 * names and the description of the site, the dark theme colors and the icons of
 * Mootant, with addresses under the base.
 *
 * @param input - Names, description and base of the site.
 * @returns JSON of the manifest with a final line break.
 */
export function getManifest(input: ManifestInput): string {
  /* eslint-disable camelcase -- the manifest names its fields in snake case */
  let manifest = {
    icons: [192, 512].map(size => ({
      src: `${input.base}icon-${size}.png`,
      sizes: `${size}x${size}`,
      purpose: 'any maskable',
      type: 'image/png',
    })),
    background_color: DARK_BACKGROUND,
    description: input.description,
    theme_color: DARK_BACKGROUND,
    short_name: input.title,
    start_url: input.base,
    display: 'standalone',
    name: input.siteName,
  }
  /* eslint-enable camelcase */
  return `${JSON.stringify(manifest, null, 2)}\n`
}
