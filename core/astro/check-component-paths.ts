import { resolveDependency } from './resolve-dependency'
import { getAppDirectory } from './get-package-root'

/**
 * Checks that Astro can compile the components of Moopress for a project. Astro
 * reads a component path that shares only the root of the file system with the
 * project as a path inside the project, and the build fails. On Windows Astro
 * compares paths with different separators and never misreads them, so the
 * check, which splits paths on `/`, passes there.
 *
 * @param root - Root of Astro inside the project.
 * @throws {Error} When the components share no parent directory with the
 *   project but the root of the file system.
 */
export function checkComponentPaths(root: string): void {
  for (let directory of [
    getAppDirectory(),
    resolveDependency('@mootant/design'),
  ]) {
    if (directory.split('/', 2)[1] !== root.split('/', 2)[1]) {
      throw new Error(
        `Moopress from ${directory} cannot build a project in ${root}: they share no parent directory but the root of the file system. Install moopress in the project: npm install -D moopress.`,
      )
    }
  }
}
