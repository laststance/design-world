/**
 * Asks the site's search box the questions of the development set and prints how often the right entry stands in the
 * first three results (the goal of `PRODUCT_GOAL.md` is 95 %), for all questions, for each language and for each area,
 * and each miss.
 *
 * Run it with `pnpm search:dev` after `pnpm build`: it reads the `dist/blume-search.json` that build writes ({@link readBuiltSearch}, which `pnpm search:proof` calls too), builds the
 * index with Blume's own functions (`lib/blume-search.ts`) and ranks each question as a reader's browser does. It
 * changes no file. The questions are in `lib/search-dev-questions.json` (the first set, tuned on),
 * `lib/search-fresh-questions.json` (fresh questions, written from the title and the area of each entry alone, read
 * while tuning), `lib/search-spent-questions.json` (round 3's held half, spent), `lib/search-meaning-questions.json`
 * (round 4's fresh questions read while tuning), `lib/search-round4-spent-questions.json` (round 4's held half, spent),
 * `lib/search-reviewers-questions.json` (what four reviewers typed into the deployed search box),
 * `lib/search-names-questions.json` (the Japanese names of plain parts that a reviewer typed alone),
 * `lib/search-round12-questions.json`, `lib/search-round13-questions.json` and `lib/search-round14-questions.json`
 * (round 14's fresh read half across all 464 entries); their rules are in `lib/search-dev-set.ts`. The report counts
 * each file as a group.
 *
 * It ranks as a reader's browser does once it has fetched the meaning layer: the words' order fused with the entries'
 * closeness in meaning (`dist/search-meaning.bin.gz`, which the build writes). `pnpm search:dev --words` ranks by the
 * words alone, as the dialog does until the layer arrives.
 *
 * `pnpm search:dev --held` asks the held-aside questions of `lib/search-held-questions.json` instead and prints counts
 * alone, with no question and no miss: that set is never read while tuning, and is asked once, at the end of a piece
 * of work, for the number that forecasts a frozen proof.
 *
 * `pnpm search:dev --names-only` (`pnpm search:names:check`, run in CI after Build) asks only the Japanese names of
 * `lib/search-names-questions.json` against the built index and exits 1 if any name does not put its entry at rank 1.
 *
 * `pnpm search:dev --pages-only` (`pnpm search:pages:check`, run in CI after Build) asks the non-entry page questions
 * of `lib/search-pages-questions.json` both with words alone and with the meaning layer, and exits 1 if the meaning
 * layer lowers any non-entry page below its words-only rank or fails to find it.
 *
 * `pnpm search:dev --halves` asks round 8's read questions (the six files read on 2026-12-06, {@link ROUND8_FILES})
 * split as round 8 split them: an entry whose `sha256("round8:<entry id>")` starts with an even byte sends its
 * questions to half A (read and tuned on), an odd one to half B (only scored). It prints counts alone, for each half
 * and each language, so that a change of the ranking is judged by round 8's bar: B up by 9 or more and no language of
 * B lower (`CLAUDE.md`, search round 8). With `--words` the words alone rank.
 *
 * `pnpm search:dev --prefixes` types the first letters of each entry title's first word (of four letters or more: its
 * first five letters, or all but its last), the way a reader types a name on the way to it, and counts how often the
 * entry stands first and how often a page that is no entry does. The set is made from the catalog, never from a
 * question file, so it judges a change made for names typed in part (search round 15). With `--words` the words alone
 * rank.
 *
 * `pnpm search:dev --system-names` types each name a design system gives an entry ("Snackbar", "Flag", "Blankslate":
 * {@link systemNameQueries}), and counts how often the entry stands first and in the first three, for every name and
 * for the names the entry does not go by already, and how often a page that is no entry stands first. The set is made
 * from the catalog and the inventory, never from a question file, so it judges a change made for the systems' names
 * (search round 16, #828). It prints counts and the ids of the entries missed, never a name. With `--words` the words
 * alone rank.
 *
 * It exits with 1 when the first-three rate of all questions is under 95 %, so that a run can serve as a gate once the
 * ranking reaches it.
 */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

