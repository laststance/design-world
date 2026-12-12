import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { afterEach, expect, test } from 'vitest'

import {
  headingsOf,
  parseVersionRecord,
  parseVisualReview,
  readVersionRecords,
  reviewRecordProblems,
  versionOfFileName,
  versionRecordProblems,
  versionsListed,
  visualReviewComment,
  visualReviewFromComment,
} from './review-record.ts'

/** The projects the tests built, removed after each test. */
const projects: string[] = []

afterEach(() => {
  // Each project the test built goes, so that no folder is left in the temporary folder
  for (const project of projects.splice(0)) {
    rmSync(project, { recursive: true })
  }
})

/**
 * Builds a project folder that holds the given files.
 *
 * @param files - Each file's path from the project's root, and its text.
 * @returns The folder's path.
 */
function projectWith(files: Readonly<Record<string, string>>): string {
  const project = mkdtempSync(join(tmpdir(), 'design-world-reviews-'))
  projects.push(project)
  // Each file is written under its folders
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(project, path)), { recursive: true })
    writeFileSync(join(project, path), text)
  }
  return project
}

/** A version file that is sound: one finding of each way a finding stands. */
const SOUND_VERSION = {
  version: 1,
  date: '2026-12-06',
  commit: 'a'.repeat(40),
  counts: {
    'design-review': 2,
    'visual-lint': 1,
    'web-designer': 1,
    'make-interfaces-feel-better': 0,
  },
  findings: [
    {
      id: 'pr70-dr-1',
      review: 'design-review',
      severity: 'medium',
      page: '/atlas/components/drawer',
      width: 390,
      sentence: 'The close control sits under the top bar.',
      evidence: 'The control starts at y=40 and the bar ends at y=64.',
      status: 'fixed',
      fixedBy: 71,
    },
    {
      id: 'pr70-dr-2',
      review: 'design-review',
      severity: 'polish',
      page: '/atlas',
      width: 1280,
      sentence: 'The rows lift by 3px, which is one more than the others.',
      evidence: 'Measured at 1280: translateY(-3px) against -2px.',
      status: 'fixed-with-rule',
      fixedBy: 72,
      rule: { heading: 'Patterns', test: 'design-document.test.ts' },
    },
    {
      id: 'v1-vl-1',
      review: 'visual-lint',
      severity: 'high',
      page: '/licence',
      width: 768,
      sentence: 'The links are wider than the window.',
      evidence: 'scrollWidth 801 against clientWidth 768.',
      status: 'declined',
      reason: 'The licence text is the owner’s and its line is kept whole.',
    },
    {
      id: 'v1-wd-1',
      review: 'web-designer',
      severity: 'polish',
      page: '/',
      width: 1280,
      sentence: 'The home page has no second heading level.',
      evidence: 'Screenshot home-1280.png.',
      status: 'open',
    },
  ],
}

/** The headings of a DESIGN.md that the sound version's rule can name. */
const DESIGN_WITH_PATTERNS = '# Design\n\n## Rules\n\n## Patterns\n'

test('reads a version file with its four counts and each finding in the way it stands', () => {
  // Arrange
  const text = JSON.stringify(SOUND_VERSION)

  // Act
  const record = parseVersionRecord('reviews/v1.json', text)

  // Assert
  expect(record.version).toBe(1)
  expect(record.findings.map((finding) => finding.status)).toEqual([
    'fixed',
    'fixed-with-rule',
    'declined',
    'open',
  ])
  expect(record.counts['design-review']).toBe(2)
})

test('reads the pages a version round opened, which the release gate holds to the round, and refuses an empty list of pages', () => {
  // Arrange
  const withPages = JSON.stringify({
    ...SOUND_VERSION,
    pages: ['/', '/atlas/components/drawer', '/specimens/drawer--push'],
  })
  const withNoPage = JSON.stringify({ ...SOUND_VERSION, pages: [] })

  // Act
  const record = parseVersionRecord('reviews/v1.json', withPages)
  const read = (): unknown => parseVersionRecord('reviews/v1.json', withNoPage)

  // Assert
  expect(record.pages).toEqual([
    '/',
    '/atlas/components/drawer',
    '/specimens/drawer--push',
  ])
  expect(read).toThrow('pages')
})

