/** The name the site goes by: in the document title, the header and the social cards. */
export const SITE_NAME = 'Design World'

/**
 * What a visitor does here, in the words they read first: they have seen a thing and cannot name it, they describe it,
 * and they get the name a coding agent needs ({@link PURPOSE}, said to the visitor).
 *
 * The home page's lead ({@link HOME_LEAD} of `features/home/home-view.ts`, and the description of
 * `content/index.mdx`), the default meta description, the social card's subtitle and the line under the site's name in
 * `llms.txt`. At most 139 characters, so that a card shows it whole (`social-cards.test.ts`).
 */
export const SITE_DESCRIPTION =
  'Seen something on a screen that you cannot name? Describe it in your own words and find the name to give a coding agent.'

/**
 * What the search dialog asks for in its field, and what every control that opens the dialog says before the reader
 * types: a name, or a description of what they are looking for.
 *
 * `components/search-dialog.ts` gives it to Blume's dialog as its placeholder, and the "Page not found" page's search
 * field reads it as its words, so that the two say the same.
 */
export const SEARCH_PROMPT = 'Search or describe a UI'

/**
 * What the site is for, in one sentence: the purpose the owner gave on 2026-12-11, which every judgement on the project
 * starts from.
 *
 * `PRODUCT_GOAL.md`, `README.md`, `CLAUDE.md`, `AGENTS.md`, `CONTRIBUTING.md` and `PR_CYCLE.md` hold it word for word
 * where they are read first, and `product-purpose.test.ts` fails when one of them lacks it.
 */
export const PURPOSE =
  'Design World is where you find the name of a design or a UI part that you have seen and cannot name.'

/** The site's source repository: the header's GitHub link and the place readers report a problem. */
export const REPOSITORY_URL = 'https://github.com/laststance/design-world'

/**
 * The footer's base line on every page: the licences in short, as the licence page gives them in full.
 *
 * The owner chose both on 2026-12-02; `LICENSE`, `LICENSE-CONTENT` and `content/licence.mdx` say the same
 * (`licence.test.ts` keeps them in step).
 */
export const LICENCE_LINE = 'Design World · content CC BY 4.0 · code MIT'

/**
 * The page that says which licence covers what, as the footer of every page links it and as the page tree files it
 * with the pages of the About section.
 */
export const LICENCE_PAGE = { label: 'Licence', path: '/licence' } as const

/** One top-level section of the site, as a navigation list shows it. */
export interface Section {
  /** The section's name, as its link reads. */
  readonly label: string
  /** The root-relative address of the section's landing page. */
  readonly path: `/${string}`
}

/**
 * The seven top-level sections, in the order every navigation list shows them.
 *
 * The single source for the header, the menu and any other list of sections. Whether a section is linked depends
 * on what is published in it, which the catalog knows ({@link isLive}); {@link liveSections} combines the two.
 */
export const SECTIONS: readonly Section[] = [
  { label: 'Decisions', path: '/decisions' },
  { label: 'Atlas', path: '/atlas' },
  { label: 'Variants', path: '/variants' },
  { label: 'Systems', path: '/systems' },
  { label: 'Galleries', path: '/galleries' },
  { label: 'Exhibitions', path: '/exhibitions' },
  { label: 'About', path: '/about' },
]

/**
 * The pages of the About section, which are written by hand and stand in every build: Principles, the quickstart for
 * agents and the changelog. The first is the About section's own page ({@link SECTIONS}); the other two are linked
 * from the footer.
 *
 * {@link isLive} in `lib/catalog.ts` judges them live, and {@link footerLinks} lists them for the foot of every page.
 */
export const ABOUT_PAGES: readonly Section[] = [
  { label: 'Principles', path: '/about' },
  { label: 'For agents', path: '/agents' },
  { label: 'Changelog', path: '/changelog' },
]

/**
 * Says whether a page is in a section: the section's own page, a page below its address, or, for About, one of its
 * sibling pages at the root (For agents, the Changelog and Licence stand at `/agents`, `/changelog` and `/licence`,
 * not below `/about`).
 *
 * The top bar and the menu call it to mark the section a page is in ({@link headerSectionLinks}).
 *
 * @param route - The route of the page being rendered.
 * @param section - A section.
 * @returns Whether the page belongs to the section.
 *
 * @example
 * ```ts
 * isRouteInSection('/atlas/components/drawer', { label: 'Atlas', path: '/atlas' }) // => true
 * isRouteInSection('/changelog', { label: 'About', path: '/about' }) // => true
 * isRouteInSection('/licence', { label: 'About', path: '/about' }) // => true
 * isRouteInSection('/atlases', { label: 'Atlas', path: '/atlas' }) // => false
 * ```
 */
export function isRouteInSection(route: string, section: Section): boolean {
  const isBelow = route === section.path || route.startsWith(`${section.path}/`)
  const isAboutPage =
    section.path === ABOUT_PAGES[0]?.path &&
    (ABOUT_PAGES.some((page) => page.path === route) ||
      route === LICENCE_PAGE.path)
  return isBelow || isAboutPage
}

