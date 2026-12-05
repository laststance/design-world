import { expect, test } from 'vitest'

import { CatalogError } from './catalog.ts'
import { formatVersion, parseChangelog, readChangelog } from './changelog.ts'
import type { ChangelogVersion } from './changelog.ts'

/** A version of the file, as the format writes it: the sample the tests below change one line of. */
const V2 = `## v2 (2026-12-07)

- Commit: 8f3a2c1
- Entries: 5
- Variants: 7
- Areas: 2 of 14
- Findings:
  - /design-review: 4
  - /visual-lint: 0
  - web-designer agent: 2
  - /make-interfaces-feel-better: 1

### Entries by area

- components: 3
- layout: 2

### Names added

- components: Toast
- layout: Card grid; Sidebar
`

/** The oldest version: no review has run for it. */
const BASELINE = `## Baseline (2026-12-03)

- Commit: 35b1790
- Entries: 2
- Variants: 4
- Areas: 1 of 12
- Findings:
  - /design-review: not run
  - /visual-lint: not run
  - web-designer agent: not run
  - /make-interfaces-feel-better: not run

### Entries by area

- components: 2

### Names added

- components: Drawer; Modal
`

/**
 * Reads the problems a wrong file fails with.
 *
 * @param text - The changelog's text.
 * @returns Each problem as its code, its place and its message.
 */
function problemsOf(text: string): string[] {
  try {
    parseChangelog(text)
  } catch (error) {
    // Only the catalog's error carries problems; any other failure is a bug of the parser
    if (error instanceof CatalogError) {
      return error.problems.map(
        ({ code, key, message }) => `${code} ${key}: ${message}`,
      )
    }
    throw error
  }
  return []
}

test('reads a version’s commit, counts, four reviews, entries by area and names added from the file’s lines', () => {
  // Arrange
  const text = `# Changelog\n\nSome words about the file.\n\n${V2}\n${BASELINE}`

  // Act
  const { versions } = parseChangelog(text)

  // Assert
  expect(versions).toEqual([
    {
      label: 'v2',
      date: '2026-12-07',
      commit: '8f3a2c1',
      entryCount: 5,
      variantCount: 7,
      liveAreaCount: 2,
      areaCount: 14,
      findings: {
        'design-review': 4,
        'visual-lint': 0,
        'web-designer': 2,
        'make-interfaces-feel-better': 1,
      },
      entriesByArea: [
        { area: 'components', count: 3 },
        { area: 'layout', count: 2 },
      ],
      added: [
        { area: 'components', names: ['Toast'] },
        { area: 'layout', names: ['Card grid', 'Sidebar'] },
      ],
    },
    {
      label: 'Baseline',
      date: '2026-12-03',
      commit: '35b1790',
      entryCount: 2,
      variantCount: 4,
      liveAreaCount: 1,
      areaCount: 12,
      findings: {
        'design-review': 'not run',
        'visual-lint': 'not run',
        'web-designer': 'not run',
        'make-interfaces-feel-better': 'not run',
      },
      entriesByArea: [{ area: 'components', count: 2 }],
      added: [{ area: 'components', names: ['Drawer', 'Modal'] }],
    },
  ])
})

test('the changelog on disk ends with the baseline the goal records: main at 35b1790 with 2 entries, 4 variants and 1 of 12 areas, and no review run', () => {
  // Arrange
  const projectRoot = process.cwd()

  // Act
  const baseline = readChangelog(projectRoot).versions.at(-1)

  // Assert
  expect(baseline).toEqual({
    label: 'Baseline',
    date: '2026-12-03',
    commit: '35b1790',
    entryCount: 2,
    variantCount: 4,
    liveAreaCount: 1,
    areaCount: 12,
    findings: {
      'design-review': 'not run',
      'visual-lint': 'not run',
      'web-designer': 'not run',
      'make-interfaces-feel-better': 'not run',
    },
    entriesByArea: [{ area: 'components', count: 2 }],
    added: [{ area: 'components', names: ['Drawer', 'Modal'] }],
  })
})

