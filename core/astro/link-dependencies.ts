import { readlink, symlink, mkdir, rm } from 'node:fs/promises'
import { lstatSync } from 'node:fs'
import path from 'node:path'

import { resolveDependency } from './resolve-dependency'
import { readOwnPackage } from './read-own-package'

/**
 * How often to try a link before the error of the file system goes on. Another
 * command of Moopress may work on the same links at the same time.
 */
const ATTEMPTS = 5

/**
 * Links the dependencies of Moopress into `.moopress/node_modules`, so Node.js
 * finds the same copies Moopress uses. Code that Astro builds imports them by
 * name and runs from `.moopress`, where a package manager such as pnpm does not
 * place the dependencies of Moopress.
 *
 * @param cacheDirectory - Absolute path of `.moopress`.
 * @throws {Error} When `.moopress/node_modules` or the directory of a scope in
 *   it is a link.
 */
export async function linkDependencies(cacheDirectory: string): Promise<void> {
  let modules = path.join(cacheDirectory, 'node_modules')
  let names = Object.keys(readOwnPackage().dependencies)
  checkDirectories([
    modules,
    ...names.map(name => path.dirname(path.join(modules, name))),
  ])
  await Promise.all(
    names.map(name =>
      linkDependency(resolveDependency(name), path.join(modules, name)),
    ),
  )
}

/**
 * Points a link at a package, replacing whatever is at the place of the link
 * unless it already points there. Two commands that start at once in a new
 * plugin create the same links, so the first attempt removes nothing: the link
 * in its way may be the right one from the other command.
 *
 * @param target - Absolute path of the package.
 * @param link - Absolute path of the link.
 * @param attempt - Number of the attempt, from 1.
 */
async function linkDependency(
  target: string,
  link: string,
  attempt = 1,
): Promise<void> {
  try {
    if (attempt > 1) {
      await rm(link, { recursive: true, force: true })
    }
    await mkdir(path.dirname(link), { recursive: true })
    await symlink(target, link, 'junction')
  } catch (error) {
    if (await isLinkTo(link, target)) {
      return
    }
    if (attempt === ATTEMPTS) {
      throw error
    }
    await linkDependency(target, link, attempt + 1)
  }
}

/**
 * Makes sure the directories for the links are not links themselves. A new link
 * takes the place of whatever is there, so it would replace the packages of
 * another project.
 *
 * @param directories - Absolute paths of the directories, which may not exist
 *   yet.
 * @throws {Error} When one of them is a link.
 */
function checkDirectories(directories: string[]): void {
  let link = directories.find(
    directory =>
      lstatSync(directory, { throwIfNoEntry: false })?.isSymbolicLink() ===
      true,
  )
  if (link !== undefined) {
    throw new Error(
      `${link} is a link, and Moopress would replace packages in the directory it leads to. Remove the link, and Moopress creates a directory there.`,
    )
  }
}

/**
 * Checks where a link points.
 *
 * @param link - Absolute path of the link.
 * @param target - Absolute path of the package.
 * @returns Whether the path is a link to the package.
 */
async function isLinkTo(link: string, target: string): Promise<boolean> {
  try {
    return path.resolve(path.dirname(link), await readlink(link)) === target
  } catch {
    /* A file or a directory, or nothing any more. */
    return false
  }
}