test('refuses a version file with a key it does not know, so that a misspelt field is not silently dropped', () => {
  // Arrange
  const text = JSON.stringify({ ...SOUND_VERSION, commits: 'a' })

  // Act
  const read = (): unknown => parseVersionRecord('reviews/v1.json', text)

  // Assert
  expect(read).toThrow('reviews/v1.json:')
  expect(read).toThrow('commits')
})

test('refuses a finding at a width the reviews do not use', () => {
  // Arrange
  const [first, ...others] = SOUND_VERSION.findings
  const text = JSON.stringify({
    ...SOUND_VERSION,
    findings: [{ ...first, width: 1024 }, ...others],
  })

  // Act
  const read = (): unknown => parseVersionRecord('reviews/v1.json', text)

  // Assert
  expect(read).toThrow('findings')
})

test('refuses a version file that uses one finding id twice', () => {
  // Arrange
  const [first, second, ...others] = SOUND_VERSION.findings
  const text = JSON.stringify({
    ...SOUND_VERSION,
    findings: [first, { ...second, id: 'pr70-dr-1' }, ...others],
  })

  // Act
  const read = (): unknown => parseVersionRecord('reviews/v1.json', text)

  // Assert
  expect(read).toThrow('The id pr70-dr-1 is used twice.')
})

test('refuses a finding whose id carries the letters of another review than the one it stands under', () => {
  // Arrange
  const [first, ...others] = SOUND_VERSION.findings
  const text = JSON.stringify({
    ...SOUND_VERSION,
    findings: [{ ...first, id: 'pr70-vl-1' }, ...others],
  })

  // Act
  const read = (): unknown => parseVersionRecord('reviews/v1.json', text)

  // Assert
  expect(read).toThrow(
    'The id pr70-vl-1 does not hold the letters of design-review (dr).',
  )
})

test('refuses a version file whose count of a review is not the number of its findings', () => {
  // Arrange
  const text = JSON.stringify({
    ...SOUND_VERSION,
    counts: { ...SOUND_VERSION.counts, 'visual-lint': 3 },
  })

  // Act
  const read = (): unknown => parseVersionRecord('reviews/v1.json', text)

  // Assert
  expect(read).toThrow('visual-lint counts 3 findings and the version lists 1.')
})

test('refuses a declined finding that gives no reason, or only blank words', () => {
  // Arrange
  const declined = SOUND_VERSION.findings[2]
  const withNoReason = JSON.stringify({
    ...SOUND_VERSION,
    findings: [
      SOUND_VERSION.findings[0],
      SOUND_VERSION.findings[1],
      { ...declined, reason: undefined },
      SOUND_VERSION.findings[3],
    ],
  })
  const withBlankReason = JSON.stringify({
    ...SOUND_VERSION,
    findings: [
      SOUND_VERSION.findings[0],
      SOUND_VERSION.findings[1],
      { ...declined, reason: '   ' },
      SOUND_VERSION.findings[3],
    ],
  })

  // Act
  const readWithNoReason = (): unknown =>
    parseVersionRecord('reviews/v1.json', withNoReason)
  const readWithBlankReason = (): unknown =>
    parseVersionRecord('reviews/v1.json', withBlankReason)

  // Assert
  expect(readWithNoReason).toThrow('reason')
  expect(readWithBlankReason).toThrow('reason')
})

