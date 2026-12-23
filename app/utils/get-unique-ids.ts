/**
 * Ids that every page has outside the text of its file: those of the header,
 * the search, the main part and the heading of the footnotes.
 */
const PAGE_IDS = [
  'mootant-menu-button',
  'docs-search-results',
  'mootant-navigation',
  'footnote-label',
  'main-content',
  'docs-search',
]

/**
 * Gives the headings of a page ids that no other element of the page has. A
 * heading gets the id made from its text, numbered as GitHub numbers repeated
 * anchors. Only a heading without letters, such as an emoji, and a heading
 * whose id the page already has get another one, so links from other places to
 * the rest of the headings work.
 *
 * @param slugs - Id made from the text of each heading, in the order of the
 *   page; an empty string for a text without letters.
 * @param taken - Other ids of the page, besides those of its template.
 * @returns Id of each heading, never an empty one.
 */
export function getUniqueIds(
  slugs: readonly string[],
  taken: readonly string[] = [],
): string[] {
  let ids = numberIds(slugs)
  let others = new Set([...PAGE_IDS, ...taken])
  let used = new Set([...others, ...ids])
  return ids.map((id, index) => {
    let slug = slugs[index]!
    if (slug !== '' && !others.has(id)) {
      return id
    }
    let base = slug || 'section'
    let unique = base
    for (let count = 1; used.has(unique); count++) {
      unique = `${base}-${count}`
    }
    used.add(unique)
    return unique
  })
}

/**
 * Adds a number to each repeated id, as `github-slugger` does.
 *
 * @param slugs - Ids in the order of the page.
 * @returns Ids that differ from each other.
 */
export function numberIds(slugs: readonly string[]): string[] {
  let counts = new Map<string, number>()
  return slugs.map(slug => {
    let id = slug
    while (counts.has(id)) {
      let count = counts.get(slug)! + 1
      counts.set(slug, count)
      id = `${slug}-${count}`
    }
    counts.set(id, 0)
    return id
  })
}
