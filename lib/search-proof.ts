import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { z } from 'zod'

import type { Entry, Variant } from './catalog.ts'
import { ENTRY_ID } from './schemas.ts'
import { textsOfEntry as developmentTextsOfEntry } from './search-dev-set.ts'
import { RANKINGS, type Ranking } from './search-ranking.ts'

/**
 * The file the search proof's questions are kept in, from the project's root. It is data, written by hand and read by
 * {@link readQuestions} alone (`PRODUCT_GOAL.md`, "Proof"): what a person who has seen a thing but does not know its
 * name would type into the site's search.
 */
const QUESTIONS_FILE = 'lib/search-questions.json'

/** The languages a question is written in: English and Japanese, which the goal asks for in halves. */
const QUESTION_LANGUAGES = ['en', 'ja'] as const

/**
 * How many words in a row an English question may share with its entry's text before it counts as copied: the goal's
 * question is one that "does not copy the entry's sentence".
 */
const COPIED_WORDS = 4

/** How many characters in a row a Japanese question may share with its entry's text before it counts as copied. */
const COPIED_CHARACTERS = 8

/** One question: what a reader types, and the entry that must come back. */
const QUESTION = z.strictObject({
  /** The id of the entry the question is about: its file name. The entry need not be on the site yet. */
  entry: ENTRY_ID,
  language: z.enum(QUESTION_LANGUAGES),
  /** The words typed into the search field. */
  text: z
    .string()
    .trim()
    .min(1)
    .regex(/^[^\r\n]+$/u, { error: 'Keep a question to one line.' }),
})

/** A question of the search proof. */
export type SearchQuestion = z.infer<typeof QUESTION>

/** The question file: a list, in which an entry has at most one question for each language. */
const QUESTION_LIST = z.array(QUESTION).superRefine((questions, context) => {
  const seen = new Set<string>()
  // Each question is looked at once, to find the second question an entry has in a language
  for (const [index, question] of questions.entries()) {
    const key = `${question.entry}:${question.language}`
    // A second question for the same entry in the same language adds no entry to the sample
    if (seen.has(key)) {
      context.addIssue({
        code: 'custom',
        message: `${question.entry} has a second question in language ${question.language}.`,
        path: [index],
      })
    }
    seen.add(key)
  }
})

/**
 * Checks the text of a question file against its schema and hands the questions out.
 *
 * {@link readQuestions} calls it, and so do the tests that hand it a wrong file.
 *
 * @param text - The file's text: JSON.
 * @returns The questions, in the order of the file.
 * @throws When the text is no JSON, or a question has an unknown key, an unknown language, an empty text or an id that
 * is no entry id, or an entry has two questions in a language: the error names each problem with its place.
 *
 * @example
 * ```ts
 * parseQuestions('[{"entry":"badge","language":"en","text":"the little red number on an app icon"}]')[0]?.entry
 * // => 'badge'
 * ```
 */
export function parseQuestions(text: string): SearchQuestion[] {
  const parsed = QUESTION_LIST.safeParse(JSON.parse(text))
  // A wrong file fails at once, with every problem named by its place
  if (!parsed.success) {
    throw new Error(
      `${QUESTIONS_FILE} is wrong:\n${parsed.error.issues
        .map((issue) => `- ${issue.path.join('.')}: ${issue.message}`)
        .join('\n')}`,
    )
  }
  return parsed.data
}

/**
 * Reads the question file.
 *
 * The unit tests, the script that ranks the questions and the specs call it; nothing else reads the file.
 *
 * The questions are frozen: `lib/search-proof.test.ts` holds the SHA-256 of the file's questions
 * ({@link questionsHashOf}: entry, language and words, in the order of the file), and `lib/search-results.json` records
 * the hash it was ranked from. A question reworded, added, removed or moved fails the two until the hash is changed on
 * purpose, and changing it takes two things in the same pull request: a new measure (`pnpm search:proof`, whose count
 * is the proof's, ranked once for the new questions and never tuned against), and the reason for the change written in
 * the pull request, with the ids of the questions it touches. Whoever changes the hash has not read the questions
 * while an entry's phrases or the search were tuned, and never writes a question's words into an entry.
 *
 * @param projectRoot - The project's folder; the working directory unless given.
 * @returns The questions, in the order of the file.
 * @throws When the file is wrong ({@link parseQuestions}) or missing.
 *
 * @example
 * ```ts
 * readQuestions().length // => 75
 * ```
 */
