import { build as buildAstro } from 'astro'
import { rm } from 'node:fs/promises'
import { lstatSync } from 'node:fs'
import path from 'node:path'

import type { LoadProjectOptions } from '../project/load-project-options'
import type { Project } from '../project/types'

import {
  findForeignDirectory,
  isInside,
} from '../project/check-output-directory'
import { readOutputRecord, recordOutput } from '../project/record-output'
import { checkOutputContents } from '../project/check-output-contents'
import { checkComponentPaths } from '../astro/check-component-paths'
import { createAstroConfig } from '../astro/create-astro-config'
import { toCanonicalPath } from '../project/to-canonical-path'
import { resolveOptions, runFrom } from './resolve-options'
import { replaceDirectory } from './replace-directory'
import { loadProject } from '../project/load-project'
import { prepareRoot } from '../astro/prepare-root'
import { setEnvironment } from './set-environment'
import { listFiles } from '../project/list-files'
import { hashFile } from '../project/hash-file'

/**
 * Outcome of a build.
 */
export interface BuildResult {
  /**
   * Absolute path of the directory with the site.
   */
  outDir: string
}

/**
 * Settings of a build.
 */
export type BuildOptions = LoadProjectOptions

/**
 * End of the last build that started. Builds in one process run one after
 * another: a build may run from the project root, and Astro reads the current
 * directory of the process.
 */
let lastBuild = Promise.resolve()

/**
 * Builds the site of a plugin. Astro builds it in `.moopress/dist`; for another
 * output directory, the build then replaces the files that Moopress wrote there
 * with the site and records the new ones. A build that starts while another one
 * runs in the same process waits for it, with paths relative to the current
 * directory when it was called.
 *
 * @param options - Where the project is and what to override.
 * @returns Where the site was written.
 */
export async function build(options: BuildOptions = {}): Promise<BuildResult> {
  let resolved = resolveOptions(options)
  let previous = lastBuild
  let { promise, resolve } = Promise.withResolvers<undefined>()
  lastBuild = promise
  try {
    await previous
    return await buildProject(resolved)
  } finally {
    resolve(undefined)
  }
}

/**
 * Replaces the site in the output directory with the built one and records its
 * files. The directory is checked again, since someone may have put files there
 * while Astro ran. Until the copy ends, the record also keeps the files of the
 * build before, so a copy that fails midway leaves no unknown files.
 *
 * @param project - Resolved project.
 * @param buildDirectory - Directory with the built site.
 * @throws {Error} When the directory holds files that Moopress did not write,
 *   or the copy fails.
 */
async function copySite(
  project: Project,
  buildDirectory: string,
): Promise<void> {
  /* One file at a time: a large site has more files than a process may open. */
  let files = await Array.fromAsync(await listFiles(buildDirectory), file =>
    hashFile(buildDirectory, file),
  )
  /* The real path, so the copy goes to the directory that was checked, even if
     a link on the way changes. */
  let directory = toCanonicalPath(project.outputDirectory)
  let replaced = await checkOutputContents(directory, project)
  let previous = (await readOutputRecord(project, directory)) ?? []
  await recordOutput(project, directory, [...new Set([...previous, ...files])])
  try {
    await replaceDirectory(buildDirectory, directory, replaced)
  } catch (error) {
    throw new Error(
      `Cannot copy the site to ${project.outputDirectory}, so the site there may be incomplete. The whole site is in ${path.relative(project.root, buildDirectory)}.`,
      { cause: error },
    )
  }
  await recordOutput(project, directory, files)
}

/**
 * Builds the site of a plugin once no other build of this process runs. One
 * build of a plugin should run at a time: builds in two processes would empty
 * and fill the same `.moopress/dist`.
 *
 * @param options - Where the project is and what to override, with absolute
 *   paths.
 * @returns Where the site was written.
 */
async function buildProject(options: BuildOptions): Promise<BuildResult> {
  setEnvironment('production')
  let project = await loadProject(options)
  checkComponentPaths(project.cacheDirectory)
  await checkOutputContents(project.outputDirectory, project)
  await prepareRoot(project.cacheDirectory)
  let buildDirectory = await prepareBuildDirectory(project.cacheDirectory)
  await buildInProject(project, buildDirectory)
  if (
    toCanonicalPath(project.outputDirectory) !== toCanonicalPath(buildDirectory)
  ) {
    await copySite(project, buildDirectory)
  }
  return { outDir: project.outputDirectory }
}

/**
 * Finds the directory that Astro builds the site in. Astro first removes
 * everything from it, also behind a link and with a repository in it. So
 * `.moopress/dist` serves only when it is a plain directory. Else the site goes
 * to a directory next to it, and where the link leads is an output directory
 * like any other.
 *
 * @param cacheDirectory - Absolute path of `.moopress`.
 * @returns Absolute path of the directory.
 */
async function prepareBuildDirectory(cacheDirectory: string): Promise<string> {
  let directory = path.join(cacheDirectory, 'dist')
  let isLink = lstatSync(directory, { throwIfNoEntry: false })?.isSymbolicLink()
  if (isLink !== true && findForeignDirectory(directory) === undefined) {
    return directory
  }
  let other = path.join(cacheDirectory, '.dist')
  await rm(other, { recursive: true, force: true })
  return other
}

/**
 * Runs the Astro build. Astro writes the code that renders the pages next to
 * its output only when the current directory holds that output, and else into
 * `.astro` in the current directory, where the dependencies of Moopress are not
 * found. So the build runs from the project root then, and the current
 * directory comes back after it, also when the build fails.
 *
 * @param project - Resolved project.
 * @param buildDirectory - Directory Astro writes the site to.
 */
async function buildInProject(
  project: Project,
  buildDirectory: string,
): Promise<void> {
  let config = createAstroConfig(project, { siteDirectory: buildDirectory })
  if (isInside(buildDirectory, process.cwd())) {
    await buildAstro(config)
    return
  }
  await runFrom(project.root, () => buildAstro(config))
}
