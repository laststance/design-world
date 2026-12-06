/**
 * Words that carry no meaning of their own in a search. Left in, they match nearly every page (a search for
 * "panel that slides in from the right" ranked the introduction first because of "in").
 */
const STOP_WORDS: ReadonlySet<string> = new Set([
  'a',
  'about',
  'after',
  'an',
  'and',
  'are',
  'as',
  'at',
  'be',
  'before',
  'behind',
  'beside',
  'between',
  'but',
  'by',
  'for',
  'from',
  'how',
  'in',
  'into',
  'is',
  'it',
  'its',
  'nor',
  'not',
  'of',
  'off',
  'on',
  'onto',
  'or',
  'out',
  'over',
  'so',
  'than',
  'that',
  'the',
  'then',
  'these',
  'this',
  'those',
  'through',
  'to',
  'under',
  'until',
  'up',
  'when',
  'where',
  'which',
  'while',
  'who',
  'with',
])

/** Punctuation around a word, such as a closing comma or quote. */
const EDGE_PUNCTUATION = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu

/** Runs of white space between words. */
const WHITE_SPACE = /\s+/u

/**
 * Adds each text to the keywords as it stands, once: Japanese writes no spaces between words, so a name or a phrase is
 * one keyword.
 *
 * {@link deriveSearchKeywords} calls it for the Japanese names and for the Japanese phrases.
 *
 * @param keywords - The keywords found so far, which it adds to.
 * @param texts - The names or phrases to add.
 *
 * @example
 * ```ts
 * const keywords = ['side panel']
 * addWholeOnce(keywords, ['ドロワー', 'ドロワー'])
 * keywords // => ['side panel', 'ドロワー']
 * ```
 */
function addWholeOnce(keywords: string[], texts: readonly string[]): void {
  // Each text on its own, without the spaces around it
  for (const text of texts.map((written) => written.trim())) {
    // A text written twice adds nothing to the index
    if (!keywords.includes(text)) {
      keywords.push(text)
    }
  }
}

/**
 * Derives an entry's search keywords from its other names and the plain phrases people describe it with, so that
 * Blume's search finds the entry by them without whole English sentences in the index.
 *
 * The other names stay whole (they are short phrases already), and so do the entry's Japanese names, which come right
 * after them: the search puts the entry first for a query that is one of them whole (`namesJa`, and the Japanese name
 * tier of the Blume patch). Each English description is cut into words, and a word is kept when it is not a stop word
 * and is not in a keyword already. Each Japanese description stays whole: Japanese writes no spaces between words, and
 * a person searches by such a phrase or a part of it. The catalog calls it when it
 * reads an entry and fails the build when the entry's `search.keywords` differ, so the keywords Blume indexes always
 * follow the names; `pnpm keywords:fix` writes them.
 *
 * @param otherNames - The entry's `otherNames`.
 * @param describedAs - The entry's `describedAs`.
 * @param describedAsJa - The entry's `describedAsJa`; none unless given.
 * @param namesJa - The entry's Japanese names (the `name` of each `namesJa`); none unless given.
 * @returns The keywords in the order they were found, each once: the other names, the Japanese names as written, the
 * English words lowercase, then the Japanese phrases as written.
 *
 * @example
 * ```ts
 * deriveSearchKeywords(['side panel'], ['panel that slides in from the right'], ['右から出てくるパネル'], ['ドロワー'])
 * // => ['side panel', 'ドロワー', 'slides', 'right', '右から出てくるパネル']
 * ```
 */
export function deriveSearchKeywords(
  otherNames: readonly string[],
  describedAs: readonly string[],
  describedAsJa: readonly string[] = [],
  namesJa: readonly string[] = [],
): string[] {
  const keywords: string[] = []
  const wordsInKeywords = new Set<string>()

  // Each other name is a keyword as it stands, once
  for (const otherName of otherNames) {
    const phrase = otherName.trim().toLowerCase()
    // A name that repeats an earlier one adds nothing to the index
    if (keywords.includes(phrase)) {
      continue
    }
    keywords.push(phrase)
    // The words of a name are noted, so that a description does not bring them in again
    for (const word of phrase.split(WHITE_SPACE)) {
      wordsInKeywords.add(word)
    }
  }

  // Each Japanese name whole, once, beside the other names
  addWholeOnce(keywords, namesJa)

  // From the descriptions, only the distinctive words that no keyword holds yet
  for (const description of describedAs) {
    // Each word of a description is judged on its own, apart from the words around it
    for (const rawWord of description.split(WHITE_SPACE)) {
      const word = rawWord.toLowerCase().replaceAll(EDGE_PUNCTUATION, '')
      // Bare punctuation, a stop word and a word some keyword holds already would only crowd the index
      if (word === '' || STOP_WORDS.has(word) || wordsInKeywords.has(word)) {
        continue
      }
      keywords.push(word)
      wordsInKeywords.add(word)
    }
  }

  // Each Japanese phrase whole, once
  addWholeOnce(keywords, describedAsJa)

  return keywords
}
