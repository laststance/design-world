import { existsSync, readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { PURPOSE } from '../../../lib/site.ts'

/**
 * Reads a text with every run of white space turned into one space, so that a sentence a document wraps over several
 * lines is read as one.
 *
 * @param text - A document or a part of one.
 * @returns The text on one line.
 */
function onOneLine(text: string): string {
  return text.replace(/\s+/gu, ' ')
}

/**
 * Lists the headings of one level of a document, in their order.
 *
 * @param document - The document's text.
 * @param level - The number of `#` marks of the level, 2 for `## `.
 * @returns The heading lines, such as `## Never`.
 */
function headingsOf(document: string, level: number): string[] {
  const headingLine = new RegExp(`^#{${level}} .+$`, 'gmu')
  return [...document.matchAll(headingLine)].map((match) => match[0])
}

/**
 * Cuts the text of the section a heading opens, up to the next heading of its level or a higher one.
 *
 * @param document - The document's text.
 * @param heading - The heading line, such as `## Never` or `### Decide by it`.
 * @returns The section's text, without its heading line; empty when the document has no such heading.
 */
function sectionOf(document: string, heading: string): string {
  const start = document.indexOf(`\n${heading}\n`)
  // A heading the document lacks has no section
  if (start === -1) {
    return ''
  }
  const level = heading.indexOf(' ')
  const rest = document.slice(start + heading.length + 2)
  const end = rest.search(new RegExp(`\\n#{1,${level}} `, 'u'))
  return end === -1 ? rest : rest.slice(0, end)
}

/**
 * Cuts the opening of a document: what it says under its title, before its first section.
 *
 * @param document - The document's text.
 * @returns The text up to the first `## ` heading.
 */
function openingOf(document: string): string {
  const end = document.indexOf('\n## ')
  return end === -1 ? document : document.slice(0, end)
}

test("the purpose that lib/site.ts gives every document is one sentence, the owner's of 2026-12-11, word for word", () => {
  // Arrange
  const purpose = PURPOSE

  // Act
  const sentences = purpose.split(/(?<=\.)\s+/u)

  // Assert
  expect(sentences).toEqual([
    'Design World is where you find the name of a design or a UI part that you have seen and cannot name.',
  ])
})

test('an agent or a contributor reads the purpose sentence first in every document it starts from: the first section of CLAUDE.md and AGENTS.md, and the opening of README.md and CONTRIBUTING.md', () => {
  // Arrange
  const claude = readFileSync('CLAUDE.md', 'utf8')
  const agents = readFileSync('AGENTS.md', 'utf8')
  const readme = readFileSync('README.md', 'utf8')
  const contributing = readFileSync('CONTRIBUTING.md', 'utf8')
  const whereEachIsReadFirst = {
    'CLAUDE.md': sectionOf(claude, headingsOf(claude, 2)[0] ?? ''),
    'AGENTS.md': sectionOf(agents, headingsOf(agents, 2)[0] ?? ''),
    'README.md': openingOf(readme),
    'CONTRIBUTING.md': openingOf(contributing),
  }

  // Act
  const documentsWithoutThePurpose = Object.entries(whereEachIsReadFirst)
    .filter(([, firstPart]) => !onOneLine(firstPart).includes(PURPOSE))
    .map(([document]) => document)

  // Assert
  expect(documentsWithoutThePurpose).toEqual([])
})

// protects=a visitor who opens the Principles page to learn what the site is for reads the purpose first, and is not told
// the site is for someone else (#826); fails_when=the section opens with another sentence or says "for developers";
// no_claim=the principles under the other headings of the page
test('the Principles page opens "What the site is for" with the purpose sentence and says it to every visitor, never "for developers"', () => {
  // Arrange
  const about = readFileSync('content/about.mdx', 'utf8')

  // Act
  const whatTheSiteIsFor = onOneLine(
    sectionOf(about, '## What the site is for'),
  ).trim()

  // Assert
  expect(whatTheSiteIsFor.startsWith(PURPOSE)).toBe(true)
  expect(whatTheSiteIsFor).toContain('Whether you build software or not')
  expect(whatTheSiteIsFor).toContain('give that name to a coding agent')
  expect(whatTheSiteIsFor).not.toContain('for developers')
})

test('AGENTS.md opens with the core concept of CLAUDE.md, word for word, so that every agent starts from the same one, and then sends it on to CLAUDE.md and DESIGN.md', () => {
  // Arrange
  const claude = readFileSync('CLAUDE.md', 'utf8')
  const agents = readFileSync('AGENTS.md', 'utf8')

  // Act
  const sections = headingsOf(agents, 2)
  const agentsConcept = sectionOf(agents, '## The core concept')
  const claudeConcept = sectionOf(claude, '## The core concept')
  const rules = onOneLine(sectionOf(agents, '## Where the rules are'))

  // Assert
  expect(headingsOf(claude, 2)[0]).toBe('## The core concept')
  expect(sections).toEqual(['## The core concept', '## Where the rules are'])
  expect(agentsConcept.length).toBeGreaterThan(1000)
  expect(agentsConcept).toBe(claudeConcept)
  expect(rules).toContain(
    '`CLAUDE.md` holds what is particular to this codebase',
  )
  expect(rules).toContain('`DESIGN.md` holds the design values and rules')
})

test('every file that CLAUDE.md names with a folder exists, and so does each folder of its layout, so that no agent is sent to a place that is gone', () => {
  // Arrange
  const claude = readFileSync('CLAUDE.md', 'utf8')
  const inBackticks = [...claude.matchAll(/`([^`\n]+)`/gu)].map(
    (match) => match[1] ?? '',
  )

  // Act
  // A path with a placeholder (`<entry-id>`) or a star names a family of files, and an address starts with a slash
  const paths = inBackticks.filter(
    (name) =>
      /^[\w.-]+(?:\/[\w.[\]-]+)*(?:\/|\.(?:json|md|ts|tsx|css))$/u.test(name) &&
      name.includes('/'),
  )
  // What git ignores stands on some machines only, and the build writes its own folders
  const notInTheRepository = new Set([
    'reference/',
    '.gstack/',
    '.vercel/',
    'dist/',
    'api/_mcp-server.mjs',
  ])
  const missing = paths.filter(
    (path) => !notInTheRepository.has(path) && !existsSync(path),
  )

  // Assert
  expect(paths.length).toBeGreaterThan(30)
  expect(missing).toEqual([])
})
