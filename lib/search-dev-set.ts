import { z } from 'zod'

import type { Entry, Variant } from './catalog.ts'

/**
 * The questions the search box is tuned on, and what a run of them over the search box's ranking reports.
 *
 * `PRODUCT_GOAL.md` asks that the right entry stands in the top three results for at least 95 % of the vague questions
 * a person who does not know the name would type. A change to the ranking (the Blume patch, the derived keywords, the
 * index's settings) is judged on this set, which is a development set: it is read while tuning. A frozen set that is
 * never read while tuning judges the result. Never add a question's words to an entry to make it pass, and never let
 * a rule name one entry: each ranking change must hold without naming any question.
 *
 * `scripts/search/search-dev-set.ts` (`pnpm search:dev`) asks the search box each question and prints the rates and the
 * misses; `lib/search-dev-set.test.ts` holds the rules of the questions themselves.
 */

/** The file of the Japanese names of plain parts typed alone, held at rank 1 in CI (`pnpm search:names:check`). */
export const NAMES_QUESTION_FILE = 'lib/search-names-questions.json'

/**
 * The files of the development questions, each from the project's root, the ones read while tuning and then the one held
 * aside: `pnpm search:dev` asks them, `pnpm search:dev:prune` takes from them the questions that nearly repeat a proof
 * question, and the tests that guard the sets read them. A group of the report is a file, by its name between
 * `lib/search-` and `-questions.json`.
 */
export const DEVELOPMENT_QUESTION_FILES = [
  'lib/search-dev-questions.json',
  'lib/search-fresh-questions.json',
  'lib/search-spent-questions.json',
  'lib/search-meaning-questions.json',
  'lib/search-round4-spent-questions.json',
  'lib/search-reviewers-questions.json',
  NAMES_QUESTION_FILE,
  'lib/search-round12-questions.json',
  'lib/search-round13-questions.json',
  'lib/search-round14-questions.json',
  'lib/search-held-questions.json',
] as const

/** The languages a question is written in. */
const LANGUAGES = ['en', 'ja'] as const

/** One vague question and the entry a reader means by it. */
const DEV_QUESTION = z.strictObject({
  /**
   * The question's id: its language, then its number. An `f` before the number marks a fresh question (written from
   * the title and the area of its entry alone, and read while tuning); an `h` marks a question that was held aside in
   * round 3 and is spent now (asked, so read like the others); an `m` marks a question of round 4, read while tuning;
   * a `k` marks a question of round 4 that was held aside and is spent now (`lib/search-round4-spent-questions.json`);
   * an `r` marks a description a reviewer typed into the deployed search box; an `n` marks the Japanese name of a
   * part, typed alone as a reviewer typed it; a `c` marks a question of round 12's set (written from the title and the
   * area of its entry to judge one change of the ranking, scored once by a rule written before, and read like the
   * others since); a `d` marks a question of round 13's set, made the same way to judge the reranker of a Japanese
   * question; an `e` marks a fresh question of round 14's split read while tuning (`lib/search-round14-questions.json`);
   * a `v` marks a fresh question of round 14's split kept aside (`lib/search-held-questions.json`, never read while
   * tuning).
   */
  id: z.string().regex(/^(?:en|ja)-[cdefhkmnrv]?\d{3}$/u),
  language: z.enum(LANGUAGES),
  /** The words typed into the search box. */
  question: z.string().min(1),
  /** The id of the entry the question is about (its file name). */
  entry: z.string().min(1),
})

/** One vague question and the entry a reader means by it. */
type DevQuestion = z.infer<typeof DEV_QUESTION>

/** How many words in a row of an entry's own text make a question a copy of it. */
const COPIED_WORDS = 4

/** How many Japanese characters in a row of an entry's own text make a question a copy of it. */
const COPIED_CHARACTERS = 8

/** A word of English: letters and digits, with an apostrophe inside it. */
const WORD = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu

/** A Japanese character: Han, Hiragana, Katakana, the iteration mark and the prolonged sound mark. */
const JAPANESE_CHARACTER =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}々ー]/gu

