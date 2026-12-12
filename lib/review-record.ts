import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { z } from 'zod'

/**
 * The folder of the version files, from the project's root: `reviews/v<N>.json`, one for each version, written at
 * the version's release (`PR_CYCLE.md`, step 8). The folder holds nothing but those files, and a build leaves it out
 * of Tailwind's sources (the list in `specimens/specimen-styles.ts`): the findings' words (`grid`, `container`) would write rules.
 */
export const REVIEWS_FOLDER = 'reviews'

/** The label that a merged pull request carries from its merge until its visual review is recorded. */
export const VISUAL_PENDING_LABEL = 'qa: visual pending'

/** The heading that opens the comment which records the visual review of a merged pull request. */
export const VISUAL_REVIEW_HEADING = '## Visual review of the deployed pages'

/** The four reviews of `PRODUCT_GOAL.md`, in the order its goal names them. */
const REVIEW_NAMES = [
  'design-review',
  'visual-lint',
  'web-designer',
  'make-interfaces-feel-better',
] as const

/** One of the four reviews. */
type ReviewName = (typeof REVIEW_NAMES)[number]

/** The two letters that stand for a review in the id of its findings. */
const REVIEW_CODES: Readonly<Record<ReviewName, string>> = {
  'design-review': 'dr',
  'visual-lint': 'vl',
  'web-designer': 'wd',
  'make-interfaces-feel-better': 'mi',
}

/** How bad a finding is: `high` is broken or unusable, `medium` is clearly wrong against `DESIGN.md`, `polish` is small. */
const SEVERITIES = ['high', 'medium', 'polish'] as const

/** Words a reader sees: never empty, never only spaces. */
const TEXT = z.string().trim().min(1)

/** Text that has to fit on one line. */
const ONE_LINE = TEXT.regex(/^[^\r\n]+$/u, { error: 'Keep it to one line.' })

/** A commit, written out whole. */
const COMMIT = z.string().regex(/^[0-9a-f]{40}$/u, {
  error: 'A commit is its 40 hexadecimal digits, written out whole.',
})

/**
 * A finding's id: where it was found (a merged pull request, `pr73`, or the round over a whole version, `v2`), the
 * review that found it (`dr`, `vl`, `wd` or `mi`) and its number there. Ids never repeat inside one record.
 */
const FINDING_ID = z.string().regex(/^(?:pr\d+|v\d+)-(?:dr|vl|wd|mi)-\d+$/u, {
  error:
    'A finding id is pr<number> or v<version>, the review (dr, vl, wd or mi) and a number, joined by hyphens: pr73-dr-1.',
})

/** The three widths of the reviews, in pixels. */
const WIDTH = z.union([z.literal(390), z.literal(768), z.literal(1280)])

/** What every finding says: where, how bad, what is wrong, and what showed it. */
const FINDING_FIELDS = {
  id: FINDING_ID,
  severity: z.enum(SEVERITIES),
  page: TEXT,
  width: WIDTH,
  sentence: ONE_LINE,
  evidence: TEXT,
}

/** The findings of one review, with their number. */
const REVIEW_FINDINGS = z.strictObject({
  count: z.int().min(0),
  findings: z.array(z.strictObject(FINDING_FIELDS)),
})

/** The review whose findings a finding of a version file belongs to. */
const REVIEW_NAME = z.enum(REVIEW_NAMES)

/** The rule a finding left behind: the heading of `DESIGN.md` that holds it, and the test that measures it. */
const RULE = z
  .strictObject({
    heading: TEXT,
    test: TEXT.nullable(),
    untested: TEXT.optional(),
  })
  .superRefine((rule, context) => {
    // A rule that no test measures says why: a rule that can be measured has its test
    if (rule.test === null && rule.untested === undefined) {
      context.addIssue({
        code: 'custom',
        path: ['untested'],
        message:
          'A rule with no test says why it cannot be measured: give "untested".',
      })
    }
    // A reason for having no test, beside a test, would say two things
    if (rule.test !== null && rule.untested !== undefined) {
      context.addIssue({
        code: 'custom',
        path: ['untested'],
        message: 'A rule with a test has no "untested" reason.',
      })
    }
  })

