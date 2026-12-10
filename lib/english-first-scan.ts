import { parse } from 'yaml'

/**
 * The scan of `content-language.test.ts`: it reads the words a page or a variant file says to readers and names each
 * file that holds a letter of another script, or too few English function words. It is a module of its own so that the
 * test can run it in a worker thread, where V8's coverage does not run (`findings-without-coverage.ts`): the
 * frontmatter of every page is parsed with `yaml`, which ran several times slower under the coverage of CI, where the
 * test took up to 1.8 s (#649). The test reads the files and hands their texts to the scan, which opens none.
 */

/** The function words that an English text is full of, and a text in another language has few of. */
const ENGLISH_FUNCTION_WORDS = new Set([
  'the',
  'a',
  'an',
  'and',
  'or',
  'of',
  'to',
  'in',
  'on',
  'for',
  'with',
  'is',
  'are',
  'be',
  'it',
  'its',
  'that',
  'this',
  'as',
  'at',
  'by',
  'from',
  'not',
  'no',
  'can',
  'when',
  'then',
  'than',
  'so',
  'if',
  'but',
  'you',
  'your',
  'they',
  'their',
  'which',
  'who',
  'what',
  'how',
])

/** A letter of a script that English is not written in. */
const NON_LATIN_LETTER =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Cyrillic}\p{Script=Greek}\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Thai}\p{Script=Devanagari}]/u

/** The share of words that must be English function words, in a text long enough to judge (English pages hold 25% or more). */
const MINIMUM_FUNCTION_WORD_SHARE = 0.15

/** The fewest words a text needs for its share of function words to say anything. */
const MINIMUM_WORDS_TO_JUDGE = 30

/** A page's file: its frontmatter between the two `---` lines, then its body. */
const PAGE = /^---\n(?<head>[\s\S]*?)\n---\n(?<body>[\s\S]*)$/u

/**
 * Reads what a file says to readers in English: a variant file by the values of its keys (the reason it is kept and
 * the other texts, never the keys' own names), and a page as it is written but for three keys of its
 * frontmatter: `describedAsJa`, an entry's descriptions in Japanese, and `namesJa`, the names that Japanese pages
 * write for it, which are Japanese by rule, and `search`, whose keywords are made from the entry's other keys (the
 * build fails when they differ) and so say nothing of their own.
 *
 * @param file - The path of a page under `content/` or a variant file under `variants/`.
 * @param text - The file's text.
 * @returns The text a reader of the site could meet in the file, which must be English.
 */
function wordsOf(file: string, text: string): string {
  // A variant file is JSON, whose keys are the code's names and no words for readers
  if (file.endsWith('.json')) {
    const variant: Record<string, unknown> = JSON.parse(text)
    return Object.values(variant)
      .filter((value) => typeof value === 'string')
      .join(' ')
  }
  const { head, body } = PAGE.exec(text)?.groups ?? {}
  // A page without frontmatter is read whole
  if (head === undefined || body === undefined) {
    return text
  }
  const keys: Record<string, unknown> = parse(head) ?? {}
  const written = Object.entries(keys).filter(
    ([key]) => key !== 'describedAsJa' && key !== 'namesJa' && key !== 'search',
  )
  return `${JSON.stringify(written)}\n${body}`
}

/**
 * Tells whether a text long enough to judge holds too few English function words to be English.
 *
 * @param written - The words a file says to readers.
 * @returns Whether the share of function words is under {@link MINIMUM_FUNCTION_WORD_SHARE}; never for a text of
 *   fewer than {@link MINIMUM_WORDS_TO_JUDGE} words, whose script alone is judged.
 */
function isNotEnglish(written: string): boolean {
  const words = written.toLowerCase().match(/[a-z]+/gu) ?? []
  // A text too short to judge by its share of function words passes: only its script is read
  if (words.length < MINIMUM_WORDS_TO_JUDGE) {
    return false
  }
  const functionWords = words.filter((word) => ENGLISH_FUNCTION_WORDS.has(word))
  return functionWords.length / words.length < MINIMUM_FUNCTION_WORD_SHARE
}

/**
 * Names the pages and variant files that are not written in English first: each one whose words hold a letter of
 * another script, and each one long enough to judge whose words hold under 15% English function words.
 *
 * Called in a worker thread by the test of every page and variant file, with the texts it read, and in the test's own
 * thread by its proof.
 *
 * @param files - Each file's path and text.
 * @returns One line for each fault, in the order of the files: `<file>: a letter of another script` or
 *   `<file>: too few English function words`.
 *
 * @example
 * ```ts
 * filesNotInEnglishFirst([{ file: 'content/a.mdx', text: '---\ntitle: 引き出し\n---\n' }])
 * // => ['content/a.mdx: a letter of another script']
 * ```
 */
export function filesNotInEnglishFirst(
  files: readonly { readonly file: string; readonly text: string }[],
): string[] {
  return files.flatMap(({ file, text }) => {
    const written = wordsOf(file, text)
    return [
      ...(NON_LATIN_LETTER.test(written)
        ? [`${file}: a letter of another script`]
        : []),
      ...(isNotEnglish(written)
        ? [`${file}: too few English function words`]
        : []),
    ]
  })
}
