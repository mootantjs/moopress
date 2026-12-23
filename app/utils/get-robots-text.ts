/**
 * Writes `robots.txt` like the one of mootant.org: every crawler may read every
 * page, also for search and AI answers. With a known address of the site, it
 * names the host and points to the sitemap.
 *
 * @param site - Address of the deployed site, or null.
 * @param base - Path the site is served under.
 * @returns Text of `robots.txt`.
 */
export function getRobotsText(site: string | null, base: string): string {
  let lines = [
    'User-agent: *',
    'Allow: /',
    'Content-Signal: ai-train=yes, search=yes, ai-input=yes',
  ]
  if (site !== null) {
    let sitemap = new URL(`${base}sitemap-index.xml`, site)
    lines.push('', `Host: ${sitemap.host}`, `Sitemap: ${sitemap.href}`)
  }
  return `${lines.join('\n')}\n`
}