/** The number of the pull request that fixed a finding. */
const FIXED_BY = z.int().positive()

/** A finding of a version file: what the reviews said, and how it stands. */
const VERSION_FINDING = z.discriminatedUnion('status', [
  z.strictObject({
    ...FINDING_FIELDS,
    review: REVIEW_NAME,
    status: z.literal('open'),
  }),
  z.strictObject({
    ...FINDING_FIELDS,
    review: REVIEW_NAME,
    status: z.literal('fixed'),
    fixedBy: FIXED_BY,
  }),
  z.strictObject({
    ...FINDING_FIELDS,
    review: REVIEW_NAME,
    status: z.literal('fixed-with-rule'),
    fixedBy: FIXED_BY,
    rule: RULE,
  }),
  z.strictObject({
    ...FINDING_FIELDS,
    review: REVIEW_NAME,
    status: z.literal('declined'),
    reason: TEXT,
  }),
])

/**
 * Adds an issue for each id that a record uses twice, and for each id whose review letters name another review than
 * the one the finding stands under.
 *
 * @param findings - Every finding of the record, each with the review it stands under.
 * @param context - The refinement's context.
 */
function checkIds(
  findings: readonly { readonly id: string; readonly review: ReviewName }[],
  context: z.RefinementCtx,
): void {
  const seen = new Set<string>()
  // Each finding is looked at once, in the order the record lists them
  for (const finding of findings) {
    // An id used twice names two findings by one name
    if (seen.has(finding.id)) {
      context.addIssue({
        code: 'custom',
        path: ['findings'],
        message: `The id ${finding.id} is used twice.`,
      })
    }
    seen.add(finding.id)
    // The letters of an id say which review found the finding: a mismatch is a finding filed under the wrong review
    if (!finding.id.includes(`-${REVIEW_CODES[finding.review]}-`)) {
      context.addIssue({
        code: 'custom',
        path: ['findings'],
        message: `The id ${finding.id} does not hold the letters of ${finding.review} (${REVIEW_CODES[finding.review]}).`,
      })
    }
  }
}

/** The visual review of a merged pull request, as its comment holds it. */
const VISUAL_REVIEW = z
  .strictObject({
    commit: COMMIT,
    pages: z.array(TEXT).min(1),
    reviews: z.strictObject({
      'design-review': REVIEW_FINDINGS,
      'visual-lint': REVIEW_FINDINGS,
      'web-designer': REVIEW_FINDINGS,
      'make-interfaces-feel-better': REVIEW_FINDINGS,
    }),
  })
  .superRefine((review, context) => {
    // Each review's number of findings is the number of findings it lists
    for (const name of REVIEW_NAMES) {
      const { count, findings } = review.reviews[name]
      // A count that differs from the list is a number nobody can trust
      if (count !== findings.length) {
        context.addIssue({
          code: 'custom',
          path: ['reviews', name, 'count'],
          message: `${name} says ${count} findings and lists ${findings.length}.`,
        })
      }
    }
    checkIds(
      REVIEW_NAMES.flatMap((name) =>
        review.reviews[name].findings.map((finding) => ({
          id: finding.id,
          review: name,
        })),
      ),
      context,
    )
  })

/** The visual review of a merged pull request: the commit, the pages, and each review's findings. */
export type VisualReview = z.infer<typeof VISUAL_REVIEW>

/**
 * A version file: the round's date and commit, the pages its four reviews each opened, the four counts, and every
 * finding of the version. `pages` came in after version 1's first round, whose file has none: `pnpm qa:release <N>`
 * fails on a version that lists none, or lacks a page of its round (`PR_CYCLE.md`, step 8).
 */
