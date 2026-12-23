import type { ShikiConfig } from '@astrojs/markdown-remark'

/**
 * Transformer of the code that Shiki colors.
 */
type ShikiTransformer = NonNullable<ShikiConfig['transformers']>[number]

/**
 * Lets Shiki take as long as it needs to color each line of code. By default
 * Shiki stops a line after 500 ms and leaves the rest of it as one plain token,
 * without a warning. On a busy machine this happens to the first line Shiki
 * colors, so a `// [!code --]` comment stays in the code and its line gets no
 * mark. Astro gives Shiki no time limit of its own, so the transformer turns
 * the limit off in the options of each code block before Shiki reads them.
 *
 * @returns Transformer for every place that colors code with Shiki.
 */
export function transformerNoTimeLimit(): ShikiTransformer {
  return {
    preprocess(_code, options) {
      options.tokenizeTimeLimit = 0
    },
    name: 'moopress:no-time-limit',
  }
}