export function readQuestions(
  projectRoot: string = process.cwd(),
): SearchQuestion[] {
  return parseQuestions(readFileSync(join(projectRoot, QUESTIONS_FILE), 'utf8'))
}

/**
 * Hashes the questions as they are frozen: the SHA-256 of their entry, language and words, in the order of the file, as
 * JSON, so that a question reworded, added, removed or moved changes it and nothing else does.
 *
 * `lib/search-proof.test.ts` holds the hash of the frozen file, `scripts/search/search-proof.ts` records it in the results,
 * and the check that ranks again compares the two. What a change of the hash requires is written at
 * {@link readQuestions}.
 *
 * @param questions - The questions of the file, in its order.
 * @returns The hash, as 64 hexadecimal digits.
 *
 * @example
 * ```ts
 * questionsHashOf(readQuestions()) // => 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
 * ```
 */
export function questionsHashOf(questions: readonly SearchQuestion[]): string {
  return createHash('sha256')
    .update(
      JSON.stringify(
        questions.map(({ entry, language, text }) => ({
          entry,
          language,
          text,
        })),
      ),
    )
    .digest('hex')
}

/** What the questions of the file come to once each is held against the entries on the site. */
interface QuestionSplit {
  /** The questions of entries that are on the site: these are asked of the search. */
  readonly active: readonly SearchQuestion[]
  /**
   * The questions of entries that are not on the site yet (a batch still in a pull request): these wait. A question of
   * an entry the site retired would wait for ever, so `lib/search-proof.test.ts` fails on one.
   */
  readonly pending: readonly SearchQuestion[]
}

/**
 * Sorts the questions into those the proof asks now and those that wait for their entry. A question turns active the
 * moment its entry is on the site, so that a batch of entries can bring its questions in the same pull request, or
 * come after them, without the proof failing for a missing entry on one side or a missing question on the other.
 *
 * @param questions - The questions of the file.
 * @param liveEntryIds - The ids of the entries on the site.
 * @returns The active and the pending questions, each in the order of the file.
 *
 * @example
 * ```ts
 * splitByLiveness(questions, new Set(['badge'])).pending.map((question) => question.entry) // => ['avatar']
 * ```
 */
export function splitByLiveness(
  questions: readonly SearchQuestion[],
  liveEntryIds: ReadonlySet<string>,
): QuestionSplit {
  return {
    active: questions.filter((question) => liveEntryIds.has(question.entry)),
    pending: questions.filter((question) => !liveEntryIds.has(question.entry)),
  }
}

/**
 * Says how many questions the proof needs: one for every three entries on the site, rounded up (`PRODUCT_GOAL.md`,
 * "Proof").
 *
 * @param liveEntries - How many entries are on the site.
 * @returns The least number of active questions.
 *
 * @example
 * ```ts
 * requiredQuestionCount(87) // => 29
 * requiredQuestionCount(88) // => 30
 * ```
 */
export function requiredQuestionCount(liveEntries: number): number {
  return Math.ceil(liveEntries / 3)
}

/**
 * Says how far the questions are from half in English and half in Japanese.
 *
 * @param questions - The questions to count.
 * @returns How many more questions one language has than the other: 0 for a half and a half, 1 for an odd count.
 *
 * @example
 * ```ts
 * languageGap([{ entry: 'badge', language: 'en', text: 'the little red number on an app icon' }]) // => 1
 * ```
 */
export function languageGap(questions: readonly SearchQuestion[]): number {
  const english = questions.filter(({ language }) => language === 'en').length
  return Math.abs(english - (questions.length - english))
}