/** Anything that is no letter and no digit. */
const NOT_LETTER_OR_DIGIT = /[^\p{L}\p{N}]/gu

/**
 * Lists every text of an entry that a question must not copy: all the words its page holds, and the phrases that only
 * the search reads.
 *
 * The goal's rule is that a question copies no sentence of its entry. The entry's page says its name, its definition,
 * the near entries it is not (`Not the same as`), its Used for, each variant's title and the reason it is kept, the
 * sources it names with what to look for in each, and its checks; the phrases of `describedAs` and `describedAsJa`
 * are what the search reads besides. `lib/search-dev-set.test.ts` hands the list to {@link copiedRun} for each
 * question.
 *
 * @param entry - The entry, as the catalog reads it.
 * @param variants - The entry's variants.
 * @returns Every text, each as it is written.
 *
 * @example
 * ```ts
 * textsOfEntry(drawer, shownVariantsOf(catalog, drawer)).includes('Escape closes the drawer.') // => true
 * ```
 */
export function textsOfEntry(
  entry: Pick<
    Entry,
    | 'title'
    | 'definition'
    | 'otherNames'
    | 'kinds'
    | 'describedAs'
    | 'describedAsJa'
    | 'usedFor'
    | 'checks'
    | 'notTheSameAs'
    | 'read'
    | 'see'
  >,
  variants: readonly Pick<Variant, 'title' | 'keptBecause'>[],
): string[] {
  return [
    entry.title,
    entry.definition,
    ...entry.otherNames,
    ...(entry.kinds ?? []),
    ...entry.describedAs,
    ...entry.describedAsJa,
    entry.usedFor,
    ...entry.checks,
    ...entry.notTheSameAs.map((near) => near.difference),
    // A source's title and what to look for in it are on the page
    ...[...entry.read, ...entry.see].flatMap((source) => [
      source.title,
      source.lookFor,
    ]),
    // Each variant's title and the reason it is kept are on the page
    ...variants.flatMap((variant) => [variant.title, variant.keptBecause]),
  ]
}

/**
 * Reads the question file's JSON and checks its shape.
 *
 * `scripts/search/search-dev-set.ts` and the tests call it, so that a question with a missing key or an unknown one fails
 * where it is read.
 *
 * @param json - The parsed JSON of `lib/search-dev-questions.json`.
 * @returns The questions, in the file's order.
 * @throws When the JSON is no list of questions, or an id is used twice.
 *
 * @example
 * ```ts
 * parseDevQuestions([{ id: 'en-001', language: 'en', question: 'blinking line where I type', entry: 'insertion-caret' }])
 * // => the one question
 * ```
 */
export function parseDevQuestions(json: unknown): DevQuestion[] {
  const questions = z.array(DEV_QUESTION).parse(json)
  const ids = questions.map((question) => question.id)
  // An id names one question, so that a miss can be talked about
  if (new Set(ids).size !== ids.length) {
    throw new Error('A question id is used twice.')
  }
  return questions
}

/**
 * Finds the longest stretch of an entry's own text that a question repeats, when it is long enough to count as a copy.
 *
 * A question typed by someone who does not know the name does not repeat the entry's sentences. For English that means
 * no run of {@link COPIED_WORDS} words in a row, for Japanese no run of {@link COPIED_CHARACTERS} characters in a row,
 * counted over the text with its punctuation and spaces taken out. `lib/search-dev-set.test.ts` calls it for each
 * question against the entry's texts.
 *
 * @param question - The question.
 * @param language - The language the question is written in.
 * @param texts - Every text of the entry: its name, definition, other names, phrases, use and checks.
 * @returns The first copied run, as words joined by spaces or as characters; `undefined` when the question copies
 * nothing.
 *
 * @example
 * ```ts
 * copiedRun('a bar that fills while it loads', 'en', ['A bar that fills while it loads shows progress.'])
 * // => 'a bar that fills'
 * ```
 */
