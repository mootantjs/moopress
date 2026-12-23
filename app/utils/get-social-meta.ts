/**
 * Accounts of a site that link previews name.
 */
export interface SocialMeta {
  /**
   * Mastodon account for `fediverse:creator`, such as
   * `@mootantjs@mastodon.social`, or null.
   */
  fediverse: string | null

  /**
   * X account for `twitter:site`, such as `@mootantjs`, or null.
   */
  twitter: string | null
}

/**
 * Finds the accounts of the site for the meta tags of link previews, as
 * mootant.org names its own: the X account in `twitter:site` and the Mastodon
 * account in `fediverse:creator`.
 *
 * @param accounts - Accounts that belong to the site.
 * @returns The names of the accounts, null for a network without one or with an
 *   address that names none.
 */
export function getSocialMeta(
  accounts: readonly { network: string; url: string }[],
): SocialMeta {
  let mastodon = accounts.find(account => account.network === 'mastodon')
  let x = accounts.find(account => account.network === 'x')
  return {
    fediverse: mastodon ? getMastodonAccount(mastodon.url) : null,
    twitter: x ? getXAccount(x.url) : null,
  }
}

/**
 * Reads the account from the address of a profile on Mastodon, such as
 * `https://mastodon.social/@mootantjs`.
 *
 * @param address - Address of the profile.
 * @returns Account with its server, such as `@mootantjs@mastodon.social`, or
 *   null when the address names no account.
 */
function getMastodonAccount(address: string): string | null {
  let url = new URL(address)
  let name = getFirstSegment(url)
  if (!name?.startsWith('@') || name.length === 1) {
    return null
  }
  /* A profile of another server already names its server, as in
     `https://mastodon.social/@mootantjs@example.org`. */
  return name.includes('@', 1) ? name : `${name}@${url.hostname}`
}

/**
 * Reads the account from the address of a profile on X, such as
 * `https://x.com/mootantjs`.
 *
 * @param address - Address of the profile.
 * @returns Account, such as `@mootantjs`, or null when the address names none.
 */
function getXAccount(address: string): string | null {
  let name = getFirstSegment(new URL(address))?.replace(/^@/u, '')
  return name ? `@${name}` : null
}

/**
 * Finds the first segment of the path of an address.
 *
 * @param url - The address.
 * @returns The segment, or null for an empty path.
 */
function getFirstSegment(url: URL): string | null {
  return url.pathname.split('/').find(Boolean) ?? null
}
