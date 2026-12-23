import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'

/**
 * Describes a file by its content and its path, as the records of the output
 * directories keep it. The next build then tells a file of Moopress from
 * another file with the same name.
 *
 * @param directory - Absolute path of the directory with the file.
 * @param file - Path of the file relative to the directory, with `/` between
 *   the parts.
 * @returns SHA-256 hash of the content, two spaces and the path, as `sha256sum`
 *   prints them. The path is in NFC, since some disks give a name back in
 *   another form than it was written in.
 */
export async function hashFile(
  directory: string,
  file: string,
): Promise<string> {
  let content = await readFile(path.join(directory, file))
  let hash = createHash('sha256').update(content).digest('hex')
  return `${hash}  ${file.normalize('NFC')}`
}
