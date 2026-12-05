import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { CatalogError } from './catalog.ts'
import type { ContentProblem } from './content-problems.ts'
import { AREA_IDS } from './schemas.ts'
import type { AreaId } from './schemas.ts'

/** The changelog's file, from the project's root. */
const CHANGELOG_FILE = 'CHANGELOG.md'

/** What a review that has not run for a version has in place of a number of findings. */
export const NOT_RUN = 'not run'

/**
 * The four reviews every version goes through, in the order the file and the page give them: the id is a key of
 * {@link ChangelogVersion.findings}, the label is how the file names the review.
 */
export const REVIEWS = [
  { id: 'design-review', label: '/design-review' },
  { id: 'visual-lint', label: '/visual-lint' },
  { id: 'web-designer', label: 'web-designer agent' },
  {
    id: 'make-interfaces-feel-better',
    label: '/make-interfaces-feel-better',
  },
] as const

/** One of the four reviews, by its id. */
type ReviewId = (typeof REVIEWS)[number]['id']

/** How many findings a review raised for a version, or {@link NOT_RUN}. */
type Findings = number | typeof NOT_RUN

/** The entries an area has in a version. */
interface AreaCount {
  readonly area: AreaId
  readonly count: number
}

/** The names a version added to an area, in the order the file lists them. */
interface AreaNames {
  readonly area: AreaId
  readonly names: readonly string[]
}

/** One version of the site, as `CHANGELOG.md` records it. */
export interface ChangelogVersion {
  /** `v1`, `v2` and so on, or `Baseline` for the state the goal started from. */
  readonly label: string
  /** The day the version was made, `YYYY-MM-DD`. */
  readonly date: string
  /** The commit the version stands on, 7 to 40 characters of 0-9 and a-f. */
  readonly commit: string
  readonly entryCount: number
  readonly variantCount: number
  /** How many areas hold an entry. */
  readonly liveAreaCount: number
  /** How many areas the Atlas had then. */
  readonly areaCount: number
  readonly findings: Readonly<Record<ReviewId, Findings>>
  readonly entriesByArea: readonly AreaCount[]
  readonly added: readonly AreaNames[]
}

/** The whole file: its versions, newest first. */
export interface Changelog {
  readonly versions: readonly ChangelogVersion[]
}

/** One line of the file with its place in it, counted from 1. */
interface Line {
  readonly number: number
  readonly text: string
}

/** A version's heading and the lines under it, up to the next version's heading. */
interface VersionBlock {
  readonly heading: Line
  readonly body: readonly Line[]
}

/** The code of a problem of the changelog. */
type Code = ContentProblem['code']

/** A version's heading: `v1 (2026-12-06)`, or `Baseline (2026-12-03)` for the oldest. */
const VERSION_HEADING =
  /^## (?<label>Baseline|v[1-9]\d*) \((?<date>\d{4}-\d{2}-\d{2})\)$/u

/** A field of a version: `- Entries: 400`, and `- Findings:` that has its four reviews under it. */
const FIELD_LINE = /^- (?<key>[A-Za-z]+):(?: (?<value>.+))?$/u

/** One of the four reviews under "Findings": `  - /visual-lint: 5`. */
const REVIEW_LINE = /^ {2}- (?<key>[^:]+): (?<value>.+)$/u

/** A line of a list: `- components: 12`, and `- components: Drawer; Modal`. */
const LIST_LINE = /^- (?<area>[^:]+): (?<value>.+)$/u

/** The heading of a section of a version: `### Names added`. */
const SECTION_HEADING = /^### (?<name>.+)$/u

/** The fields a version has, each once. */
const FIELD_KEYS = ['Commit', 'Entries', 'Variants', 'Areas', 'Findings']

/** The two sections a version has, each once. */
const SECTION_NAMES = ['Entries by area', 'Names added']

/** A whole number, as the file writes a count. */
const COUNT = /^\d+$/u

/** The number a version's label stands for: `v3` is 3, and the Baseline, which stands before them all, is 0. */
function versionNumber(label: string): number {
  return label === 'Baseline' ? 0 : Number(label.slice(1))
}

/**
 * Adds a problem to the list, naming the file and the place in it.
 *
 * @param problems - The list the parser collects every problem in, so that one read reports them all.
 * @param code - The problem's code.
 * @param place - Where in the file: `line 14`, or a version's label.
 * @param message - What is wrong and what to write instead.
 */
