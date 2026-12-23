/**
 * Encodes a path for an address, segment by segment, so a space, `#`, `?` or
 * `%` in a name stays a part of the path.
 *
 * @param path - Path with `/` between segments, such as `docs/my file.md`.
 * @returns The path for an address, such as `docs/my%20file.md`.
 */
export function encodePath(path: string): string {
  return path
    .split('/')
    .map(segment => encodeURIComponent(segment))
    .join('/')
}
