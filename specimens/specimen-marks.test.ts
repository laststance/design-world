import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { curlyMarksIn } from '../lib/writing-rules.ts'

import { shownFiles, shownIn } from './shown-words.ts'

/**
 * The site's own sentences write the straight marks `'` and `"` and never the curly `‘ ’ “ ”` (`DESIGN.md`, "The site's
 * words", `DW3102`), and the catalog judges the pages and the variants' files, `site-marks.test.ts` the chrome's code. A
 * specimen is none of them, and seven of them wrote "No results for “invoce”", "window’s title bar" and "reader’s place"
 * beside straight ones (the visual scan of production, finding `v1-scan-S04-14`). This test reads what a reader sees of
 * every specimen (`shown-words.ts`: the text of an `.html` specimen with its entities decoded, and the text between tags,
 * the shown attributes and the sentences of a `.ts` or `.tsx` one, with no code) and fails on a curly mark in it, with
 * the one rule of the pages ({@link curlyMarksIn}).
 *
 * A specimen whose subject is the marks themselves (the hanging punctuation of a typeset quotation) says so in its
 * markup, `data-curly-marks="<why, in 20 characters or more>"`, and the test leaves that file out: a rule has no list of
 * exceptions kept in a test.
 */

/** The mark a specimen sets on a page that is about the curly marks, with the reason that makes it so. */
const SUBJECT_MARK = /data-curly-marks\s*=\s*["']([^"']{20,})["']/u

/**
 * Cheap look for a curly mark before a file is parsed: the characters themselves, or an entity or a number that writes
 * one. A file whose text holds none shows none, so it is never parsed (the parser is the cost of the test).
 */
const MAY_HOLD_A_CURLY_MARK =
  /[‘’“”]|&(?:[lr][sd]quo|#x?(?:8216|8217|8220|8221|201[89cdCD]));/u

/**
 * Lists the shown strings of one file of a specimen that hold a curly mark.
 *
 * @param file - The file's path from the project's root.
 * @param text - The file's text.
 * @returns One line for each string, none for a file that writes the straight marks or says that the marks are its subject.
 *
 * @example
 * ```ts
 * curlyMarksOfSpecimen('specimens/x/a.html', '<p>The reader’s place</p>')
 * // => ['specimens/x/a.html: ’ in "The reader’s place"']
 * ```
 */
function curlyMarksOfSpecimen(file: string, text: string): string[] {
  // A page about the marks says so, and keeps them
  if (SUBJECT_MARK.test(text) || !MAY_HOLD_A_CURLY_MARK.test(text)) {
    return []
  }
  return shownIn(file, text, {
    isProse: true,
    includeModuleFragments: true,
  }).flatMap((words) =>
    curlyMarksIn(words).map(
      ({ mark }) =>
        `${file}: ${mark} in "${words.replaceAll(/\s+/gu, ' ').trim().slice(0, 80)}"`,
    ),
  )
}

test('writes the straight marks of quotation in every sentence and label of a specimen, as the pages that hold it do', () => {
  // Arrange
  const files = shownFiles()

  // Act
  const found = files.flatMap((file) =>
    curlyMarksOfSpecimen(file, readFileSync(file, 'utf8')),
  )

  // Assert
  expect(files.length).toBeGreaterThan(900)
  expect(found).toEqual([])
})

test('finds a curly mark in the text, an entity and an attribute of a fragment of markup, and not in code', () => {
  // Arrange
  const markup =
    '<p>No results for “invoce”</p><p>The reader&rsquo;s place</p><button aria-label="Mark “Intro” as read">Go</button>' +
    '<p>Set <code>content: "‘"</code> and read <kbd>’</kbd>.</p><style>.a::before { content: "x" }</style>'

  // Act
  const found = curlyMarksOfSpecimen('specimens/x/a.html', markup)

  // Assert
  expect(found).toEqual([
    'specimens/x/a.html: “ in "Mark “Intro” as read"',
    'specimens/x/a.html: ” in "Mark “Intro” as read"',
    'specimens/x/a.html: “ in "No results for “invoce”"',
    'specimens/x/a.html: ” in "No results for “invoce”"',
    'specimens/x/a.html: ’ in "The reader’s place"',
  ])
})

test('finds a curly mark in a sentence and in the text between tags of a module, and not in a class list or a comment', () => {
  // Arrange
  const module = [
    '// The window’s title bar',
    "const SENTENCE = 'The field’s enterkeyhint chooses the word'",
    "const CLASSES = 'flex items-center'",
    'export const view = <p>Archive project “Brand site”?</p>',
  ].join('\n')

  // Act
  const found = curlyMarksOfSpecimen('specimens/x/a.tsx', module)

  // Assert
  expect(found).toEqual([
    'specimens/x/a.tsx: ’ in "The field’s enterkeyhint chooses the word"',
    'specimens/x/a.tsx: “ in "Archive project “Brand site”?"',
    'specimens/x/a.tsx: ” in "Archive project “Brand site”?"',
  ])
})

test('leaves a page that says its subject is the curly marks, and finds the marks on a page whose reason is too short to be one', () => {
  // Arrange
  const reason = 'the page is about the hanging marks of a typeset quotation'
  const subject = `<main data-curly-marks="${reason}"><p>“Quoted,” she wrote.</p></main>`
  const noReason =
    '<main data-curly-marks="because"><p>“Quoted,” she wrote.</p></main>'

  // Act
  const left = curlyMarksOfSpecimen('specimens/x/a.html', subject)
  const found = curlyMarksOfSpecimen('specimens/x/b.html', noReason)

  // Assert
  expect(left).toEqual([])
  expect(found).toEqual([
    'specimens/x/b.html: “ in "“Quoted,” she wrote."',
    'specimens/x/b.html: ” in "“Quoted,” she wrote."',
  ])
})

test('finds curly marks inside interpolated template literals of a module, while leaving code elements alone', () => {
  // Arrange
  const module = [
    'const chip = `“${phrase}”`',
    'const err = `“${key}:” is not a filter.`',
    'const live = `${count} files match “${query}”.`',
    'export const code = <code>{`“${raw}”`}</code>',
  ].join('\n')

  // Act
  const found = curlyMarksOfSpecimen('specimens/x/b.tsx', module)

  // Assert
  expect(found).toEqual([
    'specimens/x/b.tsx: “ in "“"',
    'specimens/x/b.tsx: ” in "”"',
    'specimens/x/b.tsx: “ in "“"',
    'specimens/x/b.tsx: ” in ":” is not a filter."',
    'specimens/x/b.tsx: “ in "files match “"',
    'specimens/x/b.tsx: ” in "”."',
  ])
})