function report(
  problems: ContentProblem[],
  code: Code,
  place: string,
  message: string,
): void {
  problems.push({ code, file: CHANGELOG_FILE, key: place, message })
}

/**
 * Says whether a text is a day of the calendar written as `YYYY-MM-DD`: 30 February is none, though a date parser
 * would carry it over into March.
 *
 * @param date - The text.
 * @returns Whether the day exists.
 *
 * @example
 * ```ts
 * isCalendarDay('2026-12-06') // => true
 * isCalendarDay('2026-02-30') // => false
 * ```
 */
function isCalendarDay(date: string): boolean {
  const time = new Date(`${date}T00:00:00Z`).getTime()
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(date)
}

/**
 * Cuts the file into versions: each `## ` heading and the lines under it. What stands before the first heading (the
 * file's title and its opening words) belongs to no version.
 *
 * {@link parseChangelog} calls it first.
 *
 * @param text - The file's text.
 * @returns The versions' blocks in the file's order.
 */
function versionBlocks(text: string): VersionBlock[] {
  const blocks: { heading: Line; body: Line[] }[] = []
  // Each line of the file belongs to a version, or to the opening before the first one
  for (const [index, lineText] of text.split(/\r?\n/u).entries()) {
    const line = { number: index + 1, text: lineText.trimEnd() }
    // A second-level heading opens a version
    if (line.text.startsWith('## ')) {
      blocks.push({ heading: line, body: [] })
    } else if (line.text !== '') {
      // Any other line belongs to the version above it; before the first version it is the file's opening
      blocks.at(-1)?.body.push(line)
    }
  }
  return blocks
}

/**
 * Reads a count: a whole number.
 *
 * @param problems - The problems so far.
 * @param line - The line the count is on.
 * @param what - What the count is of, for the message.
 * @param value - The text after the colon.
 * @returns The number; 0 after a problem has been reported.
 */
function readCount(
  problems: ContentProblem[],
  line: Line,
  what: string,
  value: string | undefined,
): number {
  // Only a whole number counts
  if (value === undefined || !COUNT.test(value)) {
    report(
      problems,
      'DW2203',
      `line ${line.number}`,
      `${what} is "${value ?? ''}", but it is a whole number such as 12.`,
    )
    return 0
  }
  return Number(value)
}

/**
 * Reads the number of findings of one review: a whole number, or "not run".
 *
 * @param problems - The problems so far.
 * @param line - The line the review is on.
 * @param value - The text after the colon.
 * @returns The findings; "not run" after a problem has been reported.
 */
function readFindings(
  problems: ContentProblem[],
  line: Line,
  value: string,
): Findings {
  // A review that has not run says so in words
  if (value === NOT_RUN) {
    return NOT_RUN
  }
  return readCount(problems, line, 'The findings of a review', value)
}

/** The lines of a version's head, the fields before its first section, read as the file wrote them. */
interface FieldLines {
  /** The first line of each field, by its key. */
  readonly fields: ReadonlyMap<string, Line & { readonly value?: string }>
  /** The reviews under "Findings", by the label the file gave them. */
  readonly reviews: ReadonlyMap<string, Line & { readonly value: string }>
}

/**
 * Sorts the head of a version into its fields and the reviews under "Findings", and reports a line that is neither,
 * and a field or a review written twice.
 *
 * @param problems - The problems so far.
 * @param lines - The lines between the version's heading and its first section.
 * @returns The fields and the reviews.
 */
function readFieldLines(
  problems: ContentProblem[],
  lines: readonly Line[],
): FieldLines {
  const fields = new Map<string, Line & { value?: string }>()
  const reviews = new Map<string, Line & { value: string }>()
  // Each line of the head is a field or a review
  for (const line of lines) {
    const field = FIELD_LINE.exec(line.text)?.groups
    const review = REVIEW_LINE.exec(line.text)?.groups
    // A line is a field, a review under Findings, or none of the two
    if (field?.key !== undefined) {
      // A field written twice is reported at the second
      if (fields.has(field.key)) {
        report(
          problems,
          'DW2202',
          `line ${line.number}`,
          `has "${field.key}" twice: write each field once.`,
        )
      }
      fields.set(field.key, { ...line, value: field.value })
    } else if (review?.key !== undefined && review.value !== undefined) {
      // A review written twice is reported at the second
      if (reviews.has(review.key)) {
        report(
          problems,
          'DW2202',
          `line ${line.number}`,
          `has the review "${review.key}" twice: write each review once.`,
        )
      }
      reviews.set(review.key, { ...line, value: review.value })
    } else {
      report(
        problems,
        'DW2201',
        `line ${line.number}`,
        `"${line.text}" is no field of a version: write "- Entries: 400", or a review as "  - /visual-lint: 5" under "- Findings:".`,
      )
    }
  }
  return { fields, reviews }
}

