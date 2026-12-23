import { beforeEach, afterEach, describe, expect, it } from 'vitest'
import { writeFile, symlink, mkdir, rm } from 'node:fs/promises'
import path from 'node:path'

import {
  findForeignDirectory,
  checkOutputDirectory,
  suggestDirectory,
  isInside,
} from '../../../core/project/check-output-directory'
import { createDirectory } from '../../helpers/create-directory'

/**
 * Directories of a project.
 */
let root = path.resolve('/projects/plugin')

/**
 * Directories of the project as the check takes them.
 */
let project = {
  documentationDirectory: path.join(root, 'docs'),
  cacheDirectory: path.join(root, '.moopress'),
  root,
}

describe('checkOutputDirectory', () => {
  it.each([
    '.moopress/dist',
    '.moopress/site',
    'site',
    'docs-site',
    'modules/site',
    '../site',
    '/var/www/plugin',
  ])('accepts %s', output => {
    expect(() => {
      checkOutputDirectory(path.resolve(root, output), project)
    }).not.toThrow()
  })

  it.each([
    ['.', 'is the plugin directory'],
    ['..', 'holds the plugin directory'],
    ['/', 'holds the plugin directory'],
    ['.moopress', 'is the cache directory .moopress'],
    ['.moopress/.astro', `is ${path.join('.moopress', '.astro')}`],
    ['.moopress/cache/site', `is inside ${path.join('.moopress', 'cache')}`],
    ['.moopress/node_modules', `is ${path.join('.moopress', 'node_modules')}`],
    ['.moopress/a/.git/site', 'is inside .git'],
    [
      '.moopress/dist/site',
      'is inside the directory where Astro builds the site',
    ],
    ['docs', 'is the directory with the mutator pages'],
    ['docs/site', 'is inside the directory with the mutator pages'],
    ['node_modules/site', 'is inside node_modules'],
    ['.git', 'is .git'],
    ['shared/node_modules/tool/site', 'is inside node_modules'],
    ['../node_modules/docs-preview', 'is inside node_modules'],
    ['../../.git/docs-preview', 'is inside .git'],
    ['/var/www/node_modules', 'is node_modules'],
    ['/var/www/.git', 'is .git'],
  ])('rejects %s, which %s', (output, reason) => {
    let outputDirectory = path.resolve(root, output)

    expect(() => {
      checkOutputDirectory(outputDirectory, project)
    }).toThrow(
      `The output directory ${outputDirectory} would hold or replace files of the project: it ${reason}. Choose a separate directory, such as .moopress/dist.`,
    )
  })

  it.each([
    ['Docs', 'is the directory with the mutator pages'],
    ['.Moopress', 'is the cache directory .moopress'],
    ['.moopress/CACHE', `is ${path.join('.moopress', 'cache')}`],
    ['Node_Modules/site', 'is inside node_modules'],
    ['../NODE_MODULES/docs-preview', 'is inside node_modules'],
    ['../.Git/docs-preview', 'is inside .git'],
  ])(
    'rejects %s in another letter case, before it exists',
    (output, reason) => {
      expect(() => {
        checkOutputDirectory(path.resolve(root, output), project)
      }).toThrow(`would hold or replace files of the project: it ${reason}.`)
    },
  )

  it('rejects a parent of the docs outside the project', () => {
    let documentationDirectory = path.resolve('/shared/docs/plugin')

    expect(() => {
      checkOutputDirectory(path.resolve('/shared/docs'), {
        ...project,
        documentationDirectory,
      })
    }).toThrow('it holds the directory with the mutator pages.')
  })

  it('asks for a directory of the mutator pages when they lie around .moopress', () => {
    let outputDirectory = path.join(root, '.moopress', 'dist')

    expect(() => {
      checkOutputDirectory(outputDirectory, {
        ...project,
        documentationDirectory: root,
      })
    }).toThrow(
      `The output directory ${outputDirectory} would hold or replace files of the project: it is inside the directory with the mutator pages. Move the mutator pages to a directory of their own, such as docs.`,
    )
  })

  describe('with directories on the disk', () => {
    let directories = project

    beforeEach(async () => {
      let directory = await createDirectory('output')
      directories = {
        documentationDirectory: path.join(directory, 'docs'),
        cacheDirectory: path.join(directory, '.moopress'),
        root: directory,
      }
      await mkdir(directories.documentationDirectory)
    })

    afterEach(async () => {
      await rm(directories.root, { recursive: true, force: true })
    })

    it.each(['node_modules', '.git', '.GIT'])(
      'rejects a directory that holds %s of another project next to files',
      async name => {
        let output = path.join(directories.root, 'other')
        await mkdir(path.join(output, name), { recursive: true })
        await writeFile(path.join(output, 'index.html'), '')

        expect(() => {
          checkOutputDirectory(output, directories)
        }).toThrow(
          `it holds ${name}. Choose a separate directory, such as .moopress/dist.`,
        )
      },
    )

    it('accepts a directory with other files', async () => {
      let output = path.join(directories.root, 'site')
      await mkdir(output)
      await writeFile(path.join(output, 'index.html'), '')

      expect(() => {
        checkOutputDirectory(output, directories)
      }).not.toThrow()
    })

    it('does not advise .moopress/dist when it is refused', async () => {
      let output = path.join(directories.cacheDirectory, 'dist')
      await mkdir(path.join(output, '.git'), { recursive: true })

      expect(() => {
        checkOutputDirectory(output, directories)
      }).toThrow(
        `The output directory ${output} would hold or replace files of the project: it holds .git. Choose a separate directory.`,
      )
      expect(() => {
        checkOutputDirectory(directories.root, directories)
      }).toThrow('it is the plugin directory. Choose a separate directory.')
    })

    it('rejects a link to a directory of the project', async () => {
      let output = path.join(directories.root, 'site')
      await symlink(directories.documentationDirectory, output)

      expect(() => {
        checkOutputDirectory(output, directories)
      }).toThrow(
        `The output directory ${output} would hold or replace files of the project: it is the directory with the mutator pages.`,
      )
    })

    it.each(['node_modules', '.git'])(
      'rejects a directory that %s leads to',
      async name => {
        let elsewhere = path.join(directories.root, 'elsewhere')
        await mkdir(elsewhere)
        await symlink(elsewhere, path.join(directories.root, name))

        expect(() => {
          checkOutputDirectory(path.join(elsewhere, 'site'), directories)
        }).toThrow(`it is inside ${name}.`)
      },
    )

    it('accepts .moopress that leads into node_modules', async () => {
      let cache = path.join(directories.root, 'node_modules', '.cache')
      await mkdir(cache, { recursive: true })
      await symlink(cache, directories.cacheDirectory)

      expect(() => {
        checkOutputDirectory(
          path.join(directories.cacheDirectory, 'dist'),
          directories,
        )
      }).not.toThrow()
      expect(() => {
        checkOutputDirectory(path.join(cache, 'node_modules'), directories)
      }).toThrow(`it is ${path.join('.moopress', 'node_modules')}.`)
    })
  })
})

describe('suggestDirectory', () => {
  it('names .moopress/dist unless it is the refused directory or refused too', () => {
    expect(suggestDirectory(path.join(root, 'site'), project)).toBe(
      ', such as .moopress/dist',
    )
    expect(
      suggestDirectory(path.join(root, '.Moopress', 'dist'), project),
    ).toBe('')
    expect(
      suggestDirectory(path.resolve('/var/www/site'), {
        ...project,
        documentationDirectory: root,
      }),
    ).toBe('')
  })
})

describe('findForeignDirectory', () => {
  it('finds nothing in a directory that does not exist', () => {
    expect(findForeignDirectory(path.join(root, 'site'))).toBeUndefined()
  })
})

describe('isInside', () => {
  it.each([
    [path.join(root, 'site'), root],
    [root, root],
    [path.join(root, '..plugin'), root],
  ])('finds %s in %s', (child, parent) => {
    expect(isInside(child, parent)).toBe(true)
  })

  it.each([
    [path.resolve('/projects'), root],
    [path.resolve('/projects/plugin-site'), root],
    [path.resolve('/projects/site'), root],
  ])('does not find %s in %s', (child, parent) => {
    expect(isInside(child, parent)).toBe(false)
  })
})
