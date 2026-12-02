import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { projectFiles } from './git-files.ts'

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

/**
 * Reads what a file says to readers: a page as it is written, a variant file by the values of its keys (the Prompt, the
 * reason it is kept and the other texts, never the keys' own names).
 *
 * @param file - The path of a page under `content/` or a variant file under `variants/`.
 * @returns The text a reader of the site could meet in the file.
 */
function wordsOf(file: string): string {
  const text = readFileSync(file, 'utf8')
  // A variant file is JSON, whose keys are the code's names and no words for readers
  if (file.endsWith('.json')) {
    const variant: Record<string, unknown> = JSON.parse(text)
    return Object.values(variant)
      .filter((value) => typeof value === 'string')
      .join(' ')
  }
  return text
}

test('writes the pages and the variants in English first: no letter of another script, and English function words in at least 15% of the words of each page and variant file', () => {
  // Arrange
  const writtenFiles = projectFiles().filter(
    (file) =>
      /^content\/.+\.mdx?$/u.test(file) ||
      /^variants\/[^/]+\/[^/]+\.json$/u.test(file),
  )

  // Act
  const filesInAnotherScript = writtenFiles.filter((file) =>
    NON_LATIN_LETTER.test(wordsOf(file)),
  )
  const filesNotInEnglish = writtenFiles.filter((file) => {
    const words =
      wordsOf(file)
        .toLowerCase()
        .match(/[a-z]+/gu) ?? []
    // A text too short to judge by its share of function words passes: only its script was read above
    if (words.length < MINIMUM_WORDS_TO_JUDGE) {
      return false
    }
    const functionWords = words.filter((word) =>
      ENGLISH_FUNCTION_WORDS.has(word),
    )
    return functionWords.length / words.length < MINIMUM_FUNCTION_WORD_SHARE
  })

  // Assert
  // A scan that found no page and no variant would pass on nothing
  expect(writtenFiles).toContain('content/licence.mdx')
  expect(writtenFiles).toContain('variants/drawer/drawer--overlay.json')
  expect(filesInAnotherScript).toEqual([])
  expect(filesNotInEnglish).toEqual([])
})
