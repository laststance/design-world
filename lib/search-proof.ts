import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { z } from 'zod'

import type { Entry } from './catalog.ts'
import { ENTRY_ID } from './schemas.ts'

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

/** What the questions of the file come to once each is held against the entries on the site. */
interface QuestionSplit {
  /** The questions of entries that are on the site: these are asked of the search. */
  readonly active: readonly SearchQuestion[]
  /** The questions of entries that are not on the site yet (a batch still in a pull request): these wait. */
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
 * ({@link textsOfEntry}).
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
 * isOnlyAName({ entry: 'drawer', language: 'en', text: 'Side panel' }, ['side panel']) // => true
 * ```
 */
export function isOnlyAName(
  question: SearchQuestion,
  names: readonly string[],
): boolean {
  const asked = wordsOf(question.text).join(' ')
  return names.some((name) => wordsOf(name).join(' ') === asked)
}

/**
 * Lists the texts of an entry that a question must not copy: its name, its other names, the phrases people describe it
 * with in both languages, its definition, what it is used for and its checks.
 *
 * @param entry - The entry.
 * @returns The texts, one for each name, phrase, sentence and check.
 *
 * @example
 * ```ts
 * textsOfEntry(drawer)[0] // => 'Drawer'
 * ```
 */
export function textsOfEntry(
  entry: Pick<
    Entry,
    | 'title'
    | 'otherNames'
    | 'describedAs'
    | 'describedAsJa'
    | 'definition'
    | 'usedFor'
    | 'checks'
  >,
): string[] {
  return [
    entry.title,
    ...entry.otherNames,
    ...entry.describedAs,
    ...entry.describedAsJa,
    entry.definition,
    entry.usedFor,
    ...entry.checks,
  ]
}
