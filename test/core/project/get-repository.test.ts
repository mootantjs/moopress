import { describe, expect, it } from 'vitest'

import { getRepository } from '../../../core/project/get-repository'

/**
 * Sources without a configured repository and branch.
 */
let defaults = {
  source: 'moopress.config.ts',
  configured: undefined,
  branch: undefined,
}

describe('getRepository', () => {
  it.each([
    'mootantjs/plugin-react',
    'github:mootantjs/plugin-react',
    'mootantjs/plugin-react.git',
    'https://github.com/mootantjs/plugin-react',
    'https://github.com/mootantjs/plugin-react/',
    'https://www.github.com/mootantjs/plugin-react.git',
    'http://github.com/mootantjs/plugin-react',
    'git+https://github.com/mootantjs/plugin-react.git',
    'git://github.com/mootantjs/plugin-react.git',
    'git+ssh://git@github.com/mootantjs/plugin-react.git',
    'git+ssh://git@github.com:mootantjs/plugin-react.git',
    'https://GitHub.com/mootantjs/plugin-react',
    'ssh://git@github.com/mootantjs/plugin-react',
    'git@github.com:mootantjs/plugin-react.git',
    'git@github.com:mootantjs/plugin-react',
    '  mootantjs/plugin-react  ',
  ])('reads %s from package.json', field => {
    expect(getRepository({ ...defaults, field })).toStrictEqual({
      url: 'https://github.com/mootantjs/plugin-react',
      branch: 'main',
      directory: '',
    })
  })

  it('reads the url and the directory of an object', () => {
    expect(
      getRepository({
        ...defaults,
        field: {
          url: 'git+https://github.com/mootantjs/mootant.git',
          directory: './packages\\plugin-react//',
          type: 'git',
        },
        branch: 'next',
      }),
    ).toStrictEqual({
      url: 'https://github.com/mootantjs/mootant',
      directory: 'packages/plugin-react',
      branch: 'next',
    })
  })

  it('ignores a directory that is not a string', () => {
    expect(
      getRepository({
        ...defaults,
        field: { url: 'mootantjs/plugin-react', directory: 1 },
      }),
    ).toStrictEqual({
      url: 'https://github.com/mootantjs/plugin-react',
      branch: 'main',
      directory: '',
    })
  })

  it.each([
    null,
    undefined,
    1,
    { directory: 'packages/plugin-react' },
    { url: 1 },
    'https://gitlab.com/mootantjs/plugin-react',
    'gitlab:mootantjs/plugin-react',
    'https://github.com/mootantjs',
    'mootantjs/plugin react',
    'see https://github.com/mootantjs/plugin-react',
    'see git@github.com:mootantjs/plugin-react.git',
    'git@github.com:mootantjs/plugin react.git',
    'git@github.com:mootantjs/mootant/plugin-react.git',
    'https://example.com/@github.com/mootantjs/plugin-react',
    'see https://github.com/mootantjs/mootant/tree/main',
    'https://github.com/mootantjs/plugin-react/blob/main/tree/oak.md',
    'https://github.com/mootantjs/mootant/tree/main/100%',
    'mootantjs/plugin-react#100%',
  ])('returns null for %o', field => {
    expect(getRepository({ ...defaults, field })).toBeNull()
  })

  it.each([
    'mootantjs/plugin-react#next',
    'github:mootantjs/plugin-react#next',
    'https://github.com/mootantjs/plugin-react#next',
    'https://github.com/mootantjs/plugin-react/#next',
    'git+https://github.com/mootantjs/plugin-react.git#next',
    'git@github.com:mootantjs/plugin-react.git#next',
    'https://github.com/mootantjs/plugin-react/tree/next',
    'https://GitHub.com/mootantjs/plugin-react/tree/next',
    'git+https://github.com/mootantjs/plugin-react/tree/next/',
  ])(
    'takes the branch of %s in package.json as in the configuration',
    address => {
      let expected = {
        url: 'https://github.com/mootantjs/plugin-react',
        branch: 'next',
        directory: '',
      }

      expect(getRepository({ ...defaults, field: address })).toStrictEqual(
        expected,
      )
      expect(
        getRepository({ ...defaults, configured: address, field: null }),
      ).toStrictEqual(expected)
      expect(
        getRepository({ ...defaults, field: address, branch: '1.x' }),
      ).toStrictEqual({ ...expected, branch: '1.x' })
    },
  )

  it.each([
    ['mootantjs/plugin-react#readme-next', 'readme-next'],
    ['https://github.com/mootantjs/plugin-react/tree/v', 'v'],
  ])('takes the branch of %s, however it is named', (field, branch) => {
    expect(getRepository({ ...defaults, field })?.branch).toBe(branch)
  })

  it.each([
    'https://github.com/mootantjs/plugin-react#readme',
    'mootantjs/plugin-react#',
  ])('finds no branch in %s', field => {
    expect(getRepository({ ...defaults, field })).toStrictEqual({
      url: 'https://github.com/mootantjs/plugin-react',
      branch: 'main',
      directory: '',
    })
  })

  it('reads the directory of an address in package.json', () => {
    let url =
      'https://github.com/mootantjs/mootant/tree/next/packages/plugin-react'
    let expected = {
      url: 'https://github.com/mootantjs/mootant',
      directory: 'packages/plugin-react',
      branch: 'next',
    }

    expect(getRepository({ ...defaults, field: url })).toStrictEqual(expected)
    expect(getRepository({ ...defaults, field: { url } })).toStrictEqual(
      expected,
    )
    expect(
      getRepository({
        ...defaults,
        field: { directory: 'plugins/react', url },
      }),
    ).toStrictEqual({ ...expected, directory: 'plugins/react' })
  })

  it('prefers the configured repository and ignores the directory', () => {
    expect(
      getRepository({
        field: { directory: 'packages/plugin', url: 'mootantjs/mootant' },
        configured: 'https://github.com/acme/plugin',
        source: 'moopress.config.ts',
        branch: undefined,
      }),
    ).toStrictEqual({
      url: 'https://github.com/acme/plugin',
      branch: 'main',
      directory: '',
    })
  })

  it.each([
    {
      configured:
        'https://github.com/mootantjs/mootant/tree/main/packages/plugin-react',
      expected: { directory: 'packages/plugin-react', branch: 'main' },
    },
    {
      configured:
        'https://www.github.com/mootantjs/mootant/tree/next/packages//plugin-react/?tab=readme#plugin',
      expected: { directory: 'packages/plugin-react', branch: 'next' },
    },
    {
      configured:
        'https://github.com/mootantjs/mootant/tree/main/plugin%20docs',
      expected: { directory: 'plugin docs', branch: 'main' },
    },
    {
      configured: 'http://github.com/mootantjs/mootant/tree/main',
      expected: { branch: 'main', directory: '' },
    },
  ])(
    'takes the branch and the directory from $configured',
    ({ configured, expected }) => {
      expect(
        getRepository({ ...defaults, field: null, configured }),
      ).toStrictEqual({
        url: 'https://github.com/mootantjs/mootant',
        ...expected,
      })
    },
  )

  it.each(['next', 'main/2.x', 'release/1.x', 'main/packages/plugin-react/2'])(
    'prefers the configured branch %s to the branch of the address',
    branch => {
      expect(
        getRepository({
          configured:
            'https://github.com/mootantjs/mootant/tree/main/packages/plugin-react',
          source: 'moopress.config.ts',
          field: null,
          branch,
        }),
      ).toStrictEqual({
        url: 'https://github.com/mootantjs/mootant',
        directory: 'packages/plugin-react',
        branch,
      })
    },
  )

  it('takes a configured branch with a slash from the start of the address', () => {
    expect(
      getRepository({
        configured:
          'https://github.com/mootantjs/mootant/tree/release/1.x/packages/plugin-react',
        source: 'moopress.config.ts',
        branch: 'release/1.x',
        field: null,
      }),
    ).toStrictEqual({
      url: 'https://github.com/mootantjs/mootant',
      directory: 'packages/plugin-react',
      branch: 'release/1.x',
    })
  })

  it.each([
    {
      address: 'https://github.com/acme/mono/tree/fix%2F%2312/my%20plugin/c%2B',
      expected: { directory: 'my plugin/c+', branch: 'fix/#12' },
    },
    {
      expected: { branch: 'release/1.x', directory: '' },
      address: 'acme/mono#release/1.x',
    },
    {
      address: 'git+https://github.com/acme/mono.git#fix/%2312',
      expected: { branch: 'fix/#12', directory: '' },
    },
    {
      expected: { branch: 'fix/#12', directory: '' },
      address: 'acme/mono#fix/#12',
    },
  ])('decodes $address', ({ expected, address }) => {
    expect(getRepository({ ...defaults, field: address })).toStrictEqual({
      url: 'https://github.com/acme/mono',
      ...expected,
    })
  })

  it.each([
    'https://gitlab.com/acme/plugin',
    'https://github.com/acme/plugin#100%',
    'https://github.com/acme/plugin/tree/%E0%A4%A',
    'https://github.com/acme/plugin/tree//',
    'https://github.com/acme/plugin/blob/main/readme.md',
  ])('rejects the configured repository %s', configured => {
    expect(() =>
      getRepository({
        ...defaults,
        field: 'mootantjs/plugin-react',
        configured,
      }),
    ).toThrow(
      `moopress.config.ts: repository must be a GitHub repository, such as https://github.com/owner/name, or a directory in it, such as https://github.com/owner/name/tree/main/packages/plugin, not ${configured}.`,
    )
  })
})
