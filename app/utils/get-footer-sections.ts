import { PAGES } from './get-site-pages'
import { joinUrl } from './join-url'

/**
 * What the links of the footer depend on.
 */
interface FooterSectionsInput {
  /**
   * Address of the GitHub repository, or null without one.
   */
  repository: string | null

  /**
   * Whether the project has a contributing guide.
   */
  contributing: boolean

  /**
   * Whether the project has a changelog.
   */
  changelog: boolean

  /**
   * Whether the plugin has mutators, and so a page that lists them.
   */
  mutators: boolean

  /**
   * Path the site is served under.
   */
  base: string
}

/**
 * Group of links in the footer of the home page.
 */
interface FooterSection {
  /**
   * Links of the group.
   */
  links: FooterLink[]

  /**
   * Title of the group.
   */
  title: string
}

/**
 * Page or place that the footer leads to, such as the repository on GitHub.
 */
interface FooterLink {
  /**
   * Text of the link.
   */
  title: string

  /**
   * Address of the link.
   */
  href: string
}

/**
 * Pages of mootant.org that every plugin site links to.
 */
const MOOTANT_LINKS: FooterLink[] = [
  { href: 'https://mootant.org/guide/introduction', title: 'Introduction' },
  { href: 'https://mootant.org/advanced/plugins', title: 'Plugins' },
  { href: 'https://mootant.org/mutators', title: 'Mutators' },
]

/**
 * Lists the links of the footer of the home page in the groups of mootant.org,
 * after the docs of Mootant: the docs of the plugin, the development pages the
 * project has and its repository on GitHub. A group without links is left out.
 *
 * @param input - Pages and places of the plugin.
 * @returns Groups of links in the order of the footer.
 */
export function getFooterSections(input: FooterSectionsInput): FooterSection[] {
  let documentation: FooterLink[] = [
    { href: joinUrl(input.base, PAGES.gettingStarted.path), title: 'Guide' },
  ]
  if (input.mutators) {
    documentation.push({
      href: joinUrl(input.base, PAGES.mutators.path),
      title: PAGES.mutators.title,
    })
  }
  let development: FooterLink[] = []
  if (input.contributing) {
    development.push({
      href: joinUrl(input.base, PAGES.contributing.path),
      title: PAGES.contributing.title,
    })
  }
  if (input.changelog) {
    development.push({
      href: joinUrl(input.base, PAGES.changelog.path),
      title: PAGES.changelog.title,
    })
  }
  let community: FooterLink[] = []
  if (input.repository !== null) {
    community.push({ href: input.repository, title: 'GitHub' })
  }
  let sections: FooterSection[] = [
    { links: [...MOOTANT_LINKS], title: 'Mootant' },
    { links: documentation, title: 'Docs' },
    { title: 'Development', links: development },
    { title: 'Community', links: community },
  ]
  return sections.filter(section => section.links.length > 0)
}