test('writes a version the way the file holds it, and reads that text back as the same version', () => {
  // Arrange
  const version: ChangelogVersion = {
    label: 'v3',
    date: '2026-12-08',
    commit: 'abc1234',
    entryCount: 3,
    variantCount: 3,
    liveAreaCount: 2,
    areaCount: 14,
    findings: {
      'design-review': 'not run',
      'visual-lint': 7,
      'web-designer': 'not run',
      'make-interfaces-feel-better': 0,
    },
    entriesByArea: [
      { area: 'components', count: 1 },
      { area: 'motion', count: 2 },
    ],
    added: [{ area: 'motion', names: ['Easing', 'Spring'] }],
  }

  // Act
  const text = formatVersion(version)

  // Assert
  expect(text).toBe(`## v3 (2026-12-08)

- Commit: abc1234
- Entries: 3
- Variants: 3
- Areas: 2 of 14
- Findings:
  - /design-review: not run
  - /visual-lint: 7
  - web-designer agent: not run
  - /make-interfaces-feel-better: 0

### Entries by area

- components: 1
- motion: 2

### Names added

- motion: Easing; Spring`)
  expect(parseChangelog(text).versions).toEqual([version])
})

test('refuses to write a name that holds a semicolon, which the file would read as two names', () => {
  // Arrange
  const version: ChangelogVersion = {
    label: 'v1',
    date: '2026-12-06',
    commit: 'abc1234',
    entryCount: 1,
    variantCount: 1,
    liveAreaCount: 1,
    areaCount: 14,
    findings: {
      'design-review': 'not run',
      'visual-lint': 'not run',
      'web-designer': 'not run',
      'make-interfaces-feel-better': 'not run',
    },
    entriesByArea: [{ area: 'components', count: 1 }],
    added: [{ area: 'components', names: ['Drawer; side'] }],
  }

  // Act
  const write = () => formatVersion(version)

  // Assert
  expect(write).toThrow('The name "Drawer; side" holds a semicolon')
})

test('reports a line that is no heading, field, review or list line, with its line number and DW2201', () => {
  // Arrange
  const text = V2.replace('- Variants: 7', 'Variants are 7').replace(
    '- layout: Card grid; Sidebar',
    'layout has Card grid',
  )

  // Act
  const problems = problemsOf(text)

  // Assert
  expect(problems).toContain(
    'DW2201 line 5: "Variants are 7" is no field of a version: write "- Entries: 400", or a review as "  - /visual-lint: 5" under "- Findings:".',
  )
  expect(problems).toContain(
    'DW2201 line 21: "layout has Card grid" is no line of a list: write "- components: 12".',
  )
})

test('reports a heading that is no version, and a section or a review the format does not have, with DW2201', () => {
  // Arrange
  const text = [
    V2.replace('## v2 (2026-12-07)', '## Version two (2026-12-07)'),
    '## v1 (2026-12-06)\n',
    '- Commit: 1111111\n- Entries: 0\n- Variants: 0\n- Areas: 0 of 14\n- Findings:\n  - /design-review: 1\n  - /visual-lint: 1\n  - web-designer agent: 1\n  - /make-interfaces-feel-better: 1\n  - /another-review: 1\n',
    '### Entries by area\n\n### Names added\n\n### Notes\n',
  ].join('\n')

  // Act
  const problems = problemsOf(text)

  // Assert
  expect(problems).toEqual([
    'DW2201 line 1: "## Version two (2026-12-07)" is no heading of a version: write "## v1 (2026-12-06)", or "## Baseline (2026-12-03)" for the oldest.',
    'DW2201 line 40: "### Notes" is no section of a version: the two are "### Entries by area" and "### Names added".',
    'DW2201 line 34: "/another-review" is no review of the site: the four are /design-review, /visual-lint, web-designer agent, /make-interfaces-feel-better.',
  ])
})

test('reports a field or a review that is missing or written twice, with DW2202', () => {
  // Arrange
  const text = V2.replace('- Variants: 7\n', '- Entries: 5\n').replace(
    '  - /visual-lint: 0\n',
    '',
  )

  // Act
  const problems = problemsOf(text)

  // Assert
  expect(problems).toEqual([
    'DW2202 line 5: has "Entries" twice: write each field once.',
    'DW2202 v2: lacks the field "Variants": write "- Variants: …".',
    'DW2202 v2: lacks the review "/visual-lint" under "- Findings:".',
  ])
})

test('reports a section that is missing or written twice, with DW2202', () => {
  // Arrange
  const text = `${V2.replace('### Names added\n\n- components: Toast\n- layout: Card grid; Sidebar\n', '')}\n### Entries by area\n\n- layout: 2\n`

  // Act
  const problems = problemsOf(text)

  // Assert
  expect(problems).toEqual([
    'DW2202 line 19: has the section "Entries by area" twice: write each section once.',
    'DW2202 v2: lacks the section "### Names added".',
  ])
})