test('refuses a fixed-with-rule finding that names no test and says nothing of why, and one that names a test and a reason both', () => {
  // Arrange
  const ruleFinding = SOUND_VERSION.findings[1]
  const rest = [
    SOUND_VERSION.findings[0],
    SOUND_VERSION.findings[2],
    SOUND_VERSION.findings[3],
  ]
  const withNoTestAndNoReason = JSON.stringify({
    ...SOUND_VERSION,
    findings: [
      { ...ruleFinding, rule: { heading: 'Patterns', test: null } },
      ...rest,
    ],
  })
  const withTestAndReason = JSON.stringify({
    ...SOUND_VERSION,
    findings: [
      {
        ...ruleFinding,
        rule: {
          heading: 'Patterns',
          test: 'design-document.test.ts',
          untested: 'Nothing to measure.',
        },
      },
      ...rest,
    ],
  })

  // Act
  const readWithNoTest = (): unknown =>
    parseVersionRecord('reviews/v1.json', withNoTestAndNoReason)
  const readWithBoth = (): unknown =>
    parseVersionRecord('reviews/v1.json', withTestAndReason)

  // Assert
  expect(readWithNoTest).toThrow(
    'A rule with no test says why it cannot be measured',
  )
  expect(readWithBoth).toThrow('A rule with a test has no "untested" reason.')
})

test('accepts a fixed-with-rule finding that has no test and says why the rule cannot be measured', () => {
  // Arrange
  const ruleFinding = SOUND_VERSION.findings[1]
  const text = JSON.stringify({
    ...SOUND_VERSION,
    findings: [
      {
        ...ruleFinding,
        rule: {
          heading: 'Patterns',
          test: null,
          untested: 'It is a matter of taste, which no number holds.',
        },
      },
      SOUND_VERSION.findings[0],
      SOUND_VERSION.findings[2],
      SOUND_VERSION.findings[3],
    ],
  })

  // Act
  const record = parseVersionRecord('reviews/v1.json', text)

  // Assert
  expect(record.findings).toHaveLength(4)
})

test('finds a fixed-with-rule finding whose DESIGN.md heading is not in DESIGN.md', () => {
  // Arrange
  const record = parseVersionRecord(
    'reviews/v1.json',
    JSON.stringify(SOUND_VERSION),
  )

  // Act
  const problems = versionRecordProblems('reviews/v1.json', record, {
    headings: new Set(['Rules']),
    fileExists: () => true,
    listedVersions: new Set(),
  })

  // Assert
  expect(problems).toEqual([
    'reviews/v1.json: pr70-dr-2 names the DESIGN.md heading "Patterns", which DESIGN.md does not have.',
  ])
})

test('finds a fixed-with-rule finding whose test file does not exist', () => {
  // Arrange
  const record = parseVersionRecord(
    'reviews/v1.json',
    JSON.stringify(SOUND_VERSION),
  )

  // Act
  const problems = versionRecordProblems('reviews/v1.json', record, {
    headings: new Set(['Patterns']),
    fileExists: () => false,
    listedVersions: new Set(),
  })

  // Assert
  expect(problems).toEqual([
    'reviews/v1.json: pr70-dr-2 names the test design-document.test.ts, which is not a file.',
  ])
})

test('finds an open finding in a version that the changelog lists, and none in a version it does not list', () => {
  // Arrange
  const record = parseVersionRecord(
    'reviews/v1.json',
    JSON.stringify(SOUND_VERSION),
  )
  const context = {
    headings: new Set(['Patterns']),
    fileExists: () => true,
  }

  // Act
  const listed = versionRecordProblems('reviews/v1.json', record, {
    ...context,
    listedVersions: new Set([1]),
  })
  const notListed = versionRecordProblems('reviews/v1.json', record, {
    ...context,
    listedVersions: new Set([2]),
  })

  // Assert
  expect(listed).toEqual([
    'reviews/v1.json: v1-wd-1 is open in the released version v1: close it as fixed, fixed-with-rule or declined.',
  ])
  expect(notListed).toEqual([])
})

test('lists the versions of a changelog written as headings, table rows or list items', () => {
  // Arrange
  const changelog = [
    '# Changelog',
    '',
    '## v3',
    '',
    '| Version | Entries |',
    '| ------- | ------- |',
    '| v2 | 60 |',
    '| [v1](https://example.org) | 400 |',
    '',
    '- v4: four reviews',
    'Words about v9 in a sentence do not list it.',
  ].join('\n')

  // Act
  const versions = versionsListed(changelog)

  // Assert
  expect(versions.toSorted()).toEqual([1, 2, 3, 4])
})