const VERSION_RECORD = z
  .strictObject({
    version: z.int().positive(),
    date: z.iso.date(),
    commit: COMMIT,
    pages: z.array(TEXT).min(1).optional(),
    counts: z.strictObject({
      'design-review': z.int().min(0),
      'visual-lint': z.int().min(0),
      'web-designer': z.int().min(0),
      'make-interfaces-feel-better': z.int().min(0),
    }),
    findings: z.array(VERSION_FINDING),
  })
  .superRefine((record, context) => {
    // Each review's count is the number of findings the version holds of it
    for (const name of REVIEW_NAMES) {
      const listed = record.findings.filter(
        (finding) => finding.review === name,
      ).length
      // A count that differs from the findings listed is a number nobody can trust
      if (record.counts[name] !== listed) {
        context.addIssue({
          code: 'custom',
          path: ['counts', name],
          message: `${name} counts ${record.counts[name]} findings and the version lists ${listed}.`,
        })
      }
    }
    checkIds(record.findings, context)
  })

/** A version file, read and checked. */
type VersionRecord = z.infer<typeof VERSION_RECORD>

/**
 * Checks the text of a visual review (the JSON of a record's comment) against its schema.
 *
 * `qa:record` calls it before it posts a comment, and so does {@link visualReviewFromComment} for a comment it reads.
 *
 * @param text - The JSON text.
 * @returns The review.
 * @throws When the text is no JSON, or a key, a count or an id is wrong: the error names each problem with its place.
 *
 * @example
 * ```ts
 * parseVisualReview(text).reviews['visual-lint'].count // => 2
 * ```
 */
export function parseVisualReview(text: string): VisualReview {
  const parsed = VISUAL_REVIEW.safeParse(JSON.parse(text))
  // A wrong record is refused whole, with every problem named by its place
  if (!parsed.success) {
    throw new Error(`The visual review:\n${z.prettifyError(parsed.error)}`)
  }
  return parsed.data
}

/**
 * Writes the comment that records the visual review of a merged pull request: the fixed heading, one line that says
 * the numbers, and the record as a fenced JSON block.
 *
 * `qa:record` posts it; the heading is how a later run finds the comment again.
 *
 * @param review - The checked review.
 * @returns The comment's Markdown.
 *
 * @example
 * ```ts
 * visualReviewComment(review).startsWith('## Visual review of the deployed pages') // => true
 * ```
 */
export function visualReviewComment(review: VisualReview): string {
  const counts = REVIEW_NAMES.map(
    (name) => `${name} ${review.reviews[name].count}`,
  ).join(', ')
  return [
    VISUAL_REVIEW_HEADING,
    '',
    `Commit ${review.commit}, ${review.pages.length} pages. Findings: ${counts}.`,
    '',
    '```json',
    JSON.stringify(review, null, 2),
    '```',
    '',
  ].join('\n')
}

/**
 * Reads the review back out of a comment that {@link visualReviewComment} wrote.
 *
 * The release gate and a later round call it on the comments of a pull request.
 *
 * @param body - A comment's Markdown.
 * @returns The review, or `undefined` for a comment that is no record (another heading, or no JSON block).
 * @throws When the comment is a record whose JSON is wrong ({@link parseVisualReview}).
 *
 * @example
 * ```ts
 * visualReviewFromComment(visualReviewComment(review))?.commit // => review.commit
 * ```
 */
export function visualReviewFromComment(
  body: string,
): VisualReview | undefined {
  // Only a comment that opens with the fixed heading is a record
  if (!body.startsWith(VISUAL_REVIEW_HEADING)) {
    return undefined
  }
  const block = /```json\n(?<json>[\s\S]*?)\n```/u.exec(body)
  return block?.groups?.json === undefined
    ? undefined
    : parseVisualReview(block.groups.json)
}

/**
 * Checks the text of a version file against its schema.
 *
 * {@link readVersionRecords} calls it for each file, and so do the tests that hand it a wrong one.
 *
 * @param file - The file's path, which the error names.
 * @param text - The file's JSON text.
 * @returns The record.
 * @throws When the text is no JSON, or a key, a count, a status or an id is wrong.
 *
 * @example
 * ```ts
 * parseVersionRecord('reviews/v1.json', text).findings.length // => 4
 * ```
 */