/**
 * Lists the links at the foot of every page: the pages of the About section that are live, then the licence page. The
 * footer is one more list of links, so it asks whether a page is live as the top bar does and links no page that has
 * nothing published.
 *
 * {@link footerColumns} calls it for the footer's About column while a page renders, with the catalog's {@link isLive}
 * as the question.
 *
 * @param isPageLive - Says whether the page at a path has anything this build shows.
 * @returns The links in the order they stand: the About pages as {@link ABOUT_PAGES} has them, then the licence.
 *
 * @example
 * ```ts
 * footerLinks(() => true).map((link) => link.label) // => ['Principles', 'For agents', 'Changelog', 'Licence']
 * footerLinks(() => false) // => [{ label: 'Licence', href: '/licence' }]
 * ```
 */
export function footerLinks(
  isPageLive: (path: Section['path']) => boolean,
): { readonly label: string; readonly href: string }[] {
  return [
    ...ABOUT_PAGES.filter((page) => isPageLive(page.path)),
    LICENCE_PAGE,
  ].map((page) => ({ label: page.label, href: page.path }))
}

/**
 * Lists the sections a navigation list may link to, so that no list links to a section with nothing published.
 *
 * The header and the menu call it while a page renders at build time ({@link liveSectionLinks}), with the catalog's
 * {@link isLive} as the question; tests ask their own.
 *
 * @param isSectionLive - Says whether the section at a path has anything this build shows.
 * @param sections - The sections to choose from; {@link SECTIONS} unless the caller passes its own list.
 * @returns
 * - The live sections, in the order they have in `sections`
 * - An empty list when no section is live
 *
 * @example
 * ```ts
 * liveSections((path) => path === '/atlas') // => [{ label: 'Atlas', path: '/atlas' }]
 * liveSections(() => false) // => []
 * ```
 */
export function liveSections(
  isSectionLive: (path: Section['path']) => boolean,
  sections: readonly Section[] = SECTIONS,
): Section[] {
  return sections.filter((section) => isSectionLive(section.path))
}

/**
 * Lists the sections a list of places to start from may link to: the live sections without About, whose pages have a
 * column of their own in the footer ({@link footerLinks}), so that no address is listed twice where both stand.
 *
 * The footer's Browse column and the "Page not found" page's row of pills call it, with the catalog's {@link isLive} as
 * the question, so that the two lists stay equal.
 *
 * @param isSectionLive - Says whether the section at a path has anything this build shows.
 * @param sections - The sections to choose from; {@link SECTIONS} unless the caller passes its own list.
 * @returns The live sections in the order they have in `sections`, without the About section; empty when none is live.
 *
 * @example
 * ```ts
 * browseSections(() => true).map((section) => section.label)
 * // => ['Decisions', 'Atlas', 'Variants', 'Systems', 'Galleries', 'Exhibitions']
 * browseSections((path) => path === '/about') // => []
 * ```
 */
export function browseSections(
  isSectionLive: (path: Section['path']) => boolean,
  sections: readonly Section[] = SECTIONS,
): Section[] {
  // The About section's own page is the first link of the footer's About column
  return liveSections(isSectionLive, sections).filter(
    (section) => section.path !== ABOUT_PAGES[0]?.path,
  )
}

/**
 * Reads the site's public base address from the environment: `SITE_URL`, else the address Vercel, the site's host, gives
 * its builds, in the order Blume takes it. Everything that writes an address reads this one, so that the pages, the
 * variant files and the Markdown copies agree. On any other host `SITE_URL` says it.
 *
 * `blume.config.ts` calls it when Blume loads the configuration and passes the result to `deployment.site`, which
 * Blume validates; the Markdown copies' serializers call it as well, because Blume hands them no address. Pages read
 * the resolved address from `blume:data` (`data.config.site`).
 *
 * @param environment - The variables to read; `process.env` when Blume loads the configuration.
 * @returns
 * - The value of `SITE_URL`, trimmed, when it is set
 * - On Vercel the production address, else the deployment's, when `SITE_URL` is unset or empty
 * - `undefined` otherwise
 *
 * @example
 * ```ts
 * siteUrlFrom({ SITE_URL: 'https://design-world.example' }) // => 'https://design-world.example'
 * siteUrlFrom({ VERCEL: '1', VERCEL_URL: 'design-world-abc.vercel.app' }) // => 'https://design-world-abc.vercel.app'
 * siteUrlFrom({}) // => undefined
 * ```
 */
export function siteUrlFrom(
  environment: Readonly<Record<string, string | undefined>>,
): string | undefined {
  const configuredAddress = environment.SITE_URL?.trim()
  // What the owner has set counts before anything a host says
  if (configuredAddress) {
    return configuredAddress
  }
  const host = environment.VERCEL
    ? environment.VERCEL_PROJECT_PRODUCTION_URL || environment.VERCEL_URL
    : undefined
  // Vercel gives a host's name alone; without one the address stays unset
  return host ? `https://${host}` : undefined
}