import { readBuiltSearch, searchRoutes } from '../../lib/blume-search.ts'
import { entryById, loadCatalog } from '../../lib/catalog.ts'
import { readInventory } from '../../lib/inventory.ts'
import {
  DEVELOPMENT_QUESTION_FILES,
  formatNamesReport,
  formatReport,
  NAMES_QUESTION_FILE,
  namesNotFirst,
  parseDevQuestions,
  rankQuestions,
  rateWithin,
} from '../../lib/search-dev-set.ts'
import {
  formatPagesReport,
  loweredPageQuestions,
  PAGES_QUESTION_FILE,
  parsePageQuestions,
} from '../../lib/search-pages-set.ts'
import { systemNameQueries } from '../../lib/system-names.ts'

/** The share of questions, in percent, that must find their entry in the first three results. */
const GOAL_PERCENT = 95

/** The file of the questions held aside: the last of the development files. */
const HELD_FILE = 'lib/search-held-questions.json'

/** The files of the questions read while tuning: each is a group of the report. */
const TUNED_FILES = DEVELOPMENT_QUESTION_FILES.filter(
  (file) => file !== HELD_FILE,
)

/**
 * The files of round 8's read questions: the six sets read while tuning on 2026-12-06 (round 4's held half, round 12's,
 * round 13's and round 14's sets came after, or were held then).
 */
const ROUND8_FILES = [
  'lib/search-dev-questions.json',
  'lib/search-fresh-questions.json',
  'lib/search-spent-questions.json',
  'lib/search-meaning-questions.json',
  'lib/search-reviewers-questions.json',
  NAMES_QUESTION_FILE,
]

/**
 * Tells which of round 8's halves an entry's questions fall in: A (read and tuned on) when the first byte of
 * `sha256("round8:<entry id>")` is even, B (only scored) when it is odd.
 *
 * @param entry - The id of the entry a question is about.
 * @returns Whether the entry's questions are in half A.
 *
 * @example
 * ```ts
 * isRound8HalfA('drawer') // => false: the drawer's questions are in half B
 * ```
 */
function isRound8HalfA(entry: string): boolean {
  const [firstByte = 0] = createHash('sha256')
    .update(`round8:${entry}`)
    .digest()
  return firstByte % 2 === 0
}

const isHeld = process.argv.includes('--held')
const isNamesOnly = process.argv.includes('--names-only')
const isPagesOnly = process.argv.includes('--pages-only')
const isHalves = process.argv.includes('--halves')
const isPrefixes = process.argv.includes('--prefixes')
const isSystemNames = process.argv.includes('--system-names')
// The words alone, as the dialog ranks until the meaning layer has been fetched; otherwise the layer is read from the build
const wordsOnly = process.argv.includes('--words') && !isPagesOnly
// The index and the meaning layer's file of the build, read as `pnpm search:proof` reads them
const built = (() => {
  try {
    return readBuiltSearch(
      process.cwd(),
      wordsOnly ? 'words' : 'words and meaning',
    )
  } catch (error) {
    // Without a build there is nothing to ask
    console.error(error instanceof Error ? error.message : String(error))
    return process.exit(2)
  }
})()
// Non-entry page check: compare words-only vs words-and-meaning on every kind of non-entry page (#353)
if (isPagesOnly) {
  const pageQuestions = parsePageQuestions(
    JSON.parse(readFileSync(PAGES_QUESTION_FILE, 'utf8')),
  )
  const queries = pageQuestions.map((question) => question.question)
  const wordsResults = await searchRoutes(built.documents, queries)
  const meaningResults = await searchRoutes(
    built.documents,
    queries,
    built.meaning,
    built.japanese,
  )
  console.log(formatPagesReport(pageQuestions, wordsResults, meaningResults))
  process.exit(
    loweredPageQuestions(pageQuestions, wordsResults, meaningResults).length ===
      0
      ? 0
      : 1,
  )
}
const catalog = loadCatalog()
// The pages of the entries: the sets made from the catalog count a page that is no entry apart
const entryAddresses = new Set<string>(
  catalog.entries.map(({ address }) => address),
)
/**
 * Ranks what a reader types with the words and the meaning layer, as a reader's browser does: the sets made from the
 * catalog ask it.
 *
 * @param typed - What is typed, one query each.
 * @returns The addresses each query lists, best first.
 */
const rankTyped = async (typed: readonly string[]): Promise<string[][]> =>
  searchRoutes(built.documents, typed, built.meaning, built.japanese)