export function copiedRun(
  question: string,
  language: DevQuestion['language'],
  texts: readonly string[],
): string | undefined {
  // Japanese is compared by characters, since it has no spaces to split words at
  if (language === 'ja') {
    const asked = (question.match(JAPANESE_CHARACTER) ?? []).join('')
    const written = texts.map((text) =>
      (text.match(JAPANESE_CHARACTER) ?? []).join(''),
    )
    // Every window of the question's characters is tried against the entry's texts
    for (let start = 0; start + COPIED_CHARACTERS <= asked.length; start++) {
      const run = asked.slice(start, start + COPIED_CHARACTERS)
      // Any one text holding the run makes the question a copy
      if (written.some((text) => text.includes(run))) {
        return run
      }
    }
    return undefined
  }
  const asked = wordsOf(question)
  const written = texts.map((text) => ` ${wordsOf(text).join(' ')} `)
  // Every window of the question's words is tried against the entry's texts
  for (let start = 0; start + COPIED_WORDS <= asked.length; start++) {
    const run = asked.slice(start, start + COPIED_WORDS).join(' ')
    // The spaces around each text keep a run from matching inside a longer word
    if (written.some((text) => text.includes(` ${run} `))) {
      return run
    }
  }
  return undefined
}

/**
 * Splits English text into lowercase words.
 *
 * @param text - Any text.
 * @returns Its words in order, lowercase, with no punctuation.
 */
function wordsOf(text: string): string[] {
  return (text.toLowerCase().match(WORD) ?? []).map((word) =>
    word.replaceAll('’', "'"),
  )
}

/**
 * Tells whether a question is only a name of the entry: its title, its id or one of its other names, whatever the case,
 * spaces and punctuation.
 *
 * A question that is the name is no vague question: it tests that the name is indexed, not that a person without the
 * name finds the thing. The tests call it for each question.
 *
 * @param question - The question.
 * @param names - The entry's title, its id and its other names.
 * @returns Whether the question reads as one of the names.
 *
 * @example
 * ```ts
 * isOnlyAName('Side panel', ['Drawer', 'side-panel']) // => true
 * ```
 */
export function isOnlyAName(
  question: string,
  names: readonly string[],
): boolean {
  const flat = (text: string): string =>
    text.toLowerCase().replaceAll(NOT_LETTER_OR_DIGIT, '')
  return names.some((name) => flat(name) === flat(question))
}

/** A question with the place the search box put its entry. */
interface RankedQuestion extends DevQuestion {
  /** The place of the entry's page in the results, from 1; `undefined` when the results do not hold it. */
  readonly rank: number | undefined
  /** The routes of the first three results. */
  readonly topThree: readonly string[]
}

/**
 * Puts each question next to the place its entry took in the search box's results.
 *
 * @param questions - The questions.
 * @param routeOf - The route of an entry's page, from the entry's id.
 * @param results - For each question, in the same order, the routes the search box ranks, best first.
 * @returns The questions with their ranks.
 *
 * @example
 * ```ts
 * rankQuestions([{ id: 'en-001', language: 'en', question: 'x', entry: 'drawer' }], (id) => `/atlas/${id}`, [['/atlas/alert', '/atlas/drawer']])[0]?.rank
 * // => 2
 * ```
 */
export function rankQuestions(
  questions: readonly DevQuestion[],
  routeOf: (entry: string) => string,
  results: readonly (readonly string[])[],
): RankedQuestion[] {
  return questions.map((question, index) => {
    const routes = results[index] ?? []
    const place = routes.indexOf(routeOf(question.entry))
    return {
      ...question,
      // `indexOf` counts from 0 and answers -1 for a page the results do not hold
      rank: place === -1 ? undefined : place + 1,
      topThree: routes.slice(0, 3),
    }
  })
}

/** How many questions found their entry within a number of places. */
interface Rate {
  readonly found: number
  readonly total: number
}

/**
 * Counts the questions whose entry stands within the first places of the results.
 *
 * @param ranked - The ranked questions.
 * @param places - How many places count: 3 for the goal of `PRODUCT_GOAL.md`.
 * @param language - Only the questions in this language; every question when left out.
 * @returns How many of them found their entry, and how many there are.
 *
 * @example
 * ```ts
 * rateWithin(ranked, 3, 'en') // => { found: 41, total: 60 }
 * ```
 */
