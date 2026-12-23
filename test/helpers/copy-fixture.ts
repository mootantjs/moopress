import { mkdtemp, mkdir, cp } from 'node:fs/promises'
import path from 'node:path'

/**
 * Directory of the repository.
 */
let root = path.resolve(import.meta.dirname, '../..')

/**
 * Copies a fixture project to a new directory, so that tests that build it do
 * not share its caches. The copy stays inside the repository: Astro compiles
 * the components of Moopress only for a project that shares a parent directory
 * with them, and the directory is ignored by Git.
 *
 * @param name - Name of the fixture in `test/fixtures`.
 * @returns Absolute path of the copy.
 */
export async function copyFixture(name: string): Promise<string> {
  let parent = path.join(root, '.moopress', 'test')
  await mkdir(parent, { recursive: true })
  let directory = await mkdtemp(path.join(parent, `${name}-`))
  await cp(path.join(root, 'test', 'fixtures', name), directory, {
    filter: source => path.basename(source) !== '.moopress',
    recursive: true,
  })
  return directory
}