export function parseVersionRecord(file: string, text: string): VersionRecord {
  const parsed = VERSION_RECORD.safeParse(JSON.parse(text))
  // A wrong file fails at once, with every problem named by its place
  if (!parsed.success) {
    throw new Error(`${file}:\n${z.prettifyError(parsed.error)}`)
  }
  return parsed.data
}

/**
 * Reads the number of a version from the name of its file.
 *
 * @param fileName - A file name in the folder of the version files.
 * @returns The version, or `undefined` for a name that is no `v<N>.json`.
 *
 * @example
 * ```ts
 * versionOfFileName('v12.json') // => 12
 * versionOfFileName('notes.md') // => undefined
 * ```
 */
export function versionOfFileName(fileName: string): number | undefined {
  const digits = /^v(?<number>[1-9]\d*)\.json$/u.exec(fileName)?.groups?.number
  return digits === undefined ? undefined : Number(digits)
}

/**
 * Reads every version file of a project. A project that has not released a version has no folder, and so no file.
 *
 * It is the one reader of the folder: the guard test and `qa:release` call it.
 *
 * @param projectRoot - The project's folder; the working directory unless given.
 * @returns Each file's path from the project's root and its record, by version.
 * @throws When the folder holds a file that is no `v<N>.json`, when a file's version is not its name's, or when a
 * file is wrong ({@link parseVersionRecord}).
 *
 * @example
 * ```ts
 * readVersionRecords().map(({ record }) => record.version) // => [1, 2]
 * ```
 */
export function readVersionRecords(
  projectRoot: string = process.cwd(),
): { readonly file: string; readonly record: VersionRecord }[] {
  const folder = join(projectRoot, REVIEWS_FOLDER)
  // No folder: no version has been released with a round
  if (!existsSync(folder)) {
    return []
  }
  return readdirSync(folder)
    .toSorted((first, second) => first.localeCompare(second, 'en'))
    .map((fileName) => {
      const file = `${REVIEWS_FOLDER}/${fileName}`
      const version = versionOfFileName(fileName)
      // A stray file would be a record nobody reads
      if (version === undefined) {
        throw new Error(`${file} is no version file: the name is v<N>.json.`)
      }
      const record = parseVersionRecord(
        file,
        readFileSync(join(folder, fileName), 'utf8'),
      )
      // The name and the content say the same version
      if (record.version !== version) {
        throw new Error(
          `${file} holds version ${record.version}: the name says ${version}.`,
        )
      }
      return { file, record }
    })
    .toSorted((first, second) => first.record.version - second.record.version)
}

/**
 * Lists the versions that a changelog lists: each line that opens, after a heading mark, a table bar or a list
 * bullet, with `v` and a number.
 *
 * @param changelog - The text of `CHANGELOG.md`.
 * @returns The version numbers, each once.
 *
 * @example
 * ```ts
 * versionsListed('## v1\n\n| v2 | 30 |') // => [1, 2]
 * ```
 */
