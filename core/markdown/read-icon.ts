import { fromHtml } from 'hast-util-from-html'
import { readFileSync } from 'node:fs'
import path from 'node:path'

import type { HastNode } from './wrap-elements'

import { resolveDependency } from '../astro/resolve-dependency'

/**
 * Reads an icon of `@mootant/design`. It comes as a node of the HTML tree and
 * not as raw markup, so the plugins can change it and Astro reads no markup in
 * the headings it collects.
 *
 * @param name - File name of the icon without the extension.
 * @returns Element of the icon.
 */
export function readIcon(name: string): HastNode {
  let markup = readFileSync(
    path.join(resolveDependency('@mootant/design'), 'icons', `${name}.svg`),
    'utf8',
  )
  let { children } = fromHtml(markup, { fragment: true, space: 'svg' })
  return children.find(({ type }) => type === 'element') as HastNode
}