test('reports a date that is no day, a commit that is no hash, a count that is no number and areas that are not two numbers, with DW2203', () => {
  // Arrange
  const text = V2.replace('(2026-12-07)', '(2026-02-30)')
    .replace('8f3a2c1', 'main')
    .replace('- Entries: 5', '- Entries: five')
    .replace('- Areas: 2 of 14', '- Areas: 15 of 14')
    .replace('/design-review: 4', '/design-review: many')

  // Act
  const problems = problemsOf(text)

  // Assert
  expect(problems).toEqual([
    'DW2203 line 1: The date "2026-02-30" is no day of the calendar.',
    'DW2203 line 3: The commit is "main", but it is 7 to 40 characters of 0-9 and a-f.',
    'DW2203 line 6: The areas are "15 of 14", but they are two numbers such as "3 of 14", the first not above the second.',
    'DW2203 line 4: The entries is "five", but it is a whole number such as 12.',
    'DW2203 line 8: The findings of a review is "many", but it is a whole number such as 12.',
  ])
})

test('reports versions that are not newest first, a version twice, and a later version of an earlier day, with DW2204', () => {
  // Arrange
  const olderFirst = `${BASELINE}\n${V2}`
  const twice = `${V2}\n${V2}`
  const earlierDay = `${V2.replace('2026-12-07', '2026-12-01')}\n${BASELINE}`

  // Act
  const problemsOfOlderFirst = problemsOf(olderFirst)
  const problemsOfTwice = problemsOf(twice)
  const problemsOfEarlierDay = problemsOf(earlierDay)

  // Assert
  expect(problemsOfOlderFirst).toEqual([
    'DW2204 Baseline: stands above v2, which is not older: write the versions newest first, each once, the Baseline last.',
  ])
  expect(problemsOfTwice).toEqual([
    'DW2204 v2: stands above v2, which is not older: write the versions newest first, each once, the Baseline last.',
  ])
  expect(problemsOfEarlierDay).toEqual([
    'DW2204 v2: is dated 2026-12-01, earlier than Baseline (2026-12-03) below it.',
  ])
})

test('reports an area that does not exist and an area listed twice, with DW2205', () => {
  // Arrange
  const text = V2.replace('- layout: 2\n', '- layouts: 1\n- components: 1\n')

  // Act
  const problems = problemsOf(text)

  // Assert
  expect(problems).toEqual([
    'DW2205 line 16: "layouts" is no area: the Atlas has components, patterns, interactions, layout, typography, color, motion, effects, styles, pages, ux, accessibility, devices, systems.',
    'DW2205 line 17: lists the area "components" twice: put its line together.',
  ])
})

test('reports entries by area that do not add up to the version’s entries, and names added that an area has no room for or that stand twice, with DW2206', () => {
  // Arrange
  const text = V2.replace('- Entries: 5', '- Entries: 6').replace(
    '- components: Toast',
    '- components: Toast; Toast; Drawer; Modal',
  )

  // Act
  const problems = problemsOf(text)

  // Assert
  expect(problems).toEqual([
    'DW2206 v2: has 6 entries, but its areas hold 5.',
    'DW2206 v2: names a name of components twice, or none: write each name once, split by ";".',
    'DW2206 v2: added 4 names to components, which holds 3 entries.',
  ])
})

test('tells every problem of a wrong file at once, so that one run shows all that is to correct', () => {
  // Arrange
  const text = `${V2.replace('8f3a2c1', 'main')}\n${BASELINE.replace('- Areas: 1 of 12', '- Areas: 1 of x')}`

  // Act
  const problems = problemsOf(text)

  // Assert
  expect(problems).toEqual([
    'DW2203 line 3: The commit is "main", but it is 7 to 40 characters of 0-9 and a-f.',
    'DW2203 line 28: The areas are "1 of x", but they are two numbers such as "3 of 14", the first not above the second.',
  ])
})

test('an empty file, or one with an opening and no version, has no versions', () => {
  // Arrange
  const opening = '# Changelog\n\nNothing has shipped yet.\n'

  // Act
  const versions = parseChangelog(opening).versions

  // Assert
  expect(versions).toEqual([])
})
