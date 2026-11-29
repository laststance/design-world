/** The name the site goes by: in the document title, the header and the social cards. */
export const SITE_NAME = 'Design World'

/** What the site is, in one sentence: the default meta description and the social card's subtitle. */
export const SITE_DESCRIPTION =
  'Interface patterns for developers who build UI with a coding agent: each entry names a pattern, runs its variants and gives a Prompt to paste.'

/** One top-level section of the site, as a navigation list shows it. */
export interface Section {
  /** The section's name, as its link reads. */
  readonly label: string
  /** The root-relative address of the section's landing page. */
  readonly path: `/${string}`
  /** Whether the section has pages yet; navigation links only to live sections. */
  readonly live: boolean
}

/**
 * The seven top-level sections, in the order every navigation list shows them.
 *
 * The single source for the header, the footer and any other list of sections: flip {@link Section.live} here when
 * a section gets its first page, and every list follows through {@link liveSections}.
 */
export const SECTIONS: readonly Section[] = [
  { label: 'Decisions', path: '/decisions', live: false },
  { label: 'Atlas', path: '/atlas', live: true },
  { label: 'Variants', path: '/variants', live: false },
  { label: 'Systems', path: '/systems', live: false },
  { label: 'Galleries', path: '/galleries', live: false },
  { label: 'Exhibitions', path: '/exhibitions', live: false },
  { label: 'About', path: '/about', live: false },
]

/**
 * Lists the sections a navigation list may link to, so that no list links to a section without pages.
 *
 * Navigation components call it while a page renders at build time; tests pass their own section lists.
 *
 * @param sections - The sections to choose from; {@link SECTIONS} unless the caller passes its own list.
 * @returns
 * - The live sections, in the order they have in `sections`
 * - An empty list when no section is live
 *
 * @example
 * ```ts
 * liveSections() // => [{ label: 'Atlas', path: '/atlas', live: true }]
 * liveSections([{ label: 'About', path: '/about', live: false }]) // => []
 * ```
 */
export function liveSections(
  sections: readonly Section[] = SECTIONS,
): Section[] {
  return sections.filter((section) => section.live)
}

/**
 * Reads the site's public base address from the environment variable `SITE_URL`, because no domain is chosen yet.
 *
 * `blume.config.ts` calls it when Blume loads the configuration and passes the result to `deployment.site`, which
 * Blume validates. Without a value the build has no address; Blume's documentation says it then takes the address a
 * host reports (Vercel, Netlify). Pages read the resolved address from `blume:data` (`data.config.site`).
 *
 * @param environment - The variables to read; `process.env` when Blume loads the configuration.
 * @returns
 * - The value of `SITE_URL`, trimmed, when it is set
 * - `undefined` when `SITE_URL` is unset or empty
 *
 * @example
 * ```ts
 * siteUrlFrom({ SITE_URL: 'https://design-world.example' }) // => 'https://design-world.example'
 * siteUrlFrom({}) // => undefined
 * ```
 */
export function siteUrlFrom(
  environment: Readonly<Record<string, string | undefined>>,
): string | undefined {
  const configuredAddress = environment.SITE_URL?.trim()
  // An unset or empty variable leaves the address unset (or to a host's address, as Blume documents)
  return configuredAddress || undefined
}