export function rateWithin(
  ranked: readonly RankedQuestion[],
  places: number,
  language?: DevQuestion['language'],
): Rate {
  const asked = ranked.filter(
    (question) => language === undefined || question.language === language,
  )
  return {
    found: asked.filter(
      (question) => question.rank !== undefined && question.rank <= places,
    ).length,
    total: asked.length,
  }
}

/**
 * Writes a rate as the line a person reads: the counts and the share.
 *
 * @param label - What the rate is of, such as `all` or `en`.
 * @param rate - The rate.
 * @returns A line like `en    41 of 60  (68.3 %)`.
 */
function rateLine(label: string, rate: Rate): string {
  const share = rate.total === 0 ? 0 : (100 * rate.found) / rate.total
  return `${label.padEnd(12)} ${`${rate.found} of ${rate.total}`.padEnd(10)} (${share.toFixed(1)} %)`
}

/** What {@link formatReport} adds to its report or leaves out. */
interface ReportOptions {
  /**
   * The area of each entry, by the entry's id. With it the report counts the first three by area as well, which shows
   * where the misses are.
   */
  readonly areas?: ReadonlyMap<string, string>
  /**
   * Whether the report lists each miss with its question. A set that is held aside lists none: its questions are
   * never read while tuning, so a report of it holds counts alone. `true` unless given.
   */
  readonly listsMisses?: boolean
  /**
   * The group each question belongs to, by the question's id (the file it is read from). With it the report counts the
   * first three for each group as well, so that a change that helps one kind of question and hurts another shows.
   */
  readonly groups?: ReadonlyMap<string, string>
}

/**
 * Writes one line of the first-three rate for each kind a question can be of (its area, its group), the names in the
 * order they first stand, and for each kind that asks for it a line for each language under it.
 *
 * {@link formatReport} calls it for the report's two lists by kind.
 *
 * @param ranked - The ranked questions.
 * @param kindOf - The kind of a question, or `undefined` for one with none.
 * @param nameWidth - The most characters of a kind's name the line shows.
 * @param withLanguages - Whether each kind has a line for each of its languages under it.
 * @returns The lines, in the order of the kinds.
 *
 * @example
 * ```ts
 * rateLinesBy(ranked, (question) => question.language, 12)[0] // => '  en           1 of 2     (50.0 %)'
 * ```
 */
function rateLinesBy(
  ranked: readonly RankedQuestion[],
  kindOf: (question: RankedQuestion) => string | undefined,
  nameWidth: number,
  withLanguages = false,
): string[] {
  const kinds = [...new Set(ranked.map((question) => kindOf(question) ?? '?'))]
  // A list by area reads in alphabetical order, a list by group in the order of the files
  const named = withLanguages ? kinds : kinds.toSorted()
  return named.flatMap((kind) => {
    const inKind = ranked.filter(
      (question) => (kindOf(question) ?? '?') === kind,
    )
    const languageLines = withLanguages
      ? LANGUAGES.filter((language) =>
          inKind.some((question) => question.language === language),
        ).map(
          (language) =>
            `    ${rateLine(language, rateWithin(inKind, 3, language))}`,
        )
      : []
    return [
      `  ${rateLine(kind.slice(0, nameWidth), rateWithin(inKind, 3))}`,
      ...languageLines,
    ]
  })
}

/**
 * Formats each missed question as two diagnostic lines naming its id, rank, text, expected entry and top three routes.
 *
 * {@link formatReport} and {@link formatNamesReport} both use it so misses render consistently across reports.
 *
 * @param misses - The questions that did not meet their rank threshold.
 * @returns Two formatted lines per miss.
 */
function missLinesOf(misses: readonly RankedQuestion[]): string[] {
  const lines: string[] = []
  // Each miss names the question, its actual rank and the first three routes that outranked it
  for (const miss of misses) {
    lines.push(
      `  ${miss.id} [${miss.rank === undefined ? 'not found' : `place ${miss.rank}`}] ${miss.question}`,
      `      wanted ${miss.entry}; first three: ${miss.topThree.join(', ') || 'none'}`,
    )
  }
  return lines
}