/**
 * Writes a text as the copy check compares it: composed by NFKC (so a wide letter and a plain one are the same), in
 * small letters, with every run of other signs between two words as one space.
 *
 * @param text - A question or a text of an entry.
 * @returns The text's words, in order.
 *
 * @example
 * ```ts
 * wordsOf('Pop-up: a Box!') // => ['pop', 'up', 'a', 'box']
 * ```
 */
export function wordsOf(text: string): string[] {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== '')
}

/**
 * Writes a text as the copy check compares Japanese: composed by NFKC, in small letters, and with every sign and
 * space taken out, since Japanese puts none between words and a copied phrase may be broken at another place.
 *
 * @param text - A question or a text of an entry.
 * @returns The text's letters and digits, joined.
 *
 * @example
 * ```ts
 * charactersOf('画面の端から、出てくる パネル') // => '画面の端から出てくるパネル'
 * ```
 */
export function charactersOf(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N}]+/gu, '')
}

/**
 * Lists every run of `length` words in a row, each as a string, so that a run is found by lookup.
 *
 * @param words - The words of a text.
 * @param length - How many words a run holds.
 * @returns The runs, in order; none when the text is shorter than a run.
 */
function wordRuns(words: readonly string[], length: number): string[] {
  const runs: string[] = []
  // Each place a run can start, until fewer than `length` words are left
  for (let start = 0; start + length <= words.length; start += 1) {
    runs.push(words.slice(start, start + length).join(' '))
  }
  return runs
}

/**
 * Finds the first run of words (English) or characters (Japanese) that a question shares with one of the texts it was
 * written about, which makes it a copy of them and no description of its own. The limit is {@link COPIED_WORDS} words
 * for an English question and {@link COPIED_CHARACTERS} characters for a Japanese one, whatever the case and the signs.
 *
 * The unit test of the question file calls it for each question against the texts of its entry
 * ({@link textsNotToCopy}).
 *
 * @param question - The question.
 * @param texts - The texts to hold it against.
 * @returns The shared run as the question writes it after {@link wordsOf} or {@link charactersOf}, or `undefined` when
 * the question shares none.
 *
 * @example
 * ```ts
 * sharedRun({ entry: 'drawer', language: 'en', text: 'a panel anchored to an edge' }, ['A drawer is a panel anchored to an edge of the screen.'])
 * // => 'a panel anchored to'
 * ```
 */
export function sharedRun(
  question: SearchQuestion,
  texts: readonly string[],
): string | undefined {
  // A Japanese question is cut into runs of characters; an English one into runs of words
  if (question.language === 'ja') {
    const characters = [...charactersOf(question.text)]
    // Each place a run of characters can start in the question
    for (
      let start = 0;
      start + COPIED_CHARACTERS <= characters.length;
      start += 1
    ) {
      const run = characters.slice(start, start + COPIED_CHARACTERS).join('')
      // The first run that one of the texts also holds is the copy
      if (texts.some((text) => charactersOf(text).includes(run))) {
        return run
      }
    }
    return undefined
  }
  const textRuns = new Set(
    texts.flatMap((text) => wordRuns(wordsOf(text), COPIED_WORDS)),
  )
  return wordRuns(wordsOf(question.text), COPIED_WORDS).find((run) =>
    textRuns.has(run),
  )
}

/**
 * Says whether a question is no more than a name: the name of an entry or one of its other names, which a person who
 * does not know the name would not type.
 *
 * @param question - The question.
 * @param names - The names to hold it against: the titles and the other names of the entries.
 * @returns `true` when the question's words are a name's words, whatever the case and the signs.
 *
 * @example
 * ```ts
 * isQuestionOnlyAName({ entry: 'drawer', language: 'en', text: 'Side panel' }, ['side panel']) // => true
 * ```
 */
export function isQuestionOnlyAName(
  question: SearchQuestion,
  names: readonly string[],
): boolean {
  const asked = wordsOf(question.text).join(' ')
  return names.some((name) => wordsOf(name).join(' ') === asked)
}