test('reads the headings of a document without their marks', () => {
  // Arrange
  const document = '# Design\n\nText.\n\n## The pill\n\n### Link rows  \n'

  // Act
  const headings = headingsOf(document)

  // Assert
  expect([...headings]).toEqual(['Design', 'The pill', 'Link rows'])
})

test('reads the number of a version from the name of its file, and nothing from another name', () => {
  // Arrange
  const names = ['v1.json', 'v12.json', 'v0.json', 'v1.md', 'notes.json']

  // Act
  const versions = names.map(versionOfFileName)

  // Assert
  expect(versions).toEqual([1, 12, undefined, undefined, undefined])
})

test('has no version file to read while no version has been released with a round', () => {
  // Arrange
  const project = projectWith({ 'DESIGN.md': DESIGN_WITH_PATTERNS })

  // Act
  const records = readVersionRecords(project)

  // Assert
  expect(records).toEqual([])
})

test('reads the version files in the order of their versions, not of their names', () => {
  // Arrange
  const project = projectWith({
    'reviews/v10.json': JSON.stringify({
      ...SOUND_VERSION,
      version: 10,
      findings: [],
      counts: {
        'design-review': 0,
        'visual-lint': 0,
        'web-designer': 0,
        'make-interfaces-feel-better': 0,
      },
    }),
    'reviews/v2.json': JSON.stringify({
      ...SOUND_VERSION,
      version: 2,
      findings: [],
      counts: {
        'design-review': 0,
        'visual-lint': 0,
        'web-designer': 0,
        'make-interfaces-feel-better': 0,
      },
    }),
  })

  // Act
  const records = readVersionRecords(project)

  // Assert
  expect(records.map(({ file }) => file)).toEqual([
    'reviews/v2.json',
    'reviews/v10.json',
  ])
})

test('refuses a file in the folder of the version files that is no v<N>.json, and a file whose version is not its name’s', () => {
  // Arrange
  const stray = projectWith({ 'reviews/notes.md': 'words' })
  const mislabelled = projectWith({
    'reviews/v2.json': JSON.stringify(SOUND_VERSION),
  })

  // Act
  const readStray = (): unknown => readVersionRecords(stray)
  const readMislabelled = (): unknown => readVersionRecords(mislabelled)

  // Assert
  expect(readStray).toThrow('reviews/notes.md is no version file')
  expect(readMislabelled).toThrow(
    'reviews/v2.json holds version 1: the name says 2.',
  )
})

test('checks a project’s version files against its DESIGN.md, its files and its CHANGELOG.md, which counts only when it exists', () => {
  // Arrange
  const withChangelog = projectWith({
    'DESIGN.md': DESIGN_WITH_PATTERNS,
    'design-document.test.ts': '',
    'CHANGELOG.md': '## v1\n',
    'reviews/v1.json': JSON.stringify(SOUND_VERSION),
  })
  const withoutChangelog = projectWith({
    'DESIGN.md': DESIGN_WITH_PATTERNS,
    'design-document.test.ts': '',
    'reviews/v1.json': JSON.stringify(SOUND_VERSION),
  })

  // Act
  const problemsWithChangelog = reviewRecordProblems(withChangelog)
  const problemsWithoutChangelog = reviewRecordProblems(withoutChangelog)

  // Assert
  expect(problemsWithChangelog).toEqual([
    'reviews/v1.json: v1-wd-1 is open in the released version v1: close it as fixed, fixed-with-rule or declined.',
  ])
  expect(problemsWithoutChangelog).toEqual([])
})

test('holds a version that is about to be released to its file: written, and with no finding open, though the changelog does not list it yet', () => {
  // Arrange
  const project = projectWith({
    'DESIGN.md': DESIGN_WITH_PATTERNS,
    'design-document.test.ts': '',
    'reviews/v1.json': JSON.stringify(SOUND_VERSION),
  })

  // Act
  const problemsOfTheVersionWritten = reviewRecordProblems(project, 1)
  const problemsOfAVersionNotWritten = reviewRecordProblems(project, 2)

  // Assert
  expect(problemsOfTheVersionWritten).toEqual([
    'reviews/v1.json: v1-wd-1 is open in the released version v1: close it as fixed, fixed-with-rule or declined.',
  ])
  expect(problemsOfAVersionNotWritten).toEqual([
    'reviews/v2.json is not written: the version has had no round recorded.',
  ])
})

