import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { PURPOSE } from '../../../lib/site.ts'
import { sourcesLeftOutOfStyles } from '../../../specimens/specimen-styles.ts'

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

/**
 * Gives the SHA-256 of a text, so that a test holds a long text word for word without repeating it.
 *
 * @param text - The text.
 * @returns The digest in hexadecimal.
 */
function digestOf(text: string): string {
  return createHash('sha256').update(text).digest('hex')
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

test('an agent or a contributor reads the purpose sentence first in every document it starts from: the first section of PRODUCT_GOAL.md, CLAUDE.md and AGENTS.md, and the opening of README.md, CONTRIBUTING.md and PR_CYCLE.md', () => {
  // Arrange
  const goal = readFileSync('PRODUCT_GOAL.md', 'utf8')
  const claude = readFileSync('CLAUDE.md', 'utf8')
  const agents = readFileSync('AGENTS.md', 'utf8')
  const readme = readFileSync('README.md', 'utf8')
  const contributing = readFileSync('CONTRIBUTING.md', 'utf8')
  const cycle = readFileSync('PR_CYCLE.md', 'utf8')
  const whereEachIsReadFirst = {
    'PRODUCT_GOAL.md': sectionOf(goal, headingsOf(goal, 2)[0] ?? ''),
    'CLAUDE.md': sectionOf(claude, headingsOf(claude, 2)[0] ?? ''),
    'AGENTS.md': sectionOf(agents, headingsOf(agents, 2)[0] ?? ''),
    'README.md': openingOf(readme),
    'CONTRIBUTING.md': openingOf(contributing),
    'PR_CYCLE.md': openingOf(cycle),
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

test('CLAUDE.md opens, before its rules, with "The purpose: decide by it": the question every judgement asks, the owner\'s example of ARIA and accessibility, the three lines the agents take from it and where the whole text is, in under 30 lines', () => {
  // Arrange
  const claude = readFileSync('CLAUDE.md', 'utf8')

  // Act
  const firstSections = headingsOf(claude, 2).slice(0, 2)
  const purpose = sectionOf(claude, '## The purpose: decide by it')
  const purposeOnOneLine = onOneLine(purpose)
  const lines = purpose.trim().split('\n').length

  // Assert
  expect(firstSections).toEqual(['## The purpose: decide by it', '## Never'])
  expect(purposeOnOneLine).toContain(
    '**Design World is where you find the name of a design or a UI part that you have seen and cannot name.**',
  )
  expect(purposeOnOneLine).toContain(
    "The purpose is the principle of every judgement, the owner's and every agent's. Before a feature, an issue, a rule, a check or a review finding is taken on, ask: **what does this do for a person who is looking for a name?**",
  )
  expect(purposeOnOneLine).toContain(
    'Work that does one of these is done well. Work that does none of them is not needed here, however good a practice it is elsewhere, and it is declined with the purpose as the reason.',
  )
  expect(purposeOnOneLine).toContain(
    "The owner's own example (2026-12-11): this is no public-service site, so ARIA attributes and accessibility conformance for their own sake are not needed.",
  )
  expect(purposeOnOneLine).toContain(
    'What the agents take from it: - Needed: a search that finds an entry from a description in everyday words;',
  )
  expect(purposeOnOneLine).toContain(
    "- A name is never invented: the purpose is the real name, so an entry's name is a word that a source holds.",
  )
  expect(purposeOnOneLine).toContain(
    '- What a visitor with a mouse, a finger or a keyboard sees and feels counts. What only a screen reader or an audit tool would notice does not.',
  )
  expect(purposeOnOneLine).toContain(
    '`PRODUCT_GOAL.md` ("The purpose") holds the whole text and the owner\'s words.',
  )
  expect(lines).toBeLessThan(30)
})

test('AGENTS.md opens with the same section as CLAUDE.md, word for word, and then sends an agent on to CLAUDE.md, PR_CYCLE.md and DESIGN.md', () => {
  // Arrange
  const claude = readFileSync('CLAUDE.md', 'utf8')
  const agents = readFileSync('AGENTS.md', 'utf8')

  // Act
  const sections = headingsOf(agents, 2)
  const agentsPurpose = sectionOf(agents, '## The purpose: decide by it')
  const claudePurpose = sectionOf(claude, '## The purpose: decide by it')
  const rules = onOneLine(sectionOf(agents, '## Where the rules are'))

  // Assert
  expect(sections).toEqual([
    '## The purpose: decide by it',
    '## Where the rules are',
  ])
  expect(agentsPurpose.length).toBeGreaterThan(1000)
  expect(agentsPurpose).toBe(claudePurpose)
  expect(rules).toContain('`CLAUDE.md` holds every rule of this repository')
  expect(rules).toContain(
    '`PR_CYCLE.md` is the procedure every pull request follows',
  )
  expect(rules).toContain('`DESIGN.md` holds the design values and rules')
})

test("PRODUCT_GOAL.md opens with the purpose and its question, then the owner's words of 2026-12-11 as spoken, then the goal of 2026-12-04 with the amendment of 2026-12-11, and keeps the purpose, the words and the prompt word for word", () => {
  // Arrange
  const goal = readFileSync('PRODUCT_GOAL.md', 'utf8')

  // Act
  const sections = headingsOf(goal, 2)
  const purposeSection = sectionOf(goal, '## The purpose').trim()
  const purpose = onOneLine(purposeSection)
  const decide = onOneLine(sectionOf(goal, '### Decide by it'))
  const preface = onOneLine(
    sectionOf(goal, '## The goal of 2026-12-04').split('```text')[0] ?? '',
  )
  const textBlocks = [...goal.matchAll(/```text\n([\s\S]*?)\n```/gu)].map(
    (match) => digestOf(match[1] ?? ''),
  )

  // Assert
  expect(sections).toEqual([
    '## The purpose',
    "## The owner's words of 2026-12-11",
    '## The goal of 2026-12-04',
  ])
  expect(headingsOf(goal, 3)).toEqual([
    '### Decide by it',
    '### After version 1',
  ])
  expect(purpose).toContain(
    '**Design World is where you find the name of a design or a UI part that you have seen and cannot name.**',
  )
  expect(purpose).toContain(
    'This site is that page. A person describes the thing in their own words, or sees it running, and learns its name.',
  )
  expect(decide).toContain(
    'Before a feature, an issue, a rule, a check or a review finding is taken on, ask: **what does this do for a person who is looking for a name?**',
  )
  expect(decide).toContain(
    "The owner's own example (2026-12-11): this is no public-service site, so ARIA attributes and accessibility conformance for their own sake are not needed.",
  )
  expect(preface).toContain(
    "Amended on 2026-12-11 at the owner's request: the purpose (above) is the principle of every judgement, the owner's and every agent's.",
  )
  // The section as #798 gave it, written from the owner's words: a change of a word is a change of the purpose
  expect(digestOf(purposeSection)).toBe(
    'bf51361d50b2598e246acf09a4792f5b51745d914d7fe9d1a1580fc8b417f76d',
  )
  // The owner's words of 2026-12-11, then the prompt of 2026-12-04, each as it was given
  expect(textBlocks).toEqual([
    'e73d2a0b2a2376e362cefd6bb9e38e1f09c9b0d62799aeb3cd96be62784c6d28',
    'e19f2285316bf4d29022e8fd79bf45a615669d231e2acd18fb71029211817360',
  ])
})

test('the rule of the checks reads the same in PRODUCT_GOAL.md, CLAUDE.md ("Never" and "Code rules"), PR_CYCLE.md and CONTRIBUTING.md: a check that serves the purpose is never weakened, and one that does not is removed whole, for the purpose\'s reason', () => {
  // Arrange
  const goal = readFileSync('PRODUCT_GOAL.md', 'utf8')
  const claude = readFileSync('CLAUDE.md', 'utf8')
  const cycle = readFileSync('PR_CYCLE.md', 'utf8')
  const contributing = readFileSync('CONTRIBUTING.md', 'utf8')
  const placesOfTheRule = {
    'PRODUCT_GOAL.md, the preface of the goal': sectionOf(
      goal,
      '## The goal of 2026-12-04',
    ).split('```text')[0],
    'CLAUDE.md, Never': sectionOf(claude, '## Never'),
    'CLAUDE.md, Code rules': sectionOf(claude, '## Code rules'),
    'PR_CYCLE.md, Rules that hold in every pull request': sectionOf(
      cycle,
      '### Rules that hold in every pull request',
    ),
    'CONTRIBUTING.md, Rules before you change anything': sectionOf(
      contributing,
      '## Rules before you change anything',
    ),
  }

  // Act
  const placesWithoutTheRule = Object.entries(placesOfTheRule)
    .filter(
      ([, text]) =>
        !onOneLine(text ?? '').includes(
          'A check that serves the purpose is never weakened, silenced or skipped (fallow at its defaults, no baseline, no suppression, no skipped test). A check that does not serve the purpose is removed whole, in a pull request whose issue names the purpose as the reason.',
        ),
    )
    .map(([place]) => place)

  // Assert
  expect(placesWithoutTheRule).toEqual([])
})

test('no paragraph or list item of the documents an agent reads says that no check is removed or weakened without the one exception, a check that does not serve the purpose, so that the documents hold one rule of the checks', () => {
  // Arrange
  const documents = [
    'AGENTS.md',
    'CLAUDE.md',
    'CONTRIBUTING.md',
    'PR_CYCLE.md',
    'README.md',
  ]

  // Act
  const blocksWithoutTheException = documents.flatMap((document) =>
    readFileSync(document, 'utf8')
      // A paragraph ends at a blank line, and a list item at the next item
      .split(/\n\s*\n|\n(?=\s*(?:- |\d+\. ))/u)
      .map((block) => onOneLine(block))
      .filter(
        (block) =>
          /No check is (?:removed or )?weakened/u.test(block) &&
          !block.includes('does not serve the purpose'),
      )
      .map((block) => `${document}: ${block.slice(0, 80)}`),
  )

  // Assert
  expect(blocksWithoutTheException).toEqual([])
})

test("AGENTS.md and product-purpose.test.ts stand in the pre-gate's list of root files, and Tailwind reads no class from AGENTS.md, as from every document at the root", () => {
  // Arrange
  const pregate: { strays: { allow: string[] } } = JSON.parse(
    readFileSync('.gstack/pregate.json', 'utf8'),
  )

  // Act
  const leftOutOfStyles = sourcesLeftOutOfStyles('/project')

  // Assert
  expect(pregate.strays.allow).toContain('AGENTS.md')
  expect(pregate.strays.allow).toContain(
    'tests/guards/documents/product-purpose.test.ts',
  )
  expect(leftOutOfStyles).toContain('/project/AGENTS.md')
})
