import {
  englishWordsOfJapanese,
  foldPlural,
  foldSpelling,
  japaneseNameOf,
  STOP_WORDS,
} from './blume-search.ts'
import type { Entry, Variant } from './catalog.ts'
import { AREA_LABELS } from './schemas.ts'
import {
  charactersOf,
  isQuestionOnlyAName,
  sharedRun,
  textsNotToCopy,
  wordsOf,
  type SearchQuestion,
} from './search-proof.ts'

/**
 * The rules by which a proof question is flagged, in the order they are tried: a question that two rules flag carries
 * the first. Each says why the question is no description of a thing whose name is unknown.
 */
type FlagRule =
  | 'is-only-a-name'
  | 'holds-a-name'
  | 'holds-a-japanese-name'
  | 'holds-a-name-by-the-vocabulary'
  | 'copies-a-run'

/** A flagged question as it is written to the file the replacement writer is briefed from: ids and a rule, no word. */
interface FlaggedQuestion {
  readonly entryId: string
  readonly language: SearchQuestion['language']
  readonly rule: FlagRule
}

/** What the rules need of an entry: its names, and the texts a question must not copy. */
type GuardedEntry = Pick<
  Entry,
  | 'id'
  | 'title'
  | 'otherNames'
  | 'namesJa'
  | 'describedAs'
  | 'describedAsJa'
  | 'definition'
  | 'usedFor'
  | 'checks'
  | 'notTheSameAs'
  | 'read'
  | 'see'
>

/** An entry's variants, as far as the copy check reads them. */
type GuardedVariants = readonly Pick<Variant, 'title' | 'keptBecause'>[]

/**
 * The shortest Japanese name, in characters after the fold, that a question holds as a name. A name of one character
 * ("枠") stands inside a hundred other words, and a rule that flags them all flags what is no name held.
 */
const SHORTEST_JAPANESE_NAME = 2

/** The share of the shorter question's words (or character pairs) that the other holds, from which two are a near-repeat. */
const OVERLAP_LIMIT = 0.6

/** The fewest content words an English question must have for its overlap to count: two words in common are a topic. */
const FEWEST_CONTENT_WORDS = 3

/** The fewest character pairs a Japanese question must have for its overlap to count. */
const FEWEST_CHARACTER_PAIRS = 5

/**
 * Writes a text as the name check compares English: its words, each folded as the site's search folds a word (a plural
 * to its singular, an American spelling to the British one).
 *
 * @param text - A question or a name.
 * @returns The folded words, in order.
 *
 * @example
 * ```ts
 * foldedWordsOf('Tool-tips') // => ['tool', 'tip']
 * ```
 */
function foldedWordsOf(text: string): string[] {
  return wordsOf(text).map((word) => foldSpelling(foldPlural(word)))
}

/**
 * Says whether a list of words holds another as a run in a row, each word whole.
 *
 * @param words - The words to look in.
 * @param run - The words to look for.
 * @returns `true` when `run` is not empty and stands in `words` in the same order with nothing between.
 */
function holdsRun(words: readonly string[], run: readonly string[]): boolean {
  // An empty name is held by nothing
  if (run.length === 0) {
    return false
  }
  // Each place the run could start
  for (let start = 0; start + run.length <= words.length; start += 1) {
    // The run is there when each of its words is
    if (run.every((word, offset) => words[start + offset] === word)) {
      return true
    }
  }
  return false
}

/**
 * Names an entry goes by in Latin letters: its title, its other names and its kinds, each of which leads a reader to it.
 *
 * @param entry - The entry.
 * @returns The names, the title first.
 */
function latinNamesOf(
  entry: Pick<Entry, 'title' | 'otherNames' | 'kinds'>,
): string[] {
  return [entry.title, ...entry.otherNames, ...(entry.kinds ?? [])]
}

/**
 * Says which rule flags a question, if any: the first of {@link FlagRule} that it breaks.
 *
 * - `is-only-a-name`: the question is no more than a name of the entry (its title, another name or a Japanese name).
 * - `holds-a-name`: the question holds the entry's title or another name as a run of whole words (a plural and an
 *   American spelling are the word's own: the site's search folds them).
 * - `holds-a-japanese-name`: the question holds, in Japanese, a name that Japanese pages write for the entry
 *   (`namesJa`), after the fold the search gives a Japanese name (width, spaces, the middle dot and marks).
 * - `holds-a-name-by-the-vocabulary` (a Japanese question): the English words that the site's vocabulary of Japanese
 *   words gives for the question include every word of the entry's title or of another name.
 * - `copies-a-run`: the question repeats four words (English) or eight characters (Japanese) of a text of the entry
 *   ({@link textsNotToCopy}).
 *
 * @param question - The question.
 * @param entry - Its entry.
 * @param variants - The entry's variants.
 * @returns The rule, or `undefined` when no rule flags the question.
 *
 * @example
 * ```ts
 * flagOf({ entry: 'tooltip', language: 'en', text: 'the little hint box of a tooltip' }, tooltip, []) // => 'holds-a-name'
 * ```
 */
