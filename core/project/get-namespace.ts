import { isName } from '../../app/utils/is-name'

/**
 * Package names that carry the namespace: `@mootant/plugin-react`,
 * `mootant-plugin-react` and `@scope/mootant-plugin-react`.
 */
const PACKAGE_PATTERN =
  /^(?:@mootant\/plugin-|(?:@[^/]+\/)?mootant-plugin-)(?<namespace>.+)$/u

/**
 * Takes the namespace of a plugin from its package name.
 *
 * @param packageName - Name of the plugin package.
 * @returns The namespace, such as `react` for `@mootant/plugin-react`, or null
 *   when the name does not follow the convention.
 */
export function getNamespace(packageName: string): string | null {
  let namespace = PACKAGE_PATTERN.exec(packageName)?.groups?.['namespace']
  return namespace !== undefined && isName(namespace) ? namespace : null
}