/**
 * Lists the texts of an entry that a question must not copy: everything the development sets' copy check holds a
 * question against ({@link developmentTextsOfEntry}: the entry's name, definition, other names, both kinds of phrase,
 * Used for, checks, what it is not the same as, the titles of its sources and what to look for in each, and its
 * variants' titles and the reason each is kept) and the Japanese names that Japanese pages write for it.
 *
 * @param entry - The entry.
 * @param variants - The entry's variants, as the entry's page shows them.
 * @returns The texts, one for each name, phrase, sentence, check, source and variant line.
 *
 * @example
 * ```ts
 * textsNotToCopy(drawer, shownVariantsOf(catalog, drawer))[0] // => 'Drawer'
 * ```
 */
export function textsNotToCopy(
  entry: Parameters<typeof developmentTextsOfEntry>[0] & Pick<Entry, 'namesJa'>,
  variants: readonly Pick<Variant, 'title' | 'keptBecause'>[],
): string[] {
  return [
    ...developmentTextsOfEntry(entry, variants),
    ...entry.namesJa.map(({ name }) => name),
  ]
}

/**
 * The file the proof's results are kept in, from the project's root: for each active question the rank of the entry it
 * asks for and the three pages the search put first, and the totals. `pnpm search:proof` writes it, and
 * {@link readProof} reads it.
 */
export const PROOF_FILE = 'lib/search-results.json'

/** How far up the search's list the right entry must stand to count as found: the first three (`PRODUCT_GOAL.md`). */
const TOP_RANKS = 3

/** The share of the active questions whose entry must be among the first {@link TOP_RANKS}: 95 in 100. */
const REQUIRED_HIT_PERCENT = 95

/** The results of one question. */
const QUESTION_RESULT = z.strictObject({
  entry: ENTRY_ID,
  language: z.enum(QUESTION_LANGUAGES),
  /** The route of the entry's page, which is what the search gives for a hit. */
  address: z.string(),
  /** The place of the entry's page in the search's list, from 1; none when the page is not among the ranked matches. */
  rank: z.number().int().positive().nullable(),
  /** The routes of the first three pages of the list. */
  top3: z.array(z.string()).max(TOP_RANKS),
  /** Whether the entry is among the first three. */
  hit: z.boolean(),
})

/** How many questions of a group there are, how many found their entry in the first three, and the share. */
const GROUP_TOTALS = z.strictObject({
  active: z.number().int().nonnegative(),
  hits: z.number().int().nonnegative(),
  hitRate: z.number().min(0).max(1),
})

/** The proof file. */
const SEARCH_PROOF = z.strictObject({
  topRanks: z.literal(TOP_RANKS),
  requiredHitPercent: z.literal(REQUIRED_HIT_PERCENT),
  /** How the questions were ranked: the proof counts for the box only when it was ranked as the box ranks. */
  ranking: z.enum(RANKINGS),
  /** The SHA-256 of the frozen questions that were ranked ({@link questionsHashOf}): the results hold no word of them. */
  questionsSha256: z.string().regex(/^[0-9a-f]{64}$/u),
  totals: z.strictObject({
    /** The entries on the site when the questions were asked. */
    liveEntries: z.number().int().nonnegative(),
    /** The pages of the site's search index, which the questions were asked of. */
    indexedPages: z.number().int().nonnegative(),
    /** The questions of entries that were not on the site: they were not asked. */
    pending: z.number().int().nonnegative(),
    all: GROUP_TOTALS,
    english: GROUP_TOTALS,
    japanese: GROUP_TOTALS,
  }),
  questions: z.array(QUESTION_RESULT),
})

/** What the search proof found out: the rank of each question's entry, and the totals. */
type SearchProof = z.infer<typeof SEARCH_PROOF>

/** The results of one active question. */
type QuestionResult = z.infer<typeof QUESTION_RESULT>

/**
 * Counts a group of results.
 *
 * @param results - The results of the group's questions.
 * @returns How many there are, how many are hits, and the share of hits to four places.
 */
function totalsOf(results: readonly QuestionResult[]): {
  active: number
  hits: number
  hitRate: number
} {
  const hits = results.filter(({ hit }) => hit).length
  return {
    active: results.length,
    hits,
    // A group with no question has no share to miss
    hitRate:
      results.length === 0
        ? 1
        : Math.round((hits / results.length) * 10_000) / 10_000,
  }
}