export function flagOf(
  question: SearchQuestion,
  entry: GuardedEntry,
  variants: GuardedVariants,
): FlagRule | undefined {
  const latinNames = latinNamesOf(entry)
  const japaneseNames = entry.namesJa.map(({ name }) => japaneseNameOf(name))
  const foldedJapanese = japaneseNameOf(question.text)
  const questionWords = foldedWordsOf(question.text)
  // Wholly a name, in Latin letters or in Japanese
  if (
    isQuestionOnlyAName(question, [
      ...latinNames,
      ...entry.namesJa.map((n) => n.name),
    ]) ||
    (foldedJapanese !== '' && japaneseNames.includes(foldedJapanese))
  ) {
    return 'is-only-a-name'
  }
  // The title or another name, whole words in a row
  if (latinNames.some((name) => holdsRun(questionWords, foldedWordsOf(name)))) {
    return 'holds-a-name'
  }
  // A name that Japanese pages write, inside the Japanese the question is
  if (
    foldedJapanese !== '' &&
    japaneseNames.some(
      (name) =>
        [...name].length >= SHORTEST_JAPANESE_NAME &&
        foldedJapanese.includes(name),
    )
  ) {
    return 'holds-a-japanese-name'
  }
  // The English words the site gives a Japanese question are a name of the entry
  if (question.language === 'ja') {
    const vocabularyWords = new Set(
      englishWordsOfJapanese(question.text).map((word) =>
        foldSpelling(foldPlural(word.toLowerCase())),
      ),
    )
    // Each name is held when all of its words are among the vocabulary's
    if (
      latinNames.some((name) => {
        const nameWords = foldedWordsOf(name)
        return (
          nameWords.length > 0 &&
          nameWords.every((word) => vocabularyWords.has(word))
        )
      })
    ) {
      return 'holds-a-name-by-the-vocabulary'
    }
  }
  // A run of the entry's own texts
  return sharedRun(question, textsNotToCopy(entry, variants)) === undefined
    ? undefined
    : 'copies-a-run'
}

/**
 * Finds the questions that the proof's checks flag, as ids and a rule and nothing of their words.
 *
 * `scripts/search/search-proof-flags.ts` writes the result to a file outside the repository, and `lib/search-proof.test.ts`
 * holds the list of ids that are flagged and wait for their replacement.
 *
 * @param questions - The questions of the file.
 * @param entryOf - The entry of an id, with its variants; `undefined` for an entry that is not on the site (its
 * questions wait and are not judged).
 * @returns Each flagged question, in the order of the file.
 *
 * @example
 * ```ts
 * flaggedQuestions(questions, (id) => ({ entry: entries.get(id), variants: [] }))[0]?.rule // => 'holds-a-name'
 * ```
 */
export function flaggedQuestions(
  questions: readonly SearchQuestion[],
  entryOf: (
    id: string,
  ) =>
    | { readonly entry: GuardedEntry; readonly variants: GuardedVariants }
    | undefined,
): FlaggedQuestion[] {
  return questions.flatMap((question) => {
    const found = entryOf(question.entry)
    // A question whose entry is not on the site waits, and is not judged
    if (found === undefined) {
      return []
    }
    const rule = flagOf(question, found.entry, found.variants)
    return rule === undefined
      ? []
      : [{ entryId: question.entry, language: question.language, rule }]
  })
}

/**
 * Writes what a replacement writer who has never seen an entry's text is told about a flagged question: the entry's
 * title, its area's title and the language, and nothing else of the entry.
 *
 * @param flagged - The flagged questions.
 * @param entryOf - The entry of an id.
 * @returns One row for each flagged question, in the same order.
 * @throws When a flagged question's entry is not found.
 *
 * @example
 * ```ts
 * replacementBriefOf([{ entryId: 'drawer', language: 'en', rule: 'holds-a-name' }], (id) => entries.get(id))
 * // => [{ entryId: 'drawer', language: 'en', title: 'Drawer', area: 'Components' }]
 * ```
 */
export function replacementBriefOf(
  flagged: readonly FlaggedQuestion[],
  entryOf: (id: string) => Pick<Entry, 'title' | 'area'> | undefined,
): {
  entryId: string
  language: SearchQuestion['language']
  title: string
  area: string
}[] {
  return flagged.map(({ entryId, language }) => {
    const entry = entryOf(entryId)
    // A flagged question has its entry
    if (entry === undefined) {
      throw new Error(`The entry ${entryId} is not on the site.`)
    }
    return {
      entryId,
      language,
      title: entry.title,
      area: AREA_LABELS[entry.area],
    }
  })
}