export function versionsListed(changelog: string): number[] {
  const listed = [
    ...changelog.matchAll(
      /^(?:#{1,6}\s+|\|\s*|[-*]\s+)\[?v(?<number>\d+)\b/gmu,
    ),
  ].map((match) => Number(match.groups?.number))
  return [...new Set(listed)]
}

/**
 * Lists the headings of a Markdown document, as text.
 *
 * @param document - The document's text.
 * @returns The headings, each as it is written after its marks.
 *
 * @example
 * ```ts
 * [...headingsOf('# A\n\n## The pill\n')] // => ['A', 'The pill']
 * ```
 */
export function headingsOf(document: string): Set<string> {
  return new Set(
    [...document.matchAll(/^#{1,6}\s+(?<text>.+?)\s*$/gmu)].map((match) =>
      String(match.groups?.text),
    ),
  )
}

/** What the checks of a version file read from the project around it. */
interface VersionContext {
  /** The headings of `DESIGN.md`. */
  readonly headings: ReadonlySet<string>
  /** Whether a path from the project's root is a file. */
  readonly fileExists: (path: string) => boolean
  /** The versions `CHANGELOG.md` lists; none while it does not exist. */
  readonly listedVersions: ReadonlySet<number>
}

/**
 * Lists what is wrong with a version file beyond its shape: a rule whose heading `DESIGN.md` lacks or whose test file
 * is not there, and an open finding in a version that the changelog lists (a version that is out cannot hold one).
 *
 * @param file - The file's path, which each problem names.
 * @param record - The checked record.
 * @param context - What the checks read from the project.
 * @returns One sentence for each problem; none when the file is sound.
 *
 * @example
 * ```ts
 * versionRecordProblems('reviews/v1.json', record, context) // => []
 * ```
 */
export function versionRecordProblems(
  file: string,
  record: VersionRecord,
  context: VersionContext,
): string[] {
  const problems: string[] = []
  // Each finding of the version is looked at once
  for (const finding of record.findings) {
    // A finding that is fixed with a rule has the rule in DESIGN.md and, where it can be measured, its test
    if (finding.status === 'fixed-with-rule') {
      // A heading that DESIGN.md lacks means the rule never reached the document the next implementer builds from
      if (!context.headings.has(finding.rule.heading)) {
        problems.push(
          `${file}: ${finding.id} names the DESIGN.md heading "${finding.rule.heading}", which DESIGN.md does not have.`,
        )
      }
      // A test the finding names has to exist, or the rule is measured by nothing
      if (
        finding.rule.test !== null &&
        !context.fileExists(finding.rule.test)
      ) {
        problems.push(
          `${file}: ${finding.id} names the test ${finding.rule.test}, which is not a file.`,
        )
      }
    }
    // A version in the changelog is out: nothing of it may still be open
    if (
      finding.status === 'open' &&
      context.listedVersions.has(record.version)
    ) {
      problems.push(
        `${file}: ${finding.id} is open in the released version v${record.version}: close it as fixed, fixed-with-rule or declined.`,
      )
    }
  }
  return problems
}

/**
 * Reads every version file of a project and lists what is wrong with each, against the project's `DESIGN.md`, its
 * files and its `CHANGELOG.md` (read only when it exists).
 *
 * The guard test of the folder calls it for every file. `qa:release` calls it for the version it is about to release:
 * that version's file has to be written, and none of its findings may be open, as if the changelog listed it already.
 *
 * @param projectRoot - The project's folder; the working directory unless given.
 * @param releasing - The version about to be released; every file is checked as it stands when not given.
 * @returns One sentence for each problem; none when the files are sound.
 * @throws When a file cannot be read or is wrong in shape ({@link readVersionRecords}).
 *
 * @example
 * ```ts
 * reviewRecordProblems() // => []
 * reviewRecordProblems('.', 3) // => ['reviews/v3.json is not written: the version has had no round recorded.']
 * ```
 */
export function reviewRecordProblems(
  projectRoot: string = process.cwd(),
  releasing?: number,
): string[] {
  const changelog = join(projectRoot, 'CHANGELOG.md')
  const listed = existsSync(changelog)
    ? versionsListed(readFileSync(changelog, 'utf8'))
    : []
  const context: VersionContext = {
    headings: headingsOf(readFileSync(join(projectRoot, 'DESIGN.md'), 'utf8')),
    fileExists: (path) => existsSync(join(projectRoot, path)),
    listedVersions: new Set(
      releasing === undefined ? listed : [...listed, releasing],
    ),
  }
  const records = readVersionRecords(projectRoot).filter(
    ({ record }) => releasing === undefined || record.version === releasing,
  )
  // A version about to be released has its file written
  if (releasing !== undefined && records.length === 0) {
    return [
      `${REVIEWS_FOLDER}/v${releasing}.json is not written: the version has had no round recorded.`,
    ]
  }
  return records.flatMap(({ file, record }) =>
    versionRecordProblems(file, record, context),
  )
}