/**
 * Reads the four reviews of a version, and reports one that is missing and one the file does not know.
 *
 * @param problems - The problems so far.
 * @param place - The version's label, for a problem that has no line.
 * @param reviews - The reviews the head has, by label.
 * @returns The findings of each review; "not run" for one that is missing.
 */
function readReviews(
  problems: ContentProblem[],
  place: string,
  reviews: FieldLines['reviews'],
): Record<ReviewId, Findings> {
  const labels: string[] = REVIEWS.map(({ label }) => label)
  // Each review the file gives is one of the four
  for (const [label, line] of reviews) {
    // A review the site does not have is a mistake of the line
    if (!labels.includes(label)) {
      report(
        problems,
        'DW2201',
        `line ${line.number}`,
        `"${label}" is no review of the site: the four are ${labels.join(', ')}.`,
      )
    }
  }
  const findingsOf = (label: string): Findings => {
    const line = reviews.get(label)
    // A missing review is reported once, under the version
    if (line === undefined) {
      report(
        problems,
        'DW2202',
        place,
        `lacks the review "${label}" under "- Findings:".`,
      )
      return NOT_RUN
    }
    return readFindings(problems, line, line.value)
  }
  return {
    'design-review': findingsOf('/design-review'),
    'visual-lint': findingsOf('/visual-lint'),
    'web-designer': findingsOf('web-designer agent'),
    'make-interfaces-feel-better': findingsOf('/make-interfaces-feel-better'),
  }
}

/** What a version's head says, once read. */
interface Head {
  readonly commit: string
  readonly entryCount: number
  readonly variantCount: number
  readonly liveAreaCount: number
  readonly areaCount: number
  readonly findings: Record<ReviewId, Findings>
}

/** A field of a version's head as {@link readFieldLines} gives it: its line and the text after the colon. */
type FieldLine = Line & { readonly value?: string }

/**
 * Reports each field a version lacks, once, under the version.
 *
 * @param problems - The problems so far.
 * @param place - The version's label.
 * @param fields - The fields the head has, by key.
 */
function reportMissingFields(
  problems: ContentProblem[],
  place: string,
  fields: ReadonlyMap<string, FieldLine>,
): void {
  // Each field a version has must be there
  for (const key of FIELD_KEYS) {
    // A field the version lacks is reported once, under the version
    if (!fields.has(key)) {
      report(
        problems,
        'DW2202',
        place,
        `lacks the field "${key}": write "- ${key}: …".`,
      )
    }
  }
}

/**
 * Reads a version's commit: a short or a whole hash.
 *
 * @param problems - The problems so far.
 * @param field - The line of the `Commit` field, if the head has one.
 * @returns The commit; empty while the field is missing or is no hash, which has been reported.
 */
function readCommit(
  problems: ContentProblem[],
  field: FieldLine | undefined,
): string {
  // A missing field was reported with the others
  if (field === undefined) {
    return ''
  }
  // A commit is 7 to 40 characters of 0-9 and a-f
  if (!/^[0-9a-f]{7,40}$/u.test(field.value ?? '')) {
    report(
      problems,
      'DW2203',
      `line ${field.number}`,
      `The commit is "${field.value ?? ''}", but it is 7 to 40 characters of 0-9 and a-f.`,
    )
  }
  return field.value ?? ''
}

/**
 * Reads the `Areas` field: how many areas have an entry, of how many areas the Atlas had.
 *
 * @param problems - The problems so far.
 * @param field - The line of the `Areas` field, if the head has one.
 * @returns The two numbers; 0 and 0 while the field is missing or wrong, which has been reported.
 */
function readAreas(
  problems: ContentProblem[],
  field: FieldLine | undefined,
): { live: number; total: number } {
  const counts = /^(?<live>\d+) of (?<total>\d+)$/u.exec(field?.value ?? '')
  const live = Number(counts?.groups?.live ?? 0)
  const total = Number(counts?.groups?.total ?? 0)
  // Areas are two numbers, the first not above the second
  if (field !== undefined && (counts === null || live > total)) {
    report(
      problems,
      'DW2203',
      `line ${field.number}`,
      `The areas are "${field.value ?? ''}", but they are two numbers such as "3 of 14", the first not above the second.`,
    )
  }
  return { live, total }
}