/**
 * Lists the content words of an English question: its words folded as the search folds them, without the little words
 * the search leaves out.
 *
 * @param text - A question.
 * @returns The distinct content words.
 */
function contentWordsOf(text: string): Set<string> {
  return new Set(
    wordsOf(text)
      .filter((word) => !STOP_WORDS.has(word))
      .map((word) => foldSpelling(foldPlural(word))),
  )
}

/**
 * Lists the pairs of neighbouring characters of a Japanese question, signs and spaces taken out.
 *
 * @param text - A question.
 * @returns The distinct pairs.
 */
function characterPairsOf(text: string): Set<string> {
  const characters = [...charactersOf(text)]
  const pairs = new Set<string>()
  // Each pair of neighbours
  for (let at = 0; at + 1 < characters.length; at += 1) {
    pairs.add(`${characters[at]}${characters[at + 1]}`)
  }
  return pairs
}

/**
 * Measures how much of the shorter of two sets the longer holds: the overlap coefficient, the size of what they share
 * over the size of the smaller one.
 *
 * @param first - A set.
 * @param second - Another set.
 * @returns A number from 0 to 1; 0 when a set is empty.
 */
function overlapOf(
  first: ReadonlySet<string>,
  second: ReadonlySet<string>,
): number {
  const smaller = Math.min(first.size, second.size)
  // An empty set shares nothing
  if (smaller === 0) {
    return 0
  }
  const shared = [...first].filter((item) => second.has(item)).length
  return shared / smaller
}

/**
 * Says whether a development question nearly repeats a proof question of the same entry and language: they share a
 * run of four words (English) or eight characters (Japanese), or one holds {@link OVERLAP_LIMIT} or more of the other's
 * content words (English, the little words left out, from {@link FEWEST_CONTENT_WORDS} words on) or character pairs
 * (Japanese, from {@link FEWEST_CHARACTER_PAIRS} pairs on). The exam must not be in the practice book.
 *
 * `lib/search-proof.test.ts` fails on a pair, and `scripts/search/prune-near-repeats.ts` removes the development question.
 *
 * @param proofQuestion - A question of the proof.
 * @param developmentQuestion - The text of a development question, in the same language and about the same entry.
 * @returns `true` when the two are a near-repeat.
 *
 * @example
 * ```ts
 * isNearRepeat({ entry: 'badge', language: 'en', text: 'tiny red bubble with a count glued to an icon' }, 'a tiny red bubble with a count on an icon') // => true
 * ```
 */
export function isNearRepeat(
  proofQuestion: SearchQuestion,
  developmentQuestion: string,
): boolean {
  // A shared run is a copy of a stretch of words
  if (sharedRun(proofQuestion, [developmentQuestion]) !== undefined) {
    return true
  }
  // Japanese is compared by pairs of characters, English by content words
  if (proofQuestion.language === 'ja') {
    const proofPairs = characterPairsOf(proofQuestion.text)
    const developmentPairs = characterPairsOf(developmentQuestion)
    return (
      Math.min(proofPairs.size, developmentPairs.size) >=
        FEWEST_CHARACTER_PAIRS &&
      overlapOf(proofPairs, developmentPairs) >= OVERLAP_LIMIT
    )
  }
  const proofWords = contentWordsOf(proofQuestion.text)
  const developmentWords = contentWordsOf(developmentQuestion)
  return (
    Math.min(proofWords.size, developmentWords.size) >= FEWEST_CONTENT_WORDS &&
    overlapOf(proofWords, developmentWords) >= OVERLAP_LIMIT
  )
}

/** A development question, as far as the near-repeat check reads it. */
interface DevelopmentQuestion {
  readonly id: string
  readonly entry: string
  readonly language: SearchQuestion['language']
  readonly question: string
}

/**
 * Finds the development questions that nearly repeat a proof question of the same entry and language.
 *
 * @param proofQuestions - The proof's questions.
 * @param developmentQuestions - The questions of the development sets, each with the id it has in its file.
 * @returns For each pair, the proof question's entry and language and the id of the development question: ids and
 * nothing of any words.
 *
 * @example
 * ```ts
 * nearRepeatsOf(proof, development)[0] // => { entryId: 'badge', language: 'en', developmentId: 'en-r001' }
 * ```
 */
export function nearRepeatsOf(
  proofQuestions: readonly SearchQuestion[],
  developmentQuestions: readonly DevelopmentQuestion[],
): {
  entryId: string
  language: SearchQuestion['language']
  developmentId: string
}[] {
  return proofQuestions.flatMap((proofQuestion) =>
    developmentQuestions
      .filter(
        (development) =>
          development.entry === proofQuestion.entry &&
          development.language === proofQuestion.language &&
          isNearRepeat(proofQuestion, development.question),
      )
      .map((development) => ({
        entryId: proofQuestion.entry,
        language: proofQuestion.language,
        developmentId: development.id,
      })),
  )
}
