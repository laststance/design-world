import { mayHold } from '../tests/guards/code/text-words.ts'

import { valuesBeforeWords } from './shown-words.ts'
import type { ValueBeforeWords } from './shown-words.ts'

/**
 * The scan of `count-nouns.test.ts`: a count in a sentence takes its noun in the singular at one (`DESIGN.md`,
 * "Specimens"), "1 item" and never "1 items". #957 swept the template strings of the specimens by hand and left the
 * counts that JSX writes: the end of infinite scroll said "You have reached the end: 1 items." and the property filter
 * "1 replies · 18 likes · 1 shares" (#1032). The scan reads every place where a specimen writes a value straight before
 * words ({@link valuesBeforeWords}: a substitution of a template, a value among JSX children, a counter before a string
 * in a static specimen's style sheet) and names each value that stands before a plural noun with nothing that makes the
 * noun follow the count.
 *
 * A place is no fault when the value is fixed ({@link isFixed}: a constant or a number other than 1, which never reads
 * one), when a condition above it rules out that the same value is one (`total === 1 ? '1 item' : \`${total} items\``), or
 * when the word after it is no count noun ({@link isPluralCountNoun}). Every other place takes its noun from the code:
 * the function of `lib/count-words.ts`, the specimen's own noun function, or a counter style in a style sheet.
 *
 * It is a module of its own so that the test can run it in a worker thread, where V8's coverage does not run
 * (`lib/findings-without-coverage.ts`): TypeScript's parser is the scan's cost, and under coverage the scan of every
 * specimen took 3.9 s of a test's 2.
 */

/** A file of a specimen with its text, which the test reads and hands to the scan: the scan opens no file. */
export interface SpecimenText {
  /** The file's path from the project's root. */
  readonly file: string
  /** The file's text. */
  readonly text: string
}

/** The words that stand between a count and its noun ("3 more items"), so that the noun is the word after them. */
const BETWEEN_COUNT_AND_NOUN = new Set(['more', 'new', 'other'])

/**
 * The words that end like a plural noun and follow a name, not a number: verbs that a sentence says of a thing it names
 * ("Row 3 stays", "The title needs"). Each is a word, never a file or a line, and each is still met after a value in a
 * specimen ({@link nonCountWordsUnmet}).
 */
const NOT_COUNT_NOUNS = new Set([
  'does',
  'fits',
  'holds',
  'keeps',
  'needs',
  'reaches',
  'shows',
  'stays',
  'turns',
])

/**
 * Tells whether a word is a plural noun that a number counts: a word of four letters or more that ends in `s`, not in
 * `ss`, `us` or `is` (`progress`, `status`, `this`), and no verb of {@link NOT_COUNT_NOUNS}.
 *
 * @param word - A word after a value, as written.
 * @returns Whether a count of one before it reads wrong.
 */
function isPluralCountNoun(word: string | undefined): boolean {
  const lower = word?.toLowerCase() ?? ''
  return (
    /^[a-z]{3,}s$/u.test(lower) &&
    !/(?:ss|us|is)$/u.test(lower) &&
    !NOT_COUNT_NOUNS.has(lower)
  )
}

/**
 * Takes the `String(...)` off a value's code, so that `String(count)` and the `count` a guard compares are one value.
 *
 * @param value - The value's code.
 * @returns The code inside `String(...)`, or the code as it is.
 */
function bareValue(value: string): string {
  return (/^String\((.*)\)$/su.exec(value.trim())?.[1] ?? value).trim()
}

/**
 * Tells whether a value is fixed, so that it never reads one: a number other than 1 (in brackets or not), a
 * `SCREAMING_SNAKE` constant or its `.length` or `.size`, sums and quotients that name such a constant
 * (`HOLD_MS / 1000`), and a decimal (`x.toFixed(1)`: "1.0 bits" is plural English). Numbers alone in a sum
 * (`2 - 1`) are read as a count, since they may make one.
 *
 * @param value - The value's code.
 * @returns Whether the value is fixed.
 */
function isFixed(value: string): boolean {
  const bare = bareValue(value)
  // A decimal reads in the plural, one included
  if (/\.toFixed\(\s*[1-9]\d*\s*\)$/u.test(bare)) {
    return true
  }
  const constantsAndNumbers = bare.replaceAll(/\.(?:length|size)\b/gu, '')
  const unwrapped = constantsAndNumbers.replaceAll(/[()\s]/gu, '')
  // A number on its own, in brackets or not, is fixed unless it is one
  if (/^\d+$/u.test(unwrapped)) {
    return Number(unwrapped) !== 1
  }
  // Sums and quotients are fixed when they name a constant; numbers alone (`2 - 1`) may make one
  return (
    /^[\sA-Z0-9_.()+\-*/]+$/u.test(constantsAndNumbers) &&
    /[A-Z]/u.test(constantsAndNumbers)
  )
}