/**
 * Reads a count field of a version's head: a whole number.
 *
 * @param problems - The problems so far.
 * @param field - The line of the field, if the head has one.
 * @param what - What the count is of, for the message.
 * @returns The number; 0 while the field is missing or wrong, which has been reported.
 */
function readCountField(
  problems: ContentProblem[],
  field: FieldLine | undefined,
  what: string,
): number {
  return field === undefined ? 0 : readCount(problems, field, what, field.value)
}

/**
 * Reads a version's fields: its commit, its numbers and its four reviews.
 *
 * @param problems - The problems so far.
 * @param place - The version's label.
 * @param lines - The lines between the heading and the first section.
 * @returns The head, with a stand-in for each field that has a problem.
 */
function readHead(
  problems: ContentProblem[],
  place: string,
  lines: readonly Line[],
): Head {
  const { fields, reviews } = readFieldLines(problems, lines)
  reportMissingFields(problems, place, fields)
  const commit = readCommit(problems, fields.get('Commit'))
  const areas = readAreas(problems, fields.get('Areas'))
  return {
    commit,
    entryCount: readCountField(problems, fields.get('Entries'), 'The entries'),
    variantCount: readCountField(
      problems,
      fields.get('Variants'),
      'The variants',
    ),
    liveAreaCount: areas.live,
    areaCount: areas.total,
    findings: readReviews(problems, place, reviews),
  }
}

/**
 * Cuts a version's body into its head (the lines before the first section) and its sections by their names, and
 * reports a section that is unknown, written twice or missing.
 *
 * @param problems - The problems so far.
 * @param place - The version's label.
 * @param body - The lines under the version's heading.
 * @returns The head's lines and the lines of each section, by its name.
 */
function readSections(
  problems: ContentProblem[],
  place: string,
  body: readonly Line[],
): { head: Line[]; sections: Map<string, Line[]> } {
  const head: Line[] = []
  const sections = new Map<string, Line[]>()
  let current: Line[] = head
  // Each line of the body is a section heading or belongs to the section above it
  for (const line of body) {
    const name = SECTION_HEADING.exec(line.text)?.groups?.name
    // A line that is no section heading belongs to the section being read
    if (name === undefined) {
      current.push(line)
    } else if (!SECTION_NAMES.includes(name)) {
      report(
        problems,
        'DW2201',
        `line ${line.number}`,
        `"${line.text}" is no section of a version: the two are "### ${SECTION_NAMES.join('" and "### ')}".`,
      )
      current = []
    } else {
      // A section written twice is reported at the second; its lines are read again from the second
      if (sections.has(name)) {
        report(
          problems,
          'DW2202',
          `line ${line.number}`,
          `has the section "${name}" twice: write each section once.`,
        )
      }
      current = []
      sections.set(name, current)
    }
  }
  // Each section a version has must be there
  for (const name of SECTION_NAMES) {
    // A section the version lacks is reported once, under the version
    if (!sections.has(name)) {
      report(problems, 'DW2202', place, `lacks the section "### ${name}".`)
    }
  }
  return { head, sections }
}

/**
 * Reads the lines of a list that names areas: each `- area: value` line, once an area, with its value split by the
 * caller. A line that is none, an area that does not exist and an area listed twice are reported.
 *
 * @param problems - The problems so far.
 * @param lines - The lines of the section.
 * @returns Each line with its area and its value, in the file's order; the lines with a problem are left out.
 */
function readAreaLines(
  problems: ContentProblem[],
  lines: readonly Line[],
): { line: Line; area: AreaId; value: string }[] {
  const read: { line: Line; area: AreaId; value: string }[] = []
  const seen = new Set<string>()
  // Each line of the list is read as one area's line
  for (const line of lines) {
    const parts = LIST_LINE.exec(line.text)?.groups
    const area = AREA_IDS.find((id) => id === parts?.area)
    // A line is a list line of an area that exists and is not listed twice, or a problem
    if (parts?.area === undefined || parts.value === undefined) {
      report(
        problems,
        'DW2201',
        `line ${line.number}`,
        `"${line.text}" is no line of a list: write "- components: 12".`,
      )
    } else if (area === undefined) {
      report(
        problems,
        'DW2205',
        `line ${line.number}`,
        `"${parts.area}" is no area: the Atlas has ${AREA_IDS.join(', ')}.`,
      )
    } else if (seen.has(area)) {
      report(
        problems,
        'DW2205',
        `line ${line.number}`,
        `lists the area "${area}" twice: put its line together.`,
      )
    } else {
      seen.add(area)
      read.push({ line, area, value: parts.value })
    }
  }
  return read
}

