import { writeFile, mkdir } from 'node:fs/promises'
import path from 'node:path'

/**
 * Writes the files of a test project, creating the directories they need.
 *
 * @param directory - Directory of the project.
 * @param files - Contents of the files by path in the project. Objects are
 *   written as JSON.
 */
export async function writeFiles(
  directory: string,
  files: Record<string, Record<string, unknown> | string>,
): Promise<void> {
  await Promise.all(
    Object.entries(files).map(async ([name, content]) => {
      let file = path.join(directory, name)
      await mkdir(path.dirname(file), { recursive: true })
      await writeFile(
        file,
        typeof content === 'string' ? content : JSON.stringify(content),
      )
    }),
  )
}