test('the version files of this project are sound', () => {
  // Arrange
  const projectRoot = process.cwd()

  // Act
  const problems = reviewRecordProblems(projectRoot)

  // Assert
  expect(problems).toEqual([])
})

/** A visual review of a merged pull request, sound. */
const SOUND_REVIEW = {
  commit: 'b'.repeat(40),
  pages: ['/atlas/components/drawer', '/specimens/drawer--push'],
  reviews: {
    'design-review': {
      count: 1,
      findings: [
        {
          id: 'pr80-dr-1',
          severity: 'medium',
          page: '/atlas/components/drawer',
          width: 390,
          sentence: 'The close control sits under the top bar.',
          evidence: 'The control starts at y=40 and the bar ends at y=64.',
        },
      ],
    },
    'visual-lint': { count: 0, findings: [] },
    'web-designer': { count: 0, findings: [] },
    'make-interfaces-feel-better': { count: 0, findings: [] },
  },
}

test('writes the comment of a visual review with its fixed heading, one line of numbers and the record as a fenced JSON block', () => {
  // Arrange
  const review = parseVisualReview(JSON.stringify(SOUND_REVIEW))

  // Act
  const comment = visualReviewComment(review)

  // Assert
  expect(comment.split('\n').slice(0, 5)).toEqual([
    '## Visual review of the deployed pages',
    '',
    `Commit ${'b'.repeat(40)}, 2 pages. Findings: design-review 1, visual-lint 0, web-designer 0, make-interfaces-feel-better 0.`,
    '',
    '```json',
  ])
})

test('reads a visual review back out of the comment that holds it', () => {
  // Arrange
  const review = parseVisualReview(JSON.stringify(SOUND_REVIEW))
  const comment = visualReviewComment(review)

  // Act
  const readBack = visualReviewFromComment(comment)

  // Assert
  expect(readBack?.reviews['design-review'].findings[0]?.id).toBe('pr80-dr-1')
  expect(readBack?.commit).toBe('b'.repeat(40))
})

test('takes a comment under another heading, or with no JSON block, for no record', () => {
  // Arrange
  const otherHeading = '## Production QA\n\n```json\n{}\n```\n'
  const noBlock = '## Visual review of the deployed pages\n\nNothing yet.\n'

  // Act
  const fromOtherHeading = visualReviewFromComment(otherHeading)
  const fromNoBlock = visualReviewFromComment(noBlock)

  // Assert
  expect(fromOtherHeading).toBeUndefined()
  expect(fromNoBlock).toBeUndefined()
})

test('refuses a visual review whose count of a review is not the number of its findings', () => {
  // Arrange
  const text = JSON.stringify({
    ...SOUND_REVIEW,
    reviews: {
      ...SOUND_REVIEW.reviews,
      'design-review': { ...SOUND_REVIEW.reviews['design-review'], count: 2 },
    },
  })

  // Act
  const read = (): unknown => parseVisualReview(text)

  // Assert
  expect(read).toThrow('design-review says 2 findings and lists 1.')
})

test('refuses a visual review that files a finding under a review whose letters its id does not carry, or that gives no page', () => {
  // Arrange
  const [finding] = SOUND_REVIEW.reviews['design-review'].findings
  const misfiled = JSON.stringify({
    ...SOUND_REVIEW,
    reviews: {
      ...SOUND_REVIEW.reviews,
      'design-review': {
        count: 1,
        findings: [{ ...finding, id: 'pr80-wd-1' }],
      },
    },
  })
  const noPages = JSON.stringify({ ...SOUND_REVIEW, pages: [] })

  // Act
  const readMisfiled = (): unknown => parseVisualReview(misfiled)
  const readNoPages = (): unknown => parseVisualReview(noPages)

  // Assert
  expect(readMisfiled).toThrow(
    'The id pr80-wd-1 does not hold the letters of design-review (dr).',
  )
  expect(readNoPages).toThrow('pages')
})
