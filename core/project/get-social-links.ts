import type { SocialLinksOptions } from '../config/types'
import type { SocialLink } from './types'

/**
 * Networks of the social links in the order the footer shows them.
 */
const NETWORKS = [
  { network: 'x', title: 'X' },
  { network: 'bluesky', title: 'Bluesky' },
  { network: 'mastodon', title: 'Mastodon' },
  { network: 'github', title: 'GitHub' },
] as const

/**
 * Social links of mootant.org, which every plugin site shows by default.
 */
const MOOTANT_LINKS: SocialLinksOptions = {
  bluesky: 'https://bsky.app/profile/mootant.org',
  mastodon: 'https://mastodon.social/@mootantjs',
  x: 'https://x.com/mootantjs',
}

/**
 * Lists the social links of the footer.
 *
 * @param configured - `socialLinks` of the configuration.
 * @returns The configured links, or the links of mootant.org by default, in the
 *   order X, Bluesky, Mastodon, GitHub; none for `false`.
 */
export function getSocialLinks(
  configured: SocialLinksOptions | undefined | false,
): SocialLink[] {
  if (configured === false) {
    return []
  }
  let links = configured ?? MOOTANT_LINKS
  return NETWORKS.flatMap(({ network, title }) => {
    let url = links[network]
    return url === undefined ? [] : [{ network, title, url }]
  })
}

/**
 * Lists the accounts that the head of the pages names as the accounts of the
 * site. The default links lead to Mootant, so only the site of a plugin of
 * Mootant itself calls them its own.
 *
 * @param configured - `socialLinks` of the configuration.
 * @param packageName - Name of the plugin package.
 * @returns The configured links, the links of mootant.org by default for a
 *   package of the `@mootant` scope, or none.
 */
export function getAccounts(
  configured: SocialLinksOptions | undefined | false,
  packageName: string,
): SocialLink[] {
  return configured === undefined && !packageName.startsWith('@mootant/') ?
      []
    : getSocialLinks(configured)
}
