/**
 * The word Mootant on its own, in any letter case.
 */
const MOOTANT_WORD = /\bmootant\b/iu

/**
 * Builds the default name of a plugin.
 *
 * @param namespace - Namespace of the plugin, or null.
 * @param packageName - Name of the plugin package.
 * @returns `React Plugin` for `react`, `React Native Plugin` for
 *   `react-native`, the package name without a namespace.
 */
export function getTitle(
  namespace: string | null,
  packageName: string,
): string {
  if (namespace === null) {
    return packageName
  }
  let words = namespace
    .split('-')
    .map(word => `${word.charAt(0).toUpperCase()}${word.slice(1)}`)
  return `${words.join(' ')} Plugin`
}

/**
 * Builds the full name of a site from the name of its plugin, for page titles,
 * link previews and the files for agents.
 *
 * @param title - Name of the plugin, such as `React Plugin`.
 * @returns `Mootant React Plugin`, or the title itself when it already has the
 *   word Mootant.
 */
export function getSiteName(title: string): string {
  return MOOTANT_WORD.test(title) ? title : `Mootant ${title}`
}
