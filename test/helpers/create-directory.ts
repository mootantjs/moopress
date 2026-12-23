import { realpath, mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'

/**
 * Creates an empty directory for the files of a test, outside the repository.
 *
 * @param name - Word in the name of the directory, such as `config`.
 * @returns Real absolute path of the directory, since the system may keep the
 *   temporary files behind a link, as macOS does.
 */
export async function createDirectory(name: string): Promise<string> {
  return realpath(await mkdtemp(path.join(tmpdir(), `moopress-${name}-`)))
}