/**
 * Turns what the search answered into the proof: the rank of each question's entry, the first three pages, and the
 * totals of all the questions and of each language.
 *
 * `scripts/search/search-proof.ts` calls it with the routes {@link searchRoutes} (`lib/blume-search.ts`) gives for the
 * questions; tests call it with routes written by hand.
 *
 * @param options.questionsSha256 - The hash of the question file that was ranked ({@link questionsHashOf}).
 * @param options.ranking - How the search ranked the questions ({@link readBuiltSearch} says).
 * @param options.liveEntries - How many entries are on the site.
 * @param options.indexedPages - How many pages the search index holds.
 * @param options.pending - How many questions wait for their entry.
 * @param options.questions - The active questions, in the order of the file.
 * @param options.addressOf - The route of each live entry's page, by the entry's id.
 * @param options.routesOf - For each question, in the same order, the routes the search ranked, best first.
 * @returns The proof.
 * @throws When a question's entry has no address, or the questions and the answers are not as many.
 *
 * @example
 * ```ts
 * proofOf({ questionsSha256: hash, ranking: 'words and meaning', liveEntries: 1, indexedPages: 2, pending: 0, questions: [badgeQuestion], addressOf: new Map([['badge', '/atlas/components/badge']]), routesOf: [['/atlas/components/badge']] }).totals.hitRate
 * // => 1
 * ```
 */
export function proofOf(options: {
  readonly questionsSha256: string
  readonly ranking: Ranking
  readonly liveEntries: number
  readonly indexedPages: number
  readonly pending: number
  readonly questions: readonly SearchQuestion[]
  readonly addressOf: ReadonlyMap<string, string>
  readonly routesOf: readonly (readonly string[])[]
}): SearchProof {
  const {
    questionsSha256,
    ranking,
    liveEntries,
    indexedPages,
    pending,
    questions,
    addressOf,
    routesOf,
  } = options
  // One answer for each question, or a result would be paired with the wrong question
  if (routesOf.length !== questions.length) {
    throw new Error(
      `${questions.length} questions were asked and ${routesOf.length} answers came back.`,
    )
  }
  const results = questions.map((question, index): QuestionResult => {
    const address = addressOf.get(question.entry)
    // An active question's entry is on the site, which gives it an address
    if (address === undefined) {
      throw new Error(`The entry ${question.entry} has no address.`)
    }
    const routes = routesOf[index] ?? []
    const position = routes.indexOf(address)
    const rank = position === -1 ? null : position + 1
    return {
      entry: question.entry,
      language: question.language,
      address,
      rank,
      top3: routes.slice(0, TOP_RANKS),
      hit: rank !== null && rank <= TOP_RANKS,
    }
  })
  return {
    topRanks: TOP_RANKS,
    requiredHitPercent: REQUIRED_HIT_PERCENT,
    ranking,
    questionsSha256,
    totals: {
      liveEntries,
      indexedPages,
      pending,
      all: totalsOf(results),
      english: totalsOf(results.filter(({ language }) => language === 'en')),
      japanese: totalsOf(results.filter(({ language }) => language === 'ja')),
    },
    questions: results,
  }
}

/**
 * Lists how a fresh proof differs from the committed one, as lines of ids, ranks and counts, and never a word of a
 * question: the ranking of each question by its entry and language, the totals, the ranking used and the hash of the
 * questions.
 *
 * `scripts/search/search-proof.ts --check` (the "Search proof" check of a pull request) fails on any line, so that a change of
 * an entry or of the search that moves a rank cannot leave the committed results behind.
 *
 * @param committed - The proof in `lib/search-results.json`.
 * @param fresh - The proof that the build's search gives now.
 * @returns One line for each difference; none when the two are the same.
 *
 * @example
 * ```ts
 * differencesOf(proof, proof) // => []
 * ```
 */
