import { describe, expect, it } from 'vitest'

import { rehypeCopyButtons } from '../../../core/markdown/rehype-copy-buttons'
import { createRenderer } from '../../helpers/create-renderer'

let render = await createRenderer({
  rehypePlugins: [rehypeCopyButtons],
  highlight: true,
})

/**
 * Button that the plugin puts after a code block.
 */
const BUTTON =
  '<button data-event="code block: copied" class="copy-button" aria-label="Copy code" type="button"><svg icon="copy"/><svg icon="copy-check"/></button>'

describe('rehypeCopyButtons', () => {
  it('puts a copy button next to every code block', async () => {
    let { html } = await render(
      'Text.\n\n```ts\nlet a = 1\n```\n\n```\nplain\n```',
    )

    expect(html).toBe(
      [
        '<p>Text.</p>',
        `<div class="code-block"><pre class="astro-code css-variables" tabindex="0" data-language="ts"><code><span class="line"><span>let</span><span> a = 1</span></span></code></pre>${BUTTON}</div>`,
        `<div class="code-block"><pre class="astro-code css-variables" tabindex="0" data-language="plaintext"><code><span class="line"><span>plain</span></span></code></pre>${BUTTON}</div>`,
      ].join('\n'),
    )
  })

  it('marks a single shell line as a command', async () => {
    let { html } = await render(
      '```sh\nnpm install --save-dev mootant\n```\n\n```sh\nnpm install\nnpx mootant run\n```',
    )

    expect(html).toBe(
      [
        `<div class="code-block command"><pre class="astro-code css-variables" tabindex="0" data-language="sh"><code><span class="line"><span>npm </span><span>install</span><span> --save-dev</span><span> mootant</span></span></code></pre>${BUTTON}</div>`,
        `<div class="code-block"><pre class="astro-code css-variables" tabindex="0" data-language="sh"><code><span class="line"><span>npm </span><span>install</span></span>`,
        `<span class="line"><span>npx </span><span>mootant</span><span> run</span></span></code></pre>${BUTTON}</div>`,
      ].join('\n'),
    )
  })

  it('adds the button to code blocks that Shiki does not color', async () => {
    let renderPlain = await createRenderer({
      rehypePlugins: [rehypeCopyButtons],
    })

    await expect(renderPlain('```sh\nnpm test\n```')).resolves.toMatchObject({
      html: `<div class="code-block"><pre><code class="language-sh">npm test\n</code></pre>${BUTTON}</div>`,
    })
  })
})