/**
 * Reads one version: its heading, its fields and its two lists.
 *
 * @param problems - The problems so far.
 * @param block - The version's heading and the lines under it.
 * @returns The version; `undefined` when its heading is no heading of a version, which no field can be read under.
 */
function parseVersion(
  problems: ContentProblem[],
  block: VersionBlock,
): ChangelogVersion | undefined {
  const heading = VERSION_HEADING.exec(block.heading.text)?.groups
  // A heading that is none leaves nothing to read the fields under
  if (heading?.label === undefined || heading.date === undefined) {
    report(
      problems,
      'DW2201',
      `line ${block.heading.number}`,
      `"${block.heading.text}" is no heading of a version: write "## v1 (2026-12-06)", or "## Baseline (2026-12-03)" for the oldest.`,
    )
    return undefined
  }
  const { label, date } = heading
  // A date that is not a day of the calendar is no date
  if (!isCalendarDay(date)) {
    report(
      problems,
      'DW2203',
      `line ${block.heading.number}`,
      `The date "${date}" is no day of the calendar.`,
    )
  }
  const { head, sections } = readSections(problems, label, block.body)
  const entriesByArea = readAreaLines(
    problems,
    sections.get('Entries by area') ?? [],
  ).map(({ line, area, value }) => ({
    area,
    count: readCount(problems, line, `The entries of ${area}`, value),
  }))
  const added = readAreaLines(problems, sections.get('Names added') ?? []).map(
    ({ area, value }) => ({
      area,
      names: value.split(';').map((name) => name.trim()),
    }),
  )
  return {
    label,
    date,
    ...readHead(problems, label, head),
    entriesByArea,
    added,
  }
}

/**
 * Checks what a version says against itself: the entries by area add up to its entries, its areas are the ones that
 * have an entry, and the names it added are in an area that has room for them.
 *
 * @param problems - The problems so far.
 * @param version - The version.
 */
function checkSums(
  problems: ContentProblem[],
  version: ChangelogVersion,
): void {
  const sum = version.entriesByArea.reduce(
    (total, { count }) => total + count,
    0,
  )
  // The entries of the areas are all the entries
  if (sum !== version.entryCount) {
    report(
      problems,
      'DW2206',
      version.label,
      `has ${version.entryCount} entries, but its areas hold ${sum}.`,
    )
  }
  const live = version.entriesByArea.filter(({ count }) => count > 0).length
  // The areas count the ones that have an entry
  if (live !== version.liveAreaCount) {
    report(
      problems,
      'DW2206',
      version.label,
      `says ${version.liveAreaCount} areas have an entry, but ${live} do.`,
    )
  }
  // Each area the version added names to must have room for them
  for (const { area, names } of version.added) {
    const held = version.entriesByArea.find((count) => count.area === area)
    // A name stands once, and an area cannot have added more names than it holds
    if (new Set(names).size !== names.length || names.includes('')) {
      report(
        problems,
        'DW2206',
        version.label,
        `names a name of ${area} twice, or none: write each name once, split by ";".`,
      )
    }
    // An area cannot have added more names than it holds entries
    if (names.length > (held?.count ?? 0)) {
      report(
        problems,
        'DW2206',
        version.label,
        `added ${names.length} names to ${area}, which holds ${held?.count ?? 0} entries.`,
      )
    }
  }
}

/**
 * Checks that the versions stand newest first, each once, and that a later version is not of an earlier day.
 *
 * @param problems - The problems so far.
 * @param versions - The versions, in the file's order.
 */
function checkOrder(
  problems: ContentProblem[],
  versions: readonly ChangelogVersion[],
): void {
  // Each version is compared with the older one below it
  for (const [index, version] of versions.entries()) {
    const older = versions[index + 1]
    // Each version stands above an older one: a greater number, and not an earlier day
    if (older !== undefined) {
      // A greater number first, then a day that is not earlier
      if (versionNumber(version.label) <= versionNumber(older.label)) {
        report(
          problems,
          'DW2204',
          version.label,
          `stands above ${older.label}, which is not older: write the versions newest first, each once, the Baseline last.`,
        )
      } else if (version.date < older.date) {
        report(
          problems,
          'DW2204',
          version.label,
          `is dated ${version.date}, earlier than ${older.label} (${older.date}) below it.`,
        )
      }
    }
  }
}