/**
 * Writes the report `pnpm search:dev` prints: the top-three rate for all questions and for each language (the number
 * the goal is about), the top-one and top-twelve rates (what the dialog shows first and in all), the top-three rate
 * for each area when the areas are given, and each miss with the place its entry took and the three routes that stood
 * above it.
 *
 * @param ranked - The ranked questions.
 * @param options - The areas of the entries, and whether to list the misses.
 * @returns The report's text.
 *
 * @example
 * ```ts
 * formatReport(ranked).split('\n')[0] // => 'In the first 3:'
 * ```
 */
export function formatReport(
  ranked: readonly RankedQuestion[],
  options: ReportOptions = {},
): string {
  const { areas, listsMisses = true, groups } = options
  const lines: string[] = []
  // Three windows of the results: the goal's, the one the reader sees first, and all the dialog shows
  for (const places of [3, 1, 12]) {
    lines.push(`In the first ${places}:`)
    lines.push(`  ${rateLine('all', rateWithin(ranked, places))}`)
    // One line for each language beside the line for all of them
    for (const language of LANGUAGES) {
      lines.push(
        `  ${rateLine(language, rateWithin(ranked, places, language))}`,
      )
    }
  }
  // The areas the questions are about, so that a weak area shows
  if (areas !== undefined) {
    lines.push(
      'In the first 3, by area:',
      ...rateLinesBy(ranked, (question) => areas.get(question.entry), 12),
    )
  }
  // The groups the questions come in, so that a group that gains or loses shows apart from the whole
  if (groups !== undefined) {
    lines.push(
      'In the first 3, by group:',
      ...rateLinesBy(ranked, (question) => groups.get(question.id), 24, true),
    )
  }
  const misses = ranked.filter(
    (question) => question.rank === undefined || question.rank > 3,
  )
  lines.push('', `Misses of the first 3 (${misses.length}):`)
  // Each miss says what the reader saw instead, unless the set is held aside
  if (listsMisses) {
    lines.push(...missLinesOf(misses))
  }
  return lines.join('\n')
}

/**
 * Finds the ranked questions whose entry did not take first place (rank 1).
 *
 * `scripts/search/search-dev-set.ts` (`pnpm search:names:check`) calls it on the Japanese names set so CI fails whenever a
 * Japanese name typed alone no longer puts its entry first against the whole built index.
 *
 * @param ranked - The ranked questions from {@link rankQuestions}.
 * @returns Every question whose rank is missing or greater than 1, in input order.
 *
 * @example
 * ```ts
 * namesNotFirst([{ id: 'ja-n001', language: 'ja', question: 'ボタン', entry: 'button', rank: 1, topThree: ['/atlas/components/button'] }])
 * // => []
 * ```
 */
export function namesNotFirst(
  ranked: readonly RankedQuestion[],
): RankedQuestion[] {
  return ranked.filter((question) => question.rank !== 1)
}

/**
 * Formats the report for the Japanese names rank-1 check (`pnpm search:names:check`).
 *
 * `scripts/search/search-dev-set.ts` prints it before exiting with 0 when every name stands at rank 1 or 1 when any does not.
 *
 * @param ranked - The ranked Japanese name questions from {@link rankQuestions}.
 * @returns A single confirmation line when all names rank first, or a failure summary listing each miss.
 *
 * @example
 * ```ts
 * formatNamesReport([{ id: 'ja-n001', language: 'ja', question: 'ボタン', entry: 'button', rank: 1, topThree: ['/atlas/components/button'] }])
 * // => 'All 1 Japanese names put their entry first.'
 * ```
 */
export function formatNamesReport(ranked: readonly RankedQuestion[]): string {
  const misses = namesNotFirst(ranked)
  // A full pass prints one concise confirmation line
  if (misses.length === 0) {
    return `All ${ranked.length} Japanese names put their entry first.`
  }
  return [
    `${ranked.length - misses.length} of ${ranked.length} Japanese names put their entry first (${misses.length} missed):`,
    ...missLinesOf(misses),
  ].join('\n')
}