export function differencesOf(
  committed: SearchProof,
  fresh: SearchProof,
): string[] {
  const lines: string[] = []
  // The scalars of the two proofs, each named by its place
  const scalars = (proof: SearchProof): Record<string, string | number> => ({
    ranking: proof.ranking,
    questionsSha256: proof.questionsSha256,
    'totals.liveEntries': proof.totals.liveEntries,
    'totals.indexedPages': proof.totals.indexedPages,
    'totals.pending': proof.totals.pending,
    'totals.all.hits': proof.totals.all.hits,
    'totals.all.active': proof.totals.all.active,
    'totals.english.hits': proof.totals.english.hits,
    'totals.japanese.hits': proof.totals.japanese.hits,
  })
  const before = scalars(committed)
  const after = scalars(fresh)
  // Each scalar that moved
  for (const [place, value] of Object.entries(after)) {
    // A scalar that is the same says nothing
    if (before[place] !== value) {
      lines.push(`${place}: ${before[place]} -> ${value}`)
    }
  }
  const key = (result: QuestionResult): string =>
    `${result.entry}:${result.language}`
  const committedBy = new Map(committed.questions.map((r) => [key(r), r]))
  const freshBy = new Map(fresh.questions.map((r) => [key(r), r]))
  // Each question the fresh proof holds is held against the committed one
  for (const [name, result] of freshBy) {
    const was = committedBy.get(name)
    // A question that the committed proof lacks is an addition
    if (was === undefined) {
      lines.push(`${name}: not in the committed results`)
    } else if (
      was.rank !== result.rank ||
      was.address !== result.address ||
      was.top3.join(' ') !== result.top3.join(' ')
    ) {
      lines.push(
        `${name}: rank ${was.rank ?? 'none'} -> ${result.rank ?? 'none'}, first ${was.top3.join(', ') || 'nothing'} -> ${result.top3.join(', ') || 'nothing'}`,
      )
    }
  }
  // Each question the committed proof holds that the fresh one lacks is a removal
  for (const name of committedBy.keys()) {
    // A question the fresh ranking does not hold
    if (!freshBy.has(name)) {
      lines.push(`${name}: not in the fresh ranking`)
    }
  }
  return lines
}

/**
 * Says whether the search found the entries well enough: at least 95 in 100 of the active questions have their entry
 * among the first three pages.
 *
 * The unit test of the proof file and `scripts/search/search-proof.ts` ask it; integers are compared, so that no rounding
 * decides a close case.
 *
 * @param proof - The proof.
 * @returns `true` when the hits are at least 95 in 100 of the questions.
 *
 * @example
 * ```ts
 * proofPasses(proof) // => true
 * ```
 */
export function proofPasses(proof: SearchProof): boolean {
  return (
    proof.totals.all.hits * 100 >=
    proof.totals.all.active * REQUIRED_HIT_PERCENT
  )
}

/**
 * Checks the text of a proof file against its schema and hands the proof out.
 *
 * @param text - The file's text: JSON.
 * @returns The proof.
 * @throws When the text is no JSON or a key is wrong: the error names each problem with its place.
 *
 * @example
 * ```ts
 * parseProof(text).totals.all.active // => 45
 * ```
 */
export function parseProof(text: string): SearchProof {
  const parsed = SEARCH_PROOF.safeParse(JSON.parse(text))
  // A wrong file fails at once, with every problem named by its place
  if (!parsed.success) {
    throw new Error(
      `${PROOF_FILE} is wrong:\n${parsed.error.issues
        .map((issue) => `- ${issue.path.join('.')}: ${issue.message}`)
        .join('\n')}`,
    )
  }
  return parsed.data
}

/**
 * Reads the proof file that `pnpm search:proof` wrote.
 *
 * The unit test of the proof and the spec that holds the proof against the search box call it.
 *
 * @param projectRoot - The project's folder; the working directory unless given.
 * @returns The proof.
 * @throws When the file is wrong ({@link parseProof}) or missing.
 *
 * @example
 * ```ts
 * readProof().questions[0]?.rank // => 1
 * ```
 */
export function readProof(projectRoot: string = process.cwd()): SearchProof {
  return parseProof(readFileSync(join(projectRoot, PROOF_FILE), 'utf8'))
}