/**
 * Reads the text of `CHANGELOG.md`: every version with its numbers, its four reviews, its entries by area and the
 * names it added. The file's opening (its title and the words before the first version) is not read.
 *
 * {@link readChangelog} calls it for the page, the Markdown copy and the draft script; tests call it with their own
 * texts.
 *
 * @param text - The file's text.
 * @returns The versions, newest first.
 * @throws {@link CatalogError} listing every problem with its line and its code (DW2201 to DW2206), which fails the
 * build as a wrong file of the content does.
 *
 * @example
 * ```ts
 * parseChangelog(text).versions[0]?.label // => 'v1'
 * ```
 */
export function parseChangelog(text: string): Changelog {
  const problems: ContentProblem[] = []
  const versions: ChangelogVersion[] = []
  // Each version of the file is read, and its sums judged once it was read whole
  for (const block of versionBlocks(text)) {
    const problemsBefore = problems.length
    const version = parseVersion(problems, block)
    // A version with no heading is left out; its lines were reported
    if (version !== undefined) {
      versions.push(version)
      // The sums are judged only of a version read whole: a count that failed to read would only be told again
      if (problems.length === problemsBefore) {
        checkSums(problems, version)
      }
    }
  }
  checkOrder(problems, versions)
  // Every problem is told at once, as the catalog tells those of the content
  if (problems.length > 0) {
    throw new CatalogError(problems)
  }
  return { versions }
}

/**
 * Reads `CHANGELOG.md` from the project's root.
 *
 * The changelog page and its Markdown copy call it while the site builds, `blume.config.ts` calls it when Blume loads
 * the configuration so that a wrong file fails every command at once, and `pnpm changelog:draft` calls it to name the
 * next version.
 *
 * @param projectRoot - The project's folder; the working directory, which Blume runs every command from, unless given.
 * @returns The changelog.
 * @throws {@link CatalogError} when the file is wrong ({@link parseChangelog}).
 *
 * @example
 * ```ts
 * readChangelog().versions.at(-1)?.label // => 'Baseline'
 * ```
 */
export function readChangelog(projectRoot: string = process.cwd()): Changelog {
  return parseChangelog(readFileSync(join(projectRoot, CHANGELOG_FILE), 'utf8'))
}

/**
 * Writes one version as the file holds it, so that `pnpm changelog:draft` prints a section that goes into the file
 * as it is and {@link parseChangelog} reads back.
 *
 * @param version - The version.
 * @returns The section: its heading, its fields, its entries by area and its names added, with a blank line between
 * the parts and none at the end.
 * @throws {@link RangeError} when a name holds a semicolon, which would be read as two names.
 *
 * @example
 * ```ts
 * formatVersion(baseline).split('\n')[0] // => '## Baseline (2026-12-03)'
 * ```
 */
export function formatVersion(version: ChangelogVersion): string {
  const reviews = REVIEWS.map(
    ({ id, label }) => `  - ${label}: ${version.findings[id]}`,
  )
  const entriesByArea = version.entriesByArea.map(
    ({ area, count }) => `- ${area}: ${count}`,
  )
  const added = version.added.map(({ area, names }) => {
    // A semicolon splits names in the file, so a name that holds one cannot be written
    const withSemicolon = names.find((name) => name.includes(';'))
    // A name with a semicolon could not be read back as one name
    if (withSemicolon !== undefined) {
      throw new RangeError(
        `The name "${withSemicolon}" holds a semicolon, which CHANGELOG.md uses between names.`,
      )
    }
    return `- ${area}: ${names.join('; ')}`
  })
  return [
    `## ${version.label} (${version.date})`,
    '',
    `- Commit: ${version.commit}`,
    `- Entries: ${version.entryCount}`,
    `- Variants: ${version.variantCount}`,
    `- Areas: ${version.liveAreaCount} of ${version.areaCount}`,
    '- Findings:',
    ...reviews,
    '',
    '### Entries by area',
    '',
    ...entriesByArea,
    '',
    '### Names added',
    '',
    ...added,
  ].join('\n')
}
