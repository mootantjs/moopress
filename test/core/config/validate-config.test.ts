import { describe, expect, it } from 'vitest'

import { validateConfig } from '../../../core/config/validate-config'

describe('validateConfig', () => {
  it.each([
    {},
    {
      analytics: {
        fathom: {
          script: 'https://cdn-eu.usefathom.com/script.js',
          canonical: false,
          site: 'ABCDEFG',
          honorDnt: true,
          events: false,
          auto: false,
        },
      },
      socialLinks: {
        github: 'https://github.com/mootantjs/plugin-react',
        bluesky: 'https://bsky.app/profile/mootant.org',
        mastodon: 'https://mastodon.social/@mootantjs',
        x: 'https://x.com/mootantjs',
      },
      plugin: {
        featuredMutator: 'effect-dependencies',
        entry: './index.ts',
        namespace: 'react',
        export: 'react',
      },
      author: { url: 'https://example.com', name: 'Example Author' },
      banner: 'This plugin is in early development.',
      description: 'React mutators for Mootant',
      slogan: 'Mutation testing for React',
      repository: 'mootantjs/plugin-react',
      site: 'https://react.mootant.org',
      title: 'React Plugin',
      hosting: 'netlify',
      outDir: 'site',
      branch: 'next',
      docs: 'pages',
      base: '/',
    },
    {
      analytics: {
        fathom: { script: 'http://localhost/script.js', site: 'A' },
      },
    },
    { author: 'Example Author <author@example.com> (http://example.com)' },
    { author: { name: 'Example Author' } },
    { author: 'Example Author' },
    { analytics: {}, plugin: {} },
    { socialLinks: false },
    { repository: false },
    { socialLinks: {} },
    { author: false },
    Object.assign(Object.create(null), { title: 'React Plugin' }) as unknown,
  ])('accepts %o', config => {
    expect(validateConfig(config, 'moopress.config.ts')).toBe(config)
  })

  it.each([
    { value: Promise.resolve({ title: 'React Plugin' }), name: 'a promise' },
    { value: () => ({ title: 'React Plugin' }), name: 'a function' },
    { value: new Map([['title', 'React Plugin']]), name: 'a map' },
    { value: new URL('https://example.com'), name: 'an instance' },
    { value: new Date(0), name: 'a date' },
    { value: undefined, name: 'nothing' },
    { name: 'a string', value: 'site' },
    { name: 'a number', value: 1 },
    { name: 'null', value: null },
    { name: 'a list', value: [] },
  ])('says what to export instead of $name', ({ value }) => {
    expect(() => validateConfig(value, 'moopress.config.ts')).toThrow(
      "moopress.config.ts: the default export must be a plain object with the options, such as export default { title: 'React Plugin' }.",
    )
  })

  it('names the options of the level of an unknown one', () => {
    expect(() =>
      validateConfig({ outdir: 'site' }, 'moopress.config.js'),
    ).toThrow(
      'moopress.config.js: outdir is not a Moopress option. Use one of: analytics, author, banner, base, branch, description, docs, hosting, outDir, plugin, repository, site, slogan, socialLinks, title.',
    )
    expect(() =>
      validateConfig({ plugin: { name: 'react' } }, 'moopress.config.js'),
    ).toThrow(
      'moopress.config.js: plugin.name is not a Moopress option. Use one of: plugin.entry, plugin.export, plugin.featuredMutator, plugin.namespace.',
    )
    expect(() =>
      validateConfig({ analytics: { plausible: {} } }, 'moopress.config.js'),
    ).toThrow(
      'moopress.config.js: analytics.plausible is not a Moopress option. Use one of: analytics.fathom.',
    )
    expect(() =>
      validateConfig(
        { analytics: { fathom: { site: 'ABCDEFG', spa: 'auto' } } },
        'moopress.config.js',
      ),
    ).toThrow(
      'moopress.config.js: analytics.fathom.spa is not a Moopress option. Use one of: analytics.fathom.auto, analytics.fathom.canonical, analytics.fathom.events, analytics.fathom.honorDnt, analytics.fathom.script, analytics.fathom.site.',
    )
    expect(() =>
      validateConfig(
        { author: { email: 'author@example.com', name: 'Example Author' } },
        'moopress.config.js',
      ),
    ).toThrow(
      'moopress.config.js: author.email is not a Moopress option. Use one of: author.name, author.url.',
    )
    expect(() =>
      validateConfig(
        { socialLinks: { discord: 'https://discord.gg/mootant' } },
        'moopress.config.js',
      ),
    ).toThrow(
      'moopress.config.js: socialLinks.discord is not a Moopress option. Use one of: socialLinks.bluesky, socialLinks.github, socialLinks.mastodon, socialLinks.x.',
    )
  })

  it.each([
    'banner',
    'base',
    'branch',
    'description',
    'docs',
    'outDir',
    'site',
    'slogan',
    'title',
  ])('requires %s to be a nonempty string', key => {
    for (let value of ['', ' \n\t', 1, true, null, ['docs']]) {
      expect(() =>
        validateConfig({ [key]: value }, 'moopress.config.ts'),
      ).toThrow(`moopress.config.ts: ${key} must be a nonempty string.`)
    }
  })

  it.each(['', '  ', 1, true, null, ['mootantjs/plugin-react']])(
    'requires the repository %o to be a nonempty string or false',
    repository => {
      expect(() =>
        validateConfig({ repository }, 'moopress.config.ts'),
      ).toThrow(
        'moopress.config.ts: repository must be a nonempty string or false.',
      )
    },
  )

  it('names the hosts it adds files for', () => {
    expect(() =>
      validateConfig({ hosting: 'vercel' }, 'moopress.config.ts'),
    ).toThrow('moopress.config.ts: hosting must be netlify, not vercel.')
    for (let value of [true, null, ['netlify']]) {
      expect(() =>
        validateConfig({ hosting: value }, 'moopress.config.ts'),
      ).toThrow('moopress.config.ts: hosting must be netlify.')
    }
  })

  it.each(['entry', 'export', 'featuredMutator', 'namespace'])(
    'requires plugin.%s to be a nonempty string',
    key => {
      for (let value of ['', '  ']) {
        expect(() =>
          validateConfig({ plugin: { [key]: value } }, 'moopress.config.ts'),
        ).toThrow(
          `moopress.config.ts: plugin.${key} must be a nonempty string.`,
        )
      }
    },
  )

  it.each([
    {
      config: { analytics: { fathom: Promise.resolve({ site: 'ABCDEFG' }) } },
      name: 'analytics.fathom',
    },
    { config: { analytics: { fathom: 'ABCDEFG' } }, name: 'analytics.fathom' },
    { config: { plugin: './index.ts' }, name: 'plugin' },
    { config: { analytics: [] }, name: 'analytics' },
    { config: { plugin: new Map() }, name: 'plugin' },
  ])('requires $name to be a plain object', ({ config, name }) => {
    expect(() => validateConfig(config, 'moopress.config.ts')).toThrow(
      `moopress.config.ts: ${name} must be a plain object.`,
    )
  })

  it('requires the site of Fathom', () => {
    expect(() =>
      validateConfig({ analytics: { fathom: {} } }, 'moopress.config.ts'),
    ).toThrow(
      'moopress.config.ts: analytics.fathom.site is required: the site ID from the Fathom dashboard.',
    )
    for (let site of ['', ' ']) {
      expect(() =>
        validateConfig(
          { analytics: { fathom: { site } } },
          'moopress.config.ts',
        ),
      ).toThrow(
        'moopress.config.ts: analytics.fathom.site must be a nonempty string.',
      )
    }
  })

  it('requires the script of Fathom to be a nonempty string', () => {
    expect(() =>
      validateConfig(
        { analytics: { fathom: { site: 'ABCDEFG', script: '' } } },
        'moopress.config.ts',
      ),
    ).toThrow(
      'moopress.config.ts: analytics.fathom.script must be a nonempty string.',
    )
  })

  it.each([
    'cdn.usefathom.com/script.js',
    '/js/script.js',
    'ftp://cdn.usefathom.com/script.js',
  ])('requires the script of Fathom %s to be an HTTP(S) URL', script => {
    expect(() =>
      validateConfig(
        { analytics: { fathom: { site: 'ABCDEFG', script } } },
        'moopress.config.ts',
      ),
    ).toThrow(
      `moopress.config.ts: analytics.fathom.script must be an HTTP(S) URL, not ${script}.`,
    )
  })

  it.each(['auto', 'canonical', 'events', 'honorDnt'])(
    'requires analytics.fathom.%s to be a boolean',
    key => {
      expect(() =>
        validateConfig(
          { analytics: { fathom: { site: 'ABCDEFG', [key]: 'false' } } },
          'moopress.config.ts',
        ),
      ).toThrow(
        `moopress.config.ts: analytics.fathom.${key} must be true or false.`,
      )
    },
  )

  it.each(['', '  '])('rejects the empty author %o', author => {
    expect(() => validateConfig({ author }, 'moopress.config.ts')).toThrow(
      'moopress.config.ts: author must be a nonempty string, such as Example Author (https://example.com), or false.',
    )
  })

  it.each(['<author@example.com> (https://example.com)', '(https://a.com)'])(
    'requires the author %o to start with a name',
    author => {
      expect(() => validateConfig({ author }, 'moopress.config.ts')).toThrow(
        `moopress.config.ts: author must start with a name, such as Example Author <author@example.com> (https://example.com), not ${author}.`,
      )
    },
  )

  it('requires the address of the author in parentheses to be an HTTP(S) URL', () => {
    expect(() =>
      validateConfig(
        { author: 'Example Author (example.com)' },
        'moopress.config.ts',
      ),
    ).toThrow(
      'moopress.config.ts: author must have an HTTP(S) URL in parentheses, such as Example Author (https://example.com), not Example Author (example.com).',
    )
  })

  it.each([true, null, ['Example Author'], 1, new Map()])(
    'requires the author %o to be a string, an object or false',
    author => {
      expect(() => validateConfig({ author }, 'moopress.config.ts')).toThrow(
        'moopress.config.ts: author must be a string, an object with name and url, or false.',
      )
    },
  )

  it('checks the name and the address of an author object', () => {
    expect(() =>
      validateConfig(
        { author: { url: 'https://example.com' } },
        'moopress.config.ts',
      ),
    ).toThrow('moopress.config.ts: author.name is required.')
    for (let name of ['', ' ']) {
      expect(() =>
        validateConfig({ author: { name } }, 'moopress.config.ts'),
      ).toThrow('moopress.config.ts: author.name must be a nonempty string.')
    }
    expect(() =>
      validateConfig(
        { author: { name: 'author@example.com' } },
        'moopress.config.ts',
      ),
    ).toThrow(
      'moopress.config.ts: author.name must be a name, since the site shows no email, not author@example.com.',
    )
    expect(() =>
      validateConfig(
        { author: { name: 'Example Author', url: 1 } },
        'moopress.config.ts',
      ),
    ).toThrow('moopress.config.ts: author.url must be a nonempty string.')
    expect(() =>
      validateConfig(
        { author: { name: 'Example Author', url: 'example.com' } },
        'moopress.config.ts',
      ),
    ).toThrow(
      'moopress.config.ts: author.url must be an HTTP(S) URL, not example.com.',
    )
  })

  it.each([
    true,
    null,
    ['https://x.com/mootantjs'],
    'https://x.com/mootantjs',
    new Map([['x', 'https://x.com/mootantjs']]),
  ])('requires the social links %o to be an object or false', socialLinks => {
    expect(() => validateConfig({ socialLinks }, 'moopress.config.ts')).toThrow(
      'moopress.config.ts: socialLinks must be an object or false.',
    )
  })

  it('requires an HTTPS address for each social link', () => {
    expect(() =>
      validateConfig({ socialLinks: { x: '' } }, 'moopress.config.ts'),
    ).toThrow('moopress.config.ts: socialLinks.x must be a nonempty string.')
    expect(() =>
      validateConfig(
        { socialLinks: { bluesky: 'http://bsky.app/profile/mootant.org' } },
        'moopress.config.ts',
      ),
    ).toThrow(
      'moopress.config.ts: socialLinks.bluesky must be an HTTPS URL, not http://bsky.app/profile/mootant.org.',
    )
    expect(() =>
      validateConfig(
        { socialLinks: { github: 'mootantjs/plugin-react' } },
        'moopress.config.ts',
      ),
    ).toThrow(
      'moopress.config.ts: socialLinks.github must be an HTTPS URL, not mootantjs/plugin-react.',
    )
  })
})
