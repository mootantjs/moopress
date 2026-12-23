import { describe, expect, it } from 'vitest'

import { resolveSite } from '../../../core/project/resolve-site'

/**
 * Letter that an address has to encode.
 */
const ACCENTED = '\u{E9}'

/**
 * Sources without an address and a path.
 */
let defaults = {
  source: 'moopress.config.ts',
  base: undefined,
  site: undefined,
  homepage: null,
}

/**
 * Resolves a site whose address or path is wrong.
 *
 * @param sources - Sources that differ from the ones without any address.
 * @returns What `resolveSite` has thrown.
 * @throws {Error} When the site resolves.
 */
function getError(sources: Partial<Parameters<typeof resolveSite>[0]>): Error {
  try {
    resolveSite({ ...defaults, ...sources })
  } catch (error) {
    return error as Error
  }
  throw new Error('Moopress has resolved the site.')
}

describe('resolveSite', () => {
  it('knows no address and serves the site at the root by default', () => {
    expect(resolveSite(defaults)).toStrictEqual({ site: null, base: '/' })
  })

  describe('site of the configuration', () => {
    it.each([
      ['https://react.mootant.org', 'https://react.mootant.org/', '/'],
      ['https://mootant.org/react', 'https://mootant.org/react/', '/react/'],
      ['https://mootant.org/react/', 'https://mootant.org/react/', '/react/'],
      ['http://localhost:8080', 'http://localhost:8080/', '/'],
      ['https://react.mootant.org/#', 'https://react.mootant.org/', '/'],
      ['https://example.com/a+b/@x', 'https://example.com/a+b/@x/', '/a+b/@x/'],
    ])('reads %s', (site, href, base) => {
      expect(
        resolveSite({ ...defaults, homepage: 'https://example.com', site }),
      ).toStrictEqual({ site: new URL(href), base })
    })

    it('rejects a value that is not a URL', () => {
      let { message, cause } = getError({ site: 'react.mootant.org' })

      expect(message).toBe(
        'moopress.config.ts: site must be an absolute URL, not react.mootant.org.',
      )
      expect(cause).toBeUndefined()
    })

    it.each([
      'ftp://mootant.org',
      'https://user:secret@mootant.org',
      'https://user@mootant.org',
      'https://:secret@mootant.org',
      'https://mootant.org/?lang=en',
      'https://mootant.org/#top',
    ])('rejects %s', site => {
      expect(getError({ site }).message).toBe(
        `moopress.config.ts: site must be an HTTP(S) URL without credentials, query or fragment, not ${site}.`,
      )
    })

    it.each([
      'https://example.com//react/',
      'https://example.com/react//',
      'https://example.com/plugins//react/',
      'https://example.com//',
      'https://example.com/react plugin/',
      'https://example.com/react%20plugin/',
      `https://example.com/r${ACCENTED}act/`,
    ])('rejects the path of %s, with base and without it', site => {
      let message = `moopress.config.ts: site must have a path without spaces, non-ASCII letters or double slashes, such as https://example.com/react/, not ${site}.`

      expect(getError({ site }).message).toBe(message)
      expect(getError({ base: '/react/', site }).message).toBe(message)
    })
  })

  describe('base of the configuration', () => {
    it.each([
      ['/', '/'],
      ['/docs', '/docs/'],
      ['/docs/', '/docs/'],
      ['/plugins/react', '/plugins/react/'],
      ["/~a.b_c-d/!$&'()*+,;=:@", "/~a.b_c-d/!$&'()*+,;=:@/"],
    ])('reads %s', (base, expected) => {
      let site = 'https://mootant.org/react/'

      expect(resolveSite({ ...defaults, base, site })).toStrictEqual({
        site: new URL(site),
        base: expected,
      })
    })

    it.each([
      'docs/',
      '',
      '/my docs/',
      '/my%20docs/',
      '/docs ',
      `/r${ACCENTED}act/`,
      '/{docs}/',
      '/docs#top',
      '/docs?',
      '/docs\\react',
      '//docs',
      '//',
      '///',
      '/docs//react/',
      '/docs/../react/',
      '/./',
    ])('rejects %j', base => {
      expect(getError({ base }).message).toBe(
        `moopress.config.ts: base must be a path such as /react/, without spaces, non-ASCII letters or double slashes, not ${base}.`,
      )
    })
  })

  describe('homepage of package.json', () => {
    it.each([
      ['https://react.mootant.org', 'https://react.mootant.org/', '/'],
      ['https://mootant.org/react', 'https://mootant.org/react/', '/react/'],
      ['http://react.example.com/', 'http://react.example.com/', '/'],
      [
        'https://acme.github.io/react/',
        'https://acme.github.io/react/',
        '/react/',
      ],
    ])('takes %s', (homepage, href, base) => {
      expect(resolveSite({ ...defaults, homepage })).toStrictEqual({
        site: new URL(href),
        base,
      })
    })

    it.each([
      ['https://example.com//', 'https://example.com/', '/'],
      ['https://example.com//react/', 'https://example.com/react/', '/react/'],
      ['https://example.com/a///b//', 'https://example.com/a/b/', '/a/b/'],
      ['https://example.com/react?', 'https://example.com/react/', '/react/'],
      ['https://example.com/#', 'https://example.com/', '/'],
    ])('tidies %s', (homepage, href, base) => {
      expect(resolveSite({ ...defaults, homepage })).toStrictEqual({
        site: new URL(href),
        base,
      })
    })

    it.each([
      'react.mootant.org',
      'ftp://mootant.org',
      'https://github.com/mootantjs/plugin-react#readme',
      'https://github.com/mootantjs/plugin-react',
      'https://www.github.com/mootantjs/plugin-react',
      'https://gitlab.com/acme/plugin',
      'https://bitbucket.org/acme/plugin',
      'https://codeberg.org/acme/plugin',
      'https://npmjs.com/package/@mootant/plugin-react',
      'https://www.npmjs.com/package/@mootant/plugin-react',
      'https://npmjs.org/package/@mootant/plugin-react',
      'https://www.npmjs.org/package/@mootant/plugin-react',
      'https://user:secret@mootant.org',
      'https://mootant.org/?ref=npm',
      'https://mootant.org/#readme',
    ])('skips %s', homepage => {
      expect(resolveSite({ ...defaults, homepage })).toStrictEqual({
        site: null,
        base: '/',
      })
    })

    it.each([
      'https://example.com/react%20plugin/',
      'https://example.com/react plugin',
      `https://example.com//r${ACCENTED}act/`,
    ])('rejects the path of %s', homepage => {
      expect(getError({ homepage }).message).toBe(
        `package.json: homepage must have a path without spaces or non-ASCII letters, such as https://example.com/react/, not ${homepage}. If it is not the address of the site, set site in moopress.config.ts.`,
      )
    })

    it('takes any path when the configuration sets base', () => {
      let homepage = 'https://example.com/r%C3%A9act/'

      expect(
        resolveSite({ ...defaults, base: '/react/', homepage }),
      ).toStrictEqual({ site: new URL(homepage), base: '/react/' })
    })
  })
})