/**
 * Gives the noun that a value counts: the first word after it, or the word after "more", "new" or "other".
 *
 * @param place - The place.
 * @returns The noun, as written; none when the words end first.
 */
function nounOf(place: ValueBeforeWords): string | undefined {
  const [first, second] = place.words
  return first !== undefined && BETWEEN_COUNT_AND_NOUN.has(first.toLowerCase())
    ? second
    : first
}

/**
 * Tells whether a place writes a count that keeps its plural noun at one: a value that is not fixed, under no guard
 * that compares it with 1, before a plural count noun.
 *
 * @param place - A place of a specimen.
 * @returns Whether it is a fault.
 */
function keepsThePluralAtOne(place: ValueBeforeWords): boolean {
  const value = bareValue(place.value)
  return (
    isPluralCountNoun(nounOf(place)) &&
    !isFixed(place.value) &&
    !place.ruledOutAsOne.some((ruledOut) => bareValue(ruledOut) === value)
  )
}

/** A docstring of a module and a line that begins with `//`: no text a reader sees. */
const COMMENT_BLOCK_OR_LINE = /\/\*\*[\s\S]*?\*\/|^[ \t]*\/\/.*$/gmu

/**
 * The words of every file where a value can stand before a plural noun: a closing brace, a space on the same line and
 * a word of four letters or more that ends in `s` (after "more", "new" or "other", which a JSX line may end), a closing
 * brace before a string in braces (`{count}{' '}`, a run of JSX text on the next line), or a counter of a style sheet.
 * A closing brace at the end of a line is left out: it stands before the next attribute of nearly every JSX element.
 */
const MAY_WRITE_A_COUNT = new RegExp(
  `\\}(?:[^\\S\\r\\n]+(?:(?:${[...BETWEEN_COUNT_AND_NOUN].join('|')})\\s+)?[A-Za-z]{3,}s\\b|\\{\\s*['"\`])|counter\\(`,
  'iu',
)

/**
 * Lists the places of a specimen's file where a value stands straight before words, when its text holds the words of a
 * rule: a file whose text holds none is never parsed ({@link mayHold}), as the parser is what the scan costs.
 *
 * @param specimen - The file and its text.
 * @param words - The words that a file must hold to be parsed, outside the comments of a module.
 * @returns The places; none for a file that is not parsed.
 */
function placesIn(
  { file, text }: SpecimenText,
  words: RegExp,
): ValueBeforeWords[] {
  const shown = file.endsWith('.html')
    ? text
    : text.replaceAll(COMMENT_BLOCK_OR_LINE, ' ')
  // A text that holds none of the words is never parsed
  return mayHold(shown, words) ? valuesBeforeWords(file, text) : []
}

/**
 * Names the counts of the specimens' files that keep their plural noun at one.
 *
 * Called by `count-nouns.test.ts`: in a worker thread for every specimen, and in the test's own thread for the proofs
 * that build one specimen wrong.
 *
 * @param specimens - The files of the specimens' code and markup, with their texts.
 * @returns One line for each fault: the file and line, the value in braces and the words after it.
 *
 * @example
 * ```ts
 * countsKeptPluralIn([{ file: 'specimens/x/End.tsx', text: 'export const End = ({ total }: { total: number }) => <p>{total} items</p>' }])
 * // => ['specimens/x/End.tsx:1 {total} items']
 * ```
 */
export function countsKeptPluralIn(
  specimens: readonly SpecimenText[],
): string[] {
  return specimens.flatMap((specimen) =>
    placesIn(specimen, MAY_WRITE_A_COUNT)
      .filter(keepsThePluralAtOne)
      .map(
        (place) =>
          `${specimen.file}:${String(place.line)} {${place.value}} ${place.words.join(' ')}`,
      ),
  )
}

/**
 * Names the words of {@link NOT_COUNT_NOUNS} that no specimen writes after a value any more, so that the list holds no
 * word that has gone. Only a file whose text holds a word of the list after a closing brace is parsed.
 *
 * Called by `count-nouns.test.ts`, in the test's own thread: few files hold such a word.
 *
 * @param specimens - The files of the specimens' code and markup, with their texts.
 * @returns The words that no place meets, in the order of the list.
 *
 * @example
 * ```ts
 * nonCountWordsUnmet([{ file: 'specimens/x/Row.tsx', text: 'export const r = (title: string) => `${title} stays`' }])
 * // => ['does', 'fits', 'holds', 'keeps', 'needs', 'reaches', 'shows', 'turns']
 * ```
 */
export function nonCountWordsUnmet(
  specimens: readonly SpecimenText[],
): string[] {
  const listed = new RegExp(
    `\\}\\s+(?:${[...NOT_COUNT_NOUNS].join('|')})\\b`,
    'iu',
  )
  const met = new Set(
    specimens.flatMap((specimen) =>
      placesIn(specimen, listed).map((place) =>
        (nounOf(place) ?? '').toLowerCase(),
      ),
    ),
  )
  return [...NOT_COUNT_NOUNS].filter((word) => !met.has(word))
}
