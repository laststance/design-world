import { decisionsNewestFirst } from '../../lib/catalog.ts'
import type { Catalog } from '../../lib/catalog.ts'
import { countWords } from '../../lib/count-words.ts'

/** The Decisions index's title: its headline, the tab's words and the name of its link in the top bar. */
export const DECISIONS_INDEX_TITLE = 'Decisions'

/** The Decisions index's one sentence under its title, which is also its description for a search engine. */
export const DECISIONS_INDEX_LEAD =
  'Choices between variants of a pattern: each decision asks one question and says when to choose which. The newest come first.'

/** The short names of the months, which a day is written with. */
const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const

/** One decision as the Decisions index lists it. */
interface DecisionRow {
  /** The decision's id, which names its row for a test. */
  readonly id: string
  /** The address of the decision's page. */
  readonly address: string
  /** The decision's question as its title, "A drawer over the page or beside it?". */
  readonly title: string
  /** The decision in one sentence. */
  readonly description: string
  /** The day it was published, `2026-12-03`, for the `datetime` of its `<time>`; `null` while its file names none. */
  readonly day: string | null
  /** The same day for a reader, "Dec 3, 2026"; `null` while its file names none. */
  readonly dayLabel: string | null
  /** What there is to compare and check: "2 variants · 6 checks". */
  readonly facts: string
}

/**
 * Writes a day for a reader, the month's short name, the day and the year. It reads the text of the day and never a
 * `Date`, so that no time zone can move it by a day and a build on any machine writes the same words.
 *
 * {@link decisionRows} calls it for each decision that names a day.
 *
 * @param day - The day, `YYYY-MM-DD`.
 * @returns "Dec 3, 2026"; the day as given when it is not of that form.
 *
 * @example
 * ```ts
 * dayLabel('2026-12-03') // => 'Dec 3, 2026'
 * ```
 */
export function dayLabel(day: string): string {
  const [year, month, dayOfMonth] = day.split('-')
  const monthName = MONTH_NAMES[Number(month) - 1]
  // A text that is no day stays as it was written, so that nothing is made up
  if (
    monthName === undefined ||
    year === undefined ||
    dayOfMonth === undefined
  ) {
    return day
  }
  return `${monthName} ${Number(dayOfMonth)}, ${year}`
}

/**
 * Lists the decisions as the Decisions index's rows, the newest first: each with its day, what there is to compare
 * and check, its question and its sentence.
 *
 * `DecisionsIndex.astro` calls it while the page builds.
 *
 * @param catalog - The catalog.
 * @returns One row for each decision; none while no decision is published.
 *
 * @example
 * ```ts
 * decisionRows(catalog).map((row) => row.dayLabel) // => ['Dec 3, 2026']
 * ```
 */
export function decisionRows(catalog: Catalog): DecisionRow[] {
  return decisionsNewestFirst(catalog).map((decision) => ({
    id: decision.id,
    address: decision.address,
    title: decision.title,
    description: decision.description,
    day: decision.date ?? null,
    dayLabel: decision.date === undefined ? null : dayLabel(decision.date),
    facts: `${countWords(decision.variants.length, 'variant', 'variants')} · ${countWords(decision.checks.length, 'check', 'checks')}`,
  }))
}
