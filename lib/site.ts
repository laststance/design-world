/** The name the site goes by: in the document title, the header and the social cards. */
export const SITE_NAME = 'Design World'

/** What the site is, in one sentence: the default meta description and the social card's subtitle. */
export const SITE_DESCRIPTION =
  'Interface patterns for developers who build UI with a coding agent: each entry names a pattern, says what it is used for and runs the variants it has.'

/** The site's source repository: the header's GitHub link and the place readers report a problem. */
export const REPOSITORY_URL = 'https://github.com/laststance/design-world'

/**
 * The footer's line on every page: the licences in short, as the licence page gives them in full.
 *
 * The owner chose both on 2026-12-02; `LICENSE`, `LICENSE-CONTENT` and `content/licence.mdx` say the same
 * (`licence.test.ts` keeps them in step).
 */
export const LICENCE_LINE = 'Design World · content CC BY 4.0 · code MIT'

/** The page that says which licence covers what, as the footer of every page links it. */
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
