/** One article of the made-up almanac the specimen scrolls. */
export interface Article {
  /** The article's id, unique in the list. */
  readonly id: string
  /** The article's title. */
  readonly title: string
  /** Two short sentences under the title. */
  readonly summary: string
}

/** The articles of the page, in order: ten, so that the page is several screens long. */
const ARTICLES: readonly Article[] = [
  {
    id: 'quay',
    title: 'A walk along the quiet quay',
    summary:
      'Early boats, coiled rope and a bell that rings somewhere out in the fog. Nobody hurries before six.',
  },
  {
    id: 'tides',
    title: 'How the tide table is made',
    summary:
      'A clerk, a long ledger and a brass gauge. The numbers are older than the harbour wall.',
  },
  {
    id: 'garden',
    title: 'Notes from a winter garden',
    summary:
      'Kale under glass, a frozen barrel and the one rose that never learned the season.',
  },
  {
    id: 'bridge',
    title: 'The bridge that opens at noon',
    summary:
      'Traffic waits, gulls do not. A short history of a lift span that is never late.',
  },
  {
    id: 'lamp-oil',
    title: 'Seven jars of lamp oil',
    summary:
      'What the keeper stored, what he spilled and why the shelf is still sticky.',
  },
  {
    id: 'letters',
    title: 'Letters left in a lighthouse',
    summary:
      'Postcards pinned to a beam, each one addressed to a person who has since moved away.',
  },
  {
    id: 'market',
    title: 'Why the market starts at five',
    summary:
      'The fish arrive first, the bread second, and the argument about prices last of all.',
  },
  {
    id: 'map',
    title: 'A map drawn from memory',
    summary:
      'Three streets are wrong and one is missing, yet every neighbour can find home with it.',
  },
  {
    id: 'weather',
    title: 'Weather in a small town',
    summary:
      'A grey morning, a bright noon and a rumour of rain that everyone repeats by supper.',
  },
  {
    id: 'clock',
    title: 'The slow clock of the harbour',
    summary:
      'It loses four minutes a week, and the whole street has agreed to lose them with it.',
  },
]

/** The sections the header's menu offers, which name the page. */
export const SECTION_NAMES = ['Front page', 'Saved', 'Archive'] as const

/** One section of the almanac. */
export type SectionName = (typeof SECTION_NAMES)[number]

/**
 * Reads the section a menu reports: the menu's radio group hands its value over as any, and this narrows it to a
 * section's name without a cast. A value that is no section's name leaves the section as it was.
 *
 * The header's menu calls it when the person chooses a section.
 *
 * @param value - What the menu reports.
 * @param fallback - The section the page shows now.
 * @returns The section named by the value, else the fallback.
 *
 * @example
 * ```ts
 * sectionFrom('Saved', 'Front page') // => 'Saved'
 * sectionFrom('Sports', 'Front page') // => 'Front page'
 * ```
 */
export function sectionFrom(
  value: unknown,
  fallback: SectionName,
): SectionName {
  return SECTION_NAMES.find((name) => name === value) ?? fallback
}

/**
 * Keeps the articles whose title holds the words that were typed, ignoring case and the spaces round them.
 *
 * The page calls it on every render with the header's search field.
 *
 * @param query - What the person typed.
 * @returns The articles that match, all of them for an empty query.
 *
 * @example
 * ```ts
 * filterArticles('TIDE').map((article) => article.id) // => ['tides']
 * ```
 */
export function filterArticles(query: string): readonly Article[] {
  const words = query.trim().toLowerCase()
  return ARTICLES.filter((article) =>
    article.title.toLowerCase().includes(words),
  )
}
