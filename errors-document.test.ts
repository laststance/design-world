import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { CONTENT_PROBLEMS } from './lib/content-problems.ts'
import { REVIEW_ERRORS } from './lib/review-errors.ts'

/** A code's heading in the document with the sentence in bold right under it, which says what the code means. */
const EXPLAINED_CODE = /^### (?<code>DW\d{4})\n\n\*\*(?<meaning>.+)\.\*\*$/gmu

/** A heading of the level the codes have. */
const CODE_LEVEL_HEADING = /^### (?<words>.+)$/gmu

test('ERRORS.md explains every code a content problem or an error of the review helper can carry under a heading that is the code alone, which a failed command links to, with the meaning the code has, in the order of the codes, and explains no code that does not exist', () => {
  // Arrange
  const document = readFileSync('ERRORS.md', 'utf8')
  const meaningByCode = new Map<string, string>([
    ...Object.entries(CONTENT_PROBLEMS),
    ...Object.entries(REVIEW_ERRORS),
  ])

  // Act
  const explained = [...document.matchAll(EXPLAINED_CODE)].map((heading) => ({
    code: heading.groups?.code ?? '',
    // A path in the sentence stands in a code span, so that Markdown does not read its <placeholders> as tags
    meaning: (heading.groups?.meaning ?? '').replaceAll('`', ''),
  }))
  const explainedCodes = explained.map(({ code }) => code)
  const codesWithoutHeading = [...meaningByCode.keys()].filter(
    (code) => !explainedCodes.includes(code),
  )
  const headingsOfNoCode = explainedCodes.filter(
    (code) => !meaningByCode.has(code),
  )
  const headingsWithAnotherMeaning = explained
    .filter(
      ({ code, meaning }) =>
        meaningByCode.has(code) && meaningByCode.get(code) !== meaning,
    )
    .map(({ code, meaning }) => `${code}: ${meaning}`)
  const headingsOutOfOrder = explainedCodes.filter(
    (code, index) => code !== explainedCodes.toSorted()[index],
  )
  const headingsThatAreNoCodeAlone = [...document.matchAll(CODE_LEVEL_HEADING)]
    .map((heading) => heading.groups?.words ?? '')
    .filter((words) => !explainedCodes.includes(words))

  // Assert
  expect({
    codesWithoutHeading,
    headingsOfNoCode,
    headingsWithAnotherMeaning,
    headingsOutOfOrder,
    headingsThatAreNoCodeAlone,
  }).toEqual({
    codesWithoutHeading: [],
    headingsOfNoCode: [],
    headingsWithAnotherMeaning: [],
    headingsOutOfOrder: [],
    headingsThatAreNoCodeAlone: [],
  })
})
