import { writeFile, readFile, rename, mkdir } from 'node:fs/promises'
import path from 'node:path'

import { toComparablePath } from './to-canonical-path'

/**
 * File in `.moopress` that lists the output directories the builds wrote, with
 * the files of each.
 */
const RECORDS_FILE = 'outputs.json'

/**
 * Record of an output directory that a build wrote.
 */
interface OutputRecord {
  /**
   * Path of the directory relative to the project, such as `site` or `../site`.
   */
  directory: string

  /**
   * Files the build wrote, as `hashFile` describes them: the hash of the
   * content and the path relative to the directory.
   */
  files: string[]
}

/**
 * Directories of a project that the records of the output directories need.
 */
interface RecordsProject {
  /**
   * Directory with the caches, `.moopress`.
   */
  cacheDirectory: string

  /**
   * Directory with `package.json` of the plugin.
   */
  root: string
}

/**
 * Records the files that a build writes to an output directory, in
 * `.moopress/outputs.json`. The record replaces the one from the build before.
 * The list is written next to the old one and then takes its place, so a build
 * that is stopped midway leaves no half of a list.
 *
 * @param project - Directories of the project.
 * @param directory - Path of the output directory.
 * @param files - Files the build writes, as `hashFile` describes them.
 */
export async function recordOutput(
  project: RecordsProject,
  directory: string,
  files: string[],
): Promise<void> {
  let records = await readRecords(project.cacheDirectory)
  let record = toRecord(project.root, directory)
  let others = records.filter(({ directory: other }) => other !== record)
  let file = path.join(project.cacheDirectory, RECORDS_FILE)
  let temporary = `${file}.${process.pid}.tmp`
  await mkdir(project.cacheDirectory, { recursive: true })
  await writeFile(
    temporary,
    `${JSON.stringify([...others, { directory: record, files }], null, 2)}\n`,
  )
  await rename(temporary, file)
}

/**
 * Finds the files that a build of Moopress wrote to a directory, so the next
 * build may replace them.
 *
 * @param project - Directories of the project.
 * @param directory - Path of the output directory.
 * @returns Files that `.moopress/outputs.json` lists for the directory, as
 *   `hashFile` describes them, or null when no build wrote the directory.
 */
export async function readOutputRecord(
  project: RecordsProject,
  directory: string,
): Promise<string[] | null> {
  let records = await readRecords(project.cacheDirectory)
  let record = toRecord(project.root, directory)
  return records.find(item => item.directory === record)?.files ?? null
}

/**
 * Reads the output directories the builds wrote.
 *
 * @param cacheDirectory - Directory with the caches, `.moopress`.
 * @returns Records of the directories; none when the file is missing or broken.
 *   Items of another form are left out.
 */
async function readRecords(cacheDirectory: string): Promise<OutputRecord[]> {
  let records: unknown
  try {
    records = JSON.parse(
      await readFile(path.join(cacheDirectory, RECORDS_FILE), 'utf8'),
    )
  } catch {
    /* Without a readable list, no directory counts as built by Moopress. */
    return []
  }
  return Array.isArray(records) ? records.filter(isRecord) : []
}

/**
 * Checks whether a value from `.moopress/outputs.json` is a record of an output
 * directory.
 *
 * @param value - Item of the list.
 * @returns Whether the value has the path of a directory and a list of files.
 */
function isRecord(value: unknown): value is OutputRecord {
  if (typeof value !== 'object' || value === null) {
    return false
  }
  let { directory, files } = value as Partial<Record<string, unknown>>
  return (
    typeof directory === 'string' &&
    Array.isArray(files) &&
    files.every(file => typeof file === 'string')
  )
}

/**
 * Turns an output directory into its record: the path relative to the root, so
 * the records survive a move of the project.
 *
 * @param root - Project directory.
 * @param directory - Path of the output directory.
 * @returns Relative path to compare, such as `site` or `../site`.
 */
function toRecord(root: string, directory: string): string {
  return path.relative(toComparablePath(root), toComparablePath(directory))
}
