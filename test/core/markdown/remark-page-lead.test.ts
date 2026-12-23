import { describe, expect, it } from 'vitest'
import path from 'node:path'

import { remarkPageLead } from '../../../core/markdown/remark-page-lead'
import { createRenderer } from '../../helpers/create-renderer'

/**
 * The changelog of the plugin.
 */
const CHANGELOG = path.resolve('/projects/plugin-example/changelog.md')

let render = await createRenderer({
  remarkPlugins: [[remarkPageLead, { changelogFile: CHANGELOG }]],
})

describe('remarkPageLead', () => {
  it('moves the sentence on how tests catch the mutants into the lead', async () => {
    let markdown = [
      'This mutator removes `await`: `await save()` becomes `save()`. Tests',
      'catch these mutants by checking the `result`.',
      '',
      'Another paragraph. Tests catch nothing here.',
    ].join('\n')

    await expect(render(markdown)).resolves.toMatchObject({
      html: [
        '<p>This mutator removes <code>await</code>: <code>await save()</code> becomes <code>save()</code>.</p>',
        '<p class="lead">Tests',
        'catch these mutants by checking the <code>result</code>.</p>',
        '<p>Another paragraph. Tests catch nothing here.</p>',
      ].join('\n'),
    })
  })

  it('moves the sentence when it starts right after inline content', async () => {
    await expect(
      render('Removes **await**Tests catch it.'),
    ).resolves.toMatchObject({
      html: '<p>Removes <strong>await</strong></p>\n<p class="lead">Tests catch it.</p>',
    })
  })

  it('makes the first paragraph the lead without the sentence', async () => {
    await expect(
      render('Changes the delay of `setTimeout`.\n\n## Changes\n\nText.'),
    ).resolves.toMatchObject({
      html: '<p class="lead">Changes the delay of <code>setTimeout</code>.</p>\n<h2 id="changes">Changes</h2>\n<p>Text.</p>',
    })
    await expect(
      render('Tests catch these mutants with fake timers.'),
    ).resolves.toMatchObject({
      html: '<p class="lead">Tests catch these mutants with fake timers.</p>',
    })
  })

  it('gives no lead to a page that starts with a heading or has no paragraph', async () => {
    await expect(render('# Changelog\n\nWhat changed.')).resolves.toMatchObject(
      {
        html: '<h1 id="changelog">Changelog</h1>\n<p>What changed.</p>',
      },
    )
    await expect(render('- A list\n- of items')).resolves.toMatchObject({
      html: '<ul>\n<li>A list</li>\n<li>of items</li>\n</ul>',
    })
  })

  it('gives no lead to the changelog, as mootant.org does', async () => {
    let markdown = 'What’s new in the plugin, release by release.'

    await expect(render(markdown, CHANGELOG)).resolves.toMatchObject({
      html: '<p>What’s new in the plugin, release by release.</p>',
    })
    await expect(
      render(
        markdown,
        path.resolve('/projects/plugin-example/contributing.md'),
      ),
    ).resolves.toMatchObject({
      html: '<p class="lead">What’s new in the plugin, release by release.</p>',
    })
  })

  it('marks the lead of every page without a changelog', async () => {
    let renderWithout = await createRenderer({
      remarkPlugins: [[remarkPageLead, { changelogFile: null }]],
    })

    await expect(renderWithout('Text.', CHANGELOG)).resolves.toMatchObject({
      html: '<p class="lead">Text.</p>',
    })
  })
})
