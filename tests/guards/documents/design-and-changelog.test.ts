import { existsSync, readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { parseChangelog } from '../../../lib/changelog.ts'
import { readVersionRecords } from '../../../lib/review-record.ts'

/**
 * Lists the paths a document names in backticks: each token with a folder and an extension, and none with a
 * placeholder (`<N>`), which names a family of files and no one file.
 *
 * @param document - The document's text.
 * @returns The paths, each once.
 */
function pathsNamedIn(document: string): string[] {
  const tokens = [...document.matchAll(/`([^`\n]+)`/gu)].map(
    (match) => match[1] ?? '',
  )
  return [
    ...new Set(
      tokens.filter(
        (token) =>
          /^[\w.-]+(?:\/[\w.[\]-]+)+\.\w+$/u.test(token) &&
          !token.includes('<'),
      ),
    ),
  ]
}

/**
 * Cuts the text of the section a heading opens, up to the next heading of its level.
 *
 * @param document - The document's text.
 * @param heading - The heading line, such as `## Patterns`.
 * @returns The section's text, without its heading line.
 */
function sectionOf(document: string, heading: string): string {
  const start = document.indexOf(`\n${heading}\n`)
  const rest = document.slice(start + heading.length + 2)
  const end = rest.search(/\n## /u)
  return end === -1 ? rest : rest.slice(0, end)
}

test('DESIGN.md says how a review finding becomes a rule, in the three ways, under Rules', () => {
  // Arrange
  const design = readFileSync('DESIGN.md', 'utf8')

  // Act
  const rules = sectionOf(design, '## Rules').replace(/\s+/gu, ' ')

  // Assert
  expect(rules).toContain(
    'A review finding becomes a rule in one of three ways',
  )
  expect(rules).toContain('`fixed`: a one-off fault')
  expect(rules).toContain('`fixed-with-rule`: a class of fault')
  expect(rules).toContain('`declined`')
})

test('DESIGN.md holds the patterns of the code under Patterns, each with a heading, and every file it names with a folder exists', () => {
  // Arrange
  const design = readFileSync('DESIGN.md', 'utf8')
  const patterns = sectionOf(design, '## Patterns')

  // Act
  const names = [...patterns.matchAll(/^### (.+)$/gmu)].map((match) => match[1])
  const filesMissing = pathsNamedIn(patterns)
    .filter((path) => !path.includes('<'))
    .filter((path) => !existsSync(path))

  // Assert
  expect(names).toEqual([
    'Link rows',
    'The pager',
    'Section track',
    'Equal cards',
    'The foot of a page',
    'Section head with its count',
    'State key',
    'Check cards',
    "The entry's first screen",
  ])
  expect(filesMissing).toEqual([])
})

test("CHANGELOG.md says what a version's Commit is: the round's commit, the commit of reviews/v<N>.json, and the tag's parent (#510)", () => {
  // Arrange
  const changelog = readFileSync('CHANGELOG.md', 'utf8')

  // Act
  const opening = changelog
    .slice(0, changelog.indexOf('\n## '))
    .replace(/\s+/gu, ' ')

  // Assert
  expect(opening).toContain(
    'Commit is the commit whose content a version counts and whose pages its round looked at, the commit of `reviews/v<N>.json`.',
  )
  expect(opening).toContain(
    "The version's row and that file merge on top of it, and the tag stands on that merge, so Commit is the tag's parent.",
  )
})

test("each version of CHANGELOG.md that has a file in reviews/ names that file's commit as its Commit, or the file's opening names the row's commit and says why, so that no row names another commit than its round's unexplained (#510)", () => {
  // Arrange
  const text = readFileSync('CHANGELOG.md', 'utf8')
  const opening = text.slice(0, text.indexOf('\n## ')).replace(/\s+/gu, ' ')
  const rows = parseChangelog(text).versions

  // Act
  const unexplained = readVersionRecords().flatMap(({ file, record }) => {
    const row = rows.find((version) => version.label === `v${record.version}`)
    // A row that names its file's commit, or one the opening explains, says what its commit is
    return row === undefined ||
      record.commit.startsWith(row.commit) ||
      opening.includes(
        `Version ${record.version} was first tagged before that rule (#510): its counts are of ${row.commit}`,
      )
      ? []
      : [`${file}: ${record.commit.slice(0, 7)}, its row: ${row.commit}`]
  })

  // Assert
  expect(unexplained).toEqual([])
})
