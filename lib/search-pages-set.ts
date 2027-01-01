import { z } from 'zod'

/**
 * Questions for every kind of page that is not an Atlas entry, separate from the entry read sets, the frozen proof
 * and the held-aside half (issue #353).
 *
 * `scripts/search/search-dev-set.ts --pages-only` (`pnpm search:pages:check`) runs them against the built index with and
 * without the meaning layer and fails if the meaning layer lowers any non-entry page below its words-only rank.
 */

/** The file of non-entry page questions checked in CI (`pnpm search:pages:check`). */
export const PAGES_QUESTION_FILE = 'lib/search-pages-questions.json'

/** Every kind of non-entry page on the site that the check must cover. */
export const NON_ENTRY_PAGE_KINDS = [
  'home',
  'about',
  'atlas-index',
  'area-index',
  'variants-index',
  'decisions-index',
  'decision',
  'exhibitions-index',
  'exhibition',
  'galleries',
  'pick',
  'systems-index',
  'system',
] as const

/** One question about a non-entry page and the address of the page it asks for. */
const PAGE_QUESTION = z.strictObject({
  /** The question's id (`pg-001`, ...). */
  id: z.string().regex(/^pg-\d{3}$/u),
  /** Which kind of non-entry page it covers. */
  kind: z.enum(NON_ENTRY_PAGE_KINDS),
  /** The words typed into the search box. */
  question: z.string().min(1),
  /** The root-relative address of the non-entry page. */
  page: z.string().regex(/^\/.*$/u),
})

/** One question about a non-entry page and the address of the page it asks for. */
type PageQuestion = z.infer<typeof PAGE_QUESTION>

/** A non-entry page question together with its rank under words-only and words-and-meaning search. */
interface ComparedPageQuestion extends PageQuestion {
  /** Place of the page under words-only search (1-based), or `undefined` if absent. */
  readonly wordsRank: number | undefined
  /** Place of the page with the meaning layer (1-based), or `undefined` if absent. */
  readonly meaningRank: number | undefined
  /** First three routes returned with the meaning layer. */
  readonly topThree: readonly string[]
}

/**
 * Parses and validates the JSON of the non-entry page questions file, rejecting duplicate ids or duplicate pages.
 *
 * `scripts/search/search-dev-set.ts` and `lib/search-pages-set.test.ts` call it when reading {@link PAGES_QUESTION_FILE}.
 *
 * @param json - The parsed JSON value.
 * @returns The validated page questions, in file order.
 * @throws When the JSON does not match the schema, or an id or page address repeats.
 *
 * @example
 * ```ts
 * parsePageQuestions([{ id: 'pg-001', kind: 'about', question: 'principles of Design World', page: '/about' }])
 * // => [{ id: 'pg-001', kind: 'about', question: 'principles of Design World', page: '/about' }]
 * ```
 */
export function parsePageQuestions(json: unknown): PageQuestion[] {
  const questions = z.array(PAGE_QUESTION).parse(json)
  const ids = new Set(questions.map((question) => question.id))
  // Each question id identifies one non-entry page check
  if (ids.size !== questions.length) {
    throw new Error('A page question id is used twice.')
  }
  const pages = new Set(questions.map((question) => question.page))
  // Each non-entry page appears once in the set
  if (pages.size !== questions.length) {
    throw new Error('A page address is tested twice.')
  }
  return questions
}

/**
 * Finds every non-entry page question that the meaning layer lowered compared to words-only search, or that words-only
 * search failed to find at all.
 *
 * `scripts/search/search-dev-set.ts` (`pnpm search:pages:check`) calls it after ranking {@link PAGES_QUESTION_FILE} both
 * without and with the meaning layer.
 *
 * @param questions - The non-entry page questions.
 * @param wordsResults - Ranked routes per question from words-only search.
 * @param meaningResults - Ranked routes per question from words-and-meaning search.
 * @returns Every question where the page is unfound or moved to a worse rank by the meaning layer.
 *
 * @example
 * ```ts
 * loweredPageQuestions(
 *   [{ id: 'pg-001', kind: 'about', question: 'principles', page: '/about' }],
 *   [['/about']],
 *   [['/about']],
 * ) // => []
 * ```
 */
export function loweredPageQuestions(
  questions: readonly PageQuestion[],
  wordsResults: readonly (readonly string[])[],
  meaningResults: readonly (readonly string[])[],
): ComparedPageQuestion[] {
  const rankIn = (
    routes: readonly string[] | undefined,
    page: string,
  ): number | undefined => {
    const index = (routes ?? []).indexOf(page)
    return index === -1 ? undefined : index + 1
  }
  return questions
    .map((question, index): ComparedPageQuestion => {
      const meaningRoutes = meaningResults[index] ?? []
      return {
        ...question,
        wordsRank: rankIn(wordsResults[index], question.page),
        meaningRank: rankIn(meaningRoutes, question.page),
        topThree: meaningRoutes.slice(0, 3),
      }
    })
    .filter(({ wordsRank, meaningRank }) => {
      // Missing under either ranking is a regression
      if (wordsRank === undefined || meaningRank === undefined) {
        return true
      }
      return meaningRank > wordsRank
    })
}

/**
 * Formats the report for the non-entry page check (`pnpm search:pages:check`).
 *
 * `scripts/search/search-dev-set.ts` prints it before exiting 0 when no page dropped or 1 when any page was lowered.
 *
 * @param questions - The non-entry page questions.
 * @param wordsResults - Ranked routes per question from words-only search.
 * @param meaningResults - Ranked routes per question from words-and-meaning search.
 * @returns One confirmation line when none dropped, or a failure summary listing each lowered or missing page.
 *
 * @example
 * ```ts
 * formatPagesReport(
 *   [{ id: 'pg-001', kind: 'about', question: 'principles', page: '/about' }],
 *   [['/about']],
 *   [['/about']],
 * ) // => 'All 1 non-entry pages held or rose with the meaning layer (0 lowered).'
 * ```
 */
export function formatPagesReport(
  questions: readonly PageQuestion[],
  wordsResults: readonly (readonly string[])[],
  meaningResults: readonly (readonly string[])[],
): string {
  const lowered = loweredPageQuestions(questions, wordsResults, meaningResults)
  // A full pass prints one concise confirmation line
  if (lowered.length === 0) {
    return `All ${questions.length} non-entry pages held or rose with the meaning layer (0 lowered).`
  }
  const lines = [
    `${lowered.length} of ${questions.length} non-entry pages dropped or went missing with the meaning layer:`,
  ]
  // List every lowered page with its words-only rank, meaning rank and top three routes
  for (const item of lowered) {
    const before =
      item.wordsRank === undefined ? 'not found' : `place ${item.wordsRank}`
    const after =
      item.meaningRank === undefined ? 'not found' : `place ${item.meaningRank}`
    lines.push(
      `  ${item.id} [${before} -> ${after}] ${item.page}: ${item.question}`,
      `      first three: ${item.topThree.join(', ') || 'none'}`,
    )
  }
  return lines.join('\n')
}
