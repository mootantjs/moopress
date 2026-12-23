import type { Repository } from './types'

/**
 * Forms of the address of a GitHub repository: `owner/repo`,
 * `github:owner/repo` and URLs over HTTPS, git or SSH, with an optional `.git`;
 * last, the address of a directory of a branch, such as
 * `https://github.com/mootantjs/mootant/tree/main/packages/plugin-react`.
 */
const GITHUB_PATTERNS = [
  /^(?:github:)?(?<owner>[\w\-.]+)\/(?<name>[\w\-.]+?)(?:\.git)?$/u,
  /^(?:git\+)?(?:git|https?|ssh):\/\/(?:[^/@]+@)?(?:w{3}\.)?github\.com[/:](?<owner>[\w\-.]+)\/(?<name>[\w\-.]+?)(?:\.git)?\/?$/iu,
  /^git@github\.com:(?<owner>[\w\-.]+)\/(?<name>[\w\-.]+?)(?:\.git)?$/iu,
  /^(?:git\+)?https?:\/\/(?:w{3}\.)?github\.com\/(?<owner>[\w\-.]+)\/(?<name>[\w\-.]+)\/tree\/+(?<path>[^/?][^?]*)/iu,
]

/**
 * End of an address with the branch, as npm writes it: `#next`. GitHub and npm
 * add `#readme` to the address of a repository for a part of its page, so that
 * is no branch.
 */
const FRAGMENT_PATTERN = /#(?:readme|(?<branch>.*))$/u

/**
 * Where the repository of the plugin is set.
 */
interface RepositorySources {
  /**
   * `repository` from the configuration, if it is set.
   */
  configured: undefined | string

  /**
   * `branch` from the configuration, if it is set.
   */
  branch: undefined | string

  /**
   * `repository` from `package.json`: a string or an object with `url` and
   * `directory`.
   */
  field: unknown

  /**
   * Name of the configuration file, for errors.
   */
  source: string
}

/**
 * Finds the GitHub repository of the plugin.
 *
 * @param sources - Where the repository is set.
 * @returns The repository, or null when it is unknown or not on GitHub.
 * @throws {Error} When the configured repository is not on GitHub.
 */
export function getRepository({
  configured,
  source,
  branch,
  field,
}: RepositorySources): Repository | null {
  if (configured !== undefined) {
    let repository = readAddress(configured, branch)
    if (repository === null) {
      throw new Error(
        `${source}: repository must be a GitHub repository, such as https://github.com/owner/name, or a directory in it, such as https://github.com/owner/name/tree/main/packages/plugin, not ${configured}.`,
      )
    }
    return repository
  }
  let address: unknown = field
  let directory = ''
  if (typeof field === 'object' && field !== null) {
    let fields = field as Record<string, unknown>
    address = fields['url']
    if (typeof fields['directory'] === 'string') {
      directory = toDirectory(fields['directory'].split(/[/\\]/u))
    }
  }
  let repository =
    typeof address === 'string' ? readAddress(address, branch) : null
  return (
    repository && {
      ...repository,
      directory: directory || repository.directory,
    }
  )
}

/**
 * Reads the address of a repository, or of a directory of a branch in it.
 *
 * @param value - Address in any form that `package.json` or GitHub gives it.
 * @param branch - `branch` from the configuration, which wins over the branch
 *   of the address.
 * @returns The repository, or null when the address is not on GitHub or has a
 *   broken escape, such as `%E0`.
 */
function readAddress(
  value: string,
  branch: undefined | string,
): Repository | null {
  let address = value.trim()
  let groups = matchAddress(address.replace(FRAGMENT_PATTERN, ''))
  if (groups === undefined) {
    return null
  }
  let url = `https://github.com/${groups['owner']}/${groups['name']}`
  try {
    if (groups['path'] !== undefined) {
      let segments = groups['path']
        .split('/')
        .map(segment => decodeURIComponent(segment))
      return { ...splitPath(segments, branch), url }
    }
    let fragment = FRAGMENT_PATTERN.exec(address)?.groups?.['branch'] ?? ''
    let named = decodeURIComponent(fragment)
    return { branch: branch ?? (named || 'main'), directory: '', url }
  } catch {
    /* `decodeURIComponent` refuses a broken escape. */
    return null
  }
}

/**
 * Splits the path after `/tree/` into the branch and the directory. The address
 * does not tell where the branch ends: it is the first segment, unless the
 * configured branch has a slash, such as `release/1.x`, and the path starts
 * with it.
 *
 * @param segments - Decoded segments of the path, at least one.
 * @param branch - `branch` from the configuration, if it is set.
 * @returns The branch and the directory.
 */
function splitPath(
  segments: string[],
  branch: undefined | string,
): Pick<Repository, 'directory' | 'branch'> {
  let first = segments[0]!
  let branchSegments = branch?.split('/') ?? [first]
  let isNamed = branchSegments.every(
    (segment, index) => segments[index] === segment,
  )
  return {
    directory: toDirectory(segments.slice(isNamed ? branchSegments.length : 1)),
    branch: branch ?? first,
  }
}

/**
 * Finds the parts of the address of a GitHub repository.
 *
 * @param address - Address without a fragment.
 * @returns The owner, the name and the path after `/tree/`, if the address has
 *   it; undefined for another host.
 */
function matchAddress(
  address: string,
): Partial<Record<string, string>> | undefined {
  for (let pattern of GITHUB_PATTERNS) {
    let groups = pattern.exec(address)?.groups
    if (groups) {
      return groups
    }
  }
  return undefined
}

/**
 * Joins the segments of a path inside the repository.
 *
 * @param segments - Segments of the path, which may be empty or `.`.
 * @returns The path with `/` between segments and no slashes at the ends.
 */
function toDirectory(segments: string[]): string {
  return segments.filter(segment => segment !== '' && segment !== '.').join('/')
}
