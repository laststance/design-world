/** One page of the made-up garden notebook that the search fields look through. */
interface SamplePage {
  /** The page's id, unique in the list. */
  readonly id: string
  /** The page's title, which a query is matched against. */
  readonly title: string
  /** The section the page stands in, which a query is matched against too. */
  readonly section: string
}

/** The pages the two search fields find: made up for this site, in the order the results keep. */
const SAMPLE_PAGES: readonly SamplePage[] = [
  { id: 'planting-calendar', title: 'Planting calendar', section: 'Guides' },
  { id: 'seed-storage', title: 'Seed storage', section: 'Guides' },
  { id: 'seasonal-checklist', title: 'Seasonal checklist', section: 'Guides' },
  { id: 'frost-dates', title: 'Frost dates', section: 'Guides' },
  { id: 'soil-notes', title: 'Soil notes', section: 'Journal' },
  { id: 'compost-log', title: 'Compost log', section: 'Journal' },
  { id: 'harvest-diary', title: 'Harvest diary', section: 'Journal' },
  { id: 'watering-plan', title: 'Watering plan', section: 'Plots' },
  { id: 'sunny-border', title: 'Sunny border', section: 'Plots' },
  { id: 'shade-corner', title: 'Shade corner', section: 'Plots' },
]

/** The most results either field lists. */
const RESULT_LIMIT = 5

/**
 * Finds the pages that hold every word of a query in their title or their section, whatever the case, in the list's
 * order and no more than {@link RESULT_LIMIT}.
 *
 * Both search fields call it as the reader types, and the centred field calls it again on submit.
 *
 * @param query - What the reader typed.
 * @returns The matching pages, none for an empty query.
 *
 * @example
 * ```ts
 * matchPages('se').map((page) => page.title) // => ['Seed storage', 'Seasonal checklist']
 * ```
 */
export function matchPages(query: string): readonly SamplePage[] {
  const words = query.toLowerCase().split(/\s+/u).filter(Boolean)
  // Nothing typed matches nothing, so that an empty field lists no page
  if (words.length === 0) {
    return []
  }
  return SAMPLE_PAGES.filter((page) => {
    const text = `${page.title} ${page.section}`.toLowerCase()
    return words.every((word) => text.includes(word))
  }).slice(0, RESULT_LIMIT)
}

/**
 * Says in one sentence what a search found, for the line that a screen reader reads when the results change.
 *
 * @param query - What the reader searched for.
 * @returns The sentence: how many pages, and for what.
 *
 * @example
 * ```ts
 * resultsSentence('soil') // => '1 page matches soil.'
 * resultsSentence('zq') // => 'No page matches zq.'
 * resultsSentence('') // => 'Type a word to search.'
 * ```
 */
export function resultsSentence(query: string): string {
  // A blank query asks the reader for a word instead of searching for nothing
  if (query.trim() === '') {
    return 'Type a word to search.'
  }
  const count = matchPages(query).length
  // A search with no result says so in words
  if (count === 0) {
    return `No page matches ${query}.`
  }
  return `${String(count)} ${count === 1 ? 'page matches' : 'pages match'} ${query}.`
}