// The names typed in part: a set made from the entries' titles, counted alone
if (isPrefixes) {
  const asked = catalog.entries.flatMap((entry) => {
    const [firstWord = ''] = entry.title.toLowerCase().split(/[^a-z]+/u)
    // A word of three letters or fewer is a name typed whole as soon as it is typed in part
    return firstWord.length >= 4
      ? [
          {
            address: entry.address,
            typed: firstWord.slice(0, Math.min(5, firstWord.length - 1)),
          },
        ]
      : []
  })
  const results = await rankTyped(asked.map(({ typed }) => typed))
  const firsts = results.map(([first]) => first)
  const entryFirst = firsts.filter(
    (first, index) => first === asked[index]?.address,
  ).length
  const pageFirst = firsts.filter(
    (first) => first !== undefined && !entryAddresses.has(first),
  ).length
  console.log(
    `${asked.length} first-word prefixes of the entries' titles: the entry first ${entryFirst}, a page that is no entry first ${pageFirst}`,
  )
  process.exit(0)
}
// The design systems' names of the entries: a set made from the catalog and the inventory, counted alone
if (isSystemNames) {
  const { queries, namesOfTwoEntries } = systemNameQueries(
    catalog,
    readInventory().rows,
  )
  const results = await rankTyped(queries.map(({ typed }) => typed))
  const asked = queries.map((query, index) => ({
    ...query,
    found: results[index] ?? [],
  }))
  // The counts of one part of the set: first, first three, a page that is no entry first, and the entries missed
  for (const [label, part] of [
    ['every name', asked],
    [
      'names the entry does not go by already',
      asked.filter(({ isNameOfEntry }) => !isNameOfEntry),
    ],
  ] as const) {
    const missed = part.filter(
      ({ address, found }) => !found.slice(0, 3).includes(address),
    )
    console.log(
      `${label}: ${part.length}, the entry first ${part.filter(({ address, found }) => found[0] === address).length}, in the first three ${part.length - missed.length}, a page that is no entry first ${part.filter(({ found: [first] }) => first !== undefined && !entryAddresses.has(first)).length}; missed: ${missed.map(({ address }) => address.split('/').at(-1)).join(', ') || 'none'}`,
    )
  }
  console.log(
    `${namesOfTwoEntries} names left out: each leads to two entries, by two systems`,
  )
  process.exit(0)
}
const selectedFiles = isNamesOnly
  ? [NAMES_QUESTION_FILE]
  : isHeld
    ? [HELD_FILE]
    : isHalves
      ? ROUND8_FILES
      : TUNED_FILES
const questionsOfFile = selectedFiles.map((file) => ({
  // The group of a question is the file it comes from, without its folder and its ending
  group: file.replace(/^lib\/search-|-questions\.json$/gu, ''),
  questions: parseDevQuestions(JSON.parse(readFileSync(file, 'utf8'))),
}))
const questions = questionsOfFile.flatMap(({ questions: asked }) => asked)
const groups = new Map(
  questionsOfFile.flatMap(({ group, questions: asked }) =>
    asked.map((question) => [question.id, group] as const),
  ),
)
const results = await searchRoutes(
  built.documents,
  questions.map((question) => question.question),
  built.meaning,
  built.japanese,
)
const ranked = rankQuestions(
  questions,
  (id) => {
    const entry = entryById(catalog, id)
    // A question about an entry that does not exist can never be met
    if (entry === undefined) {
      throw new Error(
        `The question names the entry "${id}", which does not exist.`,
      )
    }
    return entry.address
  },
  results,
)
// The Japanese names check requires every single name to put its entry at rank 1
if (isNamesOnly) {
  console.log(formatNamesReport(ranked))
  process.exit(namesNotFirst(ranked).length === 0 ? 0 : 1)
}
// Round 8's two halves are a measure, not a gate: counts alone, A then B, and no miss
if (isHalves) {
  // One block of counts for each half
  for (const [half, isA] of [
    ['A (read, tuned on)', true],
    ['B (only scored)', false],
  ] as const) {
    const inHalf = ranked.filter(
      (question) => isRound8HalfA(question.entry) === isA,
    )
    console.log(`${half}\n${formatReport(inHalf, { listsMisses: false })}\n`)
  }
  process.exit(0)
}
const areas = new Map(catalog.entries.map((entry) => [entry.id, entry.area]))

console.log(
  formatReport(ranked, {
    areas,
    listsMisses: !isHeld,
    groups: isHeld ? undefined : groups,
  }),
)
const { found, total } = rateWithin(ranked, 3)
process.exit((100 * found) / total >= GOAL_PERCENT ? 0 : 1)
