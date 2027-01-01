import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { projectFiles } from '../code/git-files.ts'

/** The code of the site's own chrome: its components, its features and its pages, tests left out. */
const CHROME_CODE = /^(?:components|features|pages)\/.+\.(?:astro|css|tsx?)$/u

/** A file of the tests, which may name a curly mark when it tests how a text is read. */
const TEST_CODE = /\.test\.tsx?$/u

/** Every curly mark of quotation: the single quotes and the apostrophe, and the double quotes. */
const CURLY_MARK = /[‘’“”]/u

test('every string and every line of the site’s own chrome writes the straight marks of quotation, as the content does (DESIGN.md, "The site’s words")', () => {
  // Arrange
  const chrome = projectFiles().filter(
    (file) => CHROME_CODE.test(file) && !TEST_CODE.test(file),
  )

  // Act
  const filesWithACurlyMark = chrome.filter((file) =>
    CURLY_MARK.test(readFileSync(file, 'utf8')),
  )

  // Assert
  expect(chrome.length).toBeGreaterThan(100)
  expect(filesWithACurlyMark).toEqual([])
})
