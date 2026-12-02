import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import ts from 'typescript'
import { z } from 'zod'

/**
 * The ledger's folder, from the project's root: one file for each step of the plan, each a list of rows, one row
 * for one thing the design document requires.
 */
const LEDGER_FOLDER = 'spec/ledger'

/** The last step of the plan. Step 0 holds the rules that stand through every step. */
const LAST_STEP = 21

/** How many digits a step has in its file's name (`step-05.json`). */
const STEP_DIGITS = 2

/** What a file of the ledger is named, with its step in the one group. */
const STEP_FILE = /^step-(\d{2})\.json$/u

/** What the ledger says of a file that is none of the steps' files. */
const NO_STEP_FILE =
  'is no step’s file: a file of the ledger is named step-00.json to step-21.json.'

/**
 * One line of words, never empty: every text of a row, so that a row reads as one line in a report.
 *
 * @param error - What the ledger says when the text is missing, empty or longer than a line.
 * @returns The schema of such a text.
 */
function oneLine(error: string): z.ZodString {
  return z.string({ error }).regex(/^\S[^\r\n]*$/u, { error })
}

/** A row's id: a section's capitals, then words of letters and digits joined by hyphens. It names one row. */
const ROW_ID_ERROR =
  'An id is words of letters and digits joined by hyphens, after a section’s capitals (ENG-D16-last-seen).'
const ROW_ID = z
  .string({ error: ROW_ID_ERROR })
  .regex(/^[A-Z][A-Z0-9]*(?:-[A-Za-z0-9]+)+$/u, { error: ROW_ID_ERROR })

/** A place of the design document that requires what the row says: the section's name and the line. */
const FROM = z.strictObject(
  {
    where: oneLine('Name the section and the decision, in one line.'),
    line: z
      .int({ error: 'Give the line of the design document, from 1.' })
      .positive({ error: 'Give the line of the design document, from 1.' }),
  },
  { error: 'A place is a section’s name ("where") and a line ("line").' },
)

/** The test that fails when the row's requirement is not met: its file from the project's root, and its title. */
const CHECK_FILE_ERROR =
  'A check’s file is a test file of the project: a path that ends in .test.ts, .test.tsx or .spec.ts.'
const CHECK = z.strictObject(
  {
    file: z
      .string({ error: CHECK_FILE_ERROR })
      .regex(/^(?!\/)(?!.*\.\.)[\w./@-]+\.(?:test\.tsx?|spec\.ts)$/u, {
        error: CHECK_FILE_ERROR,
      }),
    name: oneLine('Give the test’s title as its source has it, in one line.'),
  },
  { error: 'A met row names its check: the test’s file and its title.' },
)

/** How far an open row is built: `yes` when it only lacks a failure seen, `partly`, or `no`. */
const BUILT_STATES = ['yes', 'partly', 'no'] as const

/** The keys every row has, whatever its state. */
const SHARED_KEYS = {
  id: ROW_ID,
  from: z
    .array(FROM, {
      error: 'A row says where the design document requires it.',
    })
    .min(1, { error: 'A row says where the design document requires it.' }),
  requires: oneLine('Say in one line what the design document requires.'),
  note: oneLine('A note is one line.').optional(),
}

/** A requirement that a test holds: the test was seen to fail when the requirement was not met. */
const MET_ROW = z.strictObject({
  ...SHARED_KEYS,
  state: z.literal('met'),
  check: CHECK,
  red: oneLine('A met row says how its check was seen to fail.'),
})

/** A requirement that is not met yet, or whose test nobody has seen fail. */
const OPEN_ROW = z.strictObject({
  ...SHARED_KEYS,
  state: z.literal('open'),
  built: z.enum(BUILT_STATES, {
    error: 'An open row says how far it is built: "yes", "partly" or "no".',
  }),
  check: CHECK.optional(),
})

/** A requirement that only the owner can meet or judge. */
const OWNER_ROW = z.strictObject({
  ...SHARED_KEYS,
  state: z.literal('owner'),
  owner: oneLine('An owner’s row says what the owner does or decides.'),
})

/** One row of the ledger, as its file holds it. */
const ROW = z.discriminatedUnion('state', [MET_ROW, OPEN_ROW, OWNER_ROW], {
  error: 'A row’s state is "met", "open" or "owner".',
})

/** One requirement of the design document, with the step whose file holds it. */
type LedgerRow = z.infer<typeof ROW> & { readonly step: number }

/** A row that is not met yet: the kind a report names. */
type OpenRow = Extract<LedgerRow, { state: 'open' }>

/** The rows the ledger's files hold, and everything that is wrong with those files. */
interface Ledger {
  readonly rows: readonly LedgerRow[]
  readonly problems: readonly string[]
}

/** How many rows of one step are in each state. */
interface StepStatus {
  readonly step: number
  readonly met: number
  readonly open: number
  readonly owner: number
}

/** How far the plan is: the steps green in order, the counts, and the open rows of the first step that is not. */
interface LedgerStatus {
  readonly greenThrough: number
  readonly totals: {
    readonly rows: number
    readonly met: number
    readonly owner: number
    readonly open: number
    readonly openBuilt: number
    readonly openPartly: number
    readonly openNotBuilt: number
  }
  readonly steps: readonly StepStatus[]
  readonly firstOpen: readonly OpenRow[]
}

/**
 * Gives the name of a step's file in the ledger's folder.
 *
 * {@link parseLedger} looks for one such file for each step, and the script that writes the ledger names its files
 * with it.
 *
 * @param step - A step of the plan, 0 to 21.
 * @returns The file's name.
 *
 * @example
 * ```ts
 * stepFileName(5) // => 'step-05.json'
 * ```
 */
function stepFileName(step: number): string {
  return `step-${String(step).padStart(STEP_DIGITS, '0')}.json`
}

/**
 * Names a row in a problem: by its id where it has one, by its place in the file otherwise.
 *
 * @param raw - The row as the file holds it.
 * @param index - The row's place in its file, from 0.
 * @returns `row "<id>"`, or `row <place>` counted from 1.
 */
function rowName(raw: unknown, index: number): string {
  const id =
    typeof raw === 'object' && raw !== null && 'id' in raw ? raw.id : undefined
  return typeof id === 'string' && id !== ''
    ? `row "${id}"`
    : `row ${index + 1}`
}

/**
 * Turns what Zod found wrong with a row into the ledger's problems, one line each.
 *
 * @param place - The file and the row, as every line begins.
 * @param issues - Zod's issues for the row.
 * @returns One line for each issue, and one for each key the row cannot have.
 */
function rowProblems(
  place: string,
  issues: readonly z.core.$ZodIssue[],
): string[] {
  return issues.flatMap((issue) => {
    // Zod reports unknown keys on their parent; each one is named on its own
    if (issue.code === 'unrecognized_keys') {
      return issue.keys.map(
        (unknownKey) =>
          `${place}, ${[...issue.path, unknownKey].join('.')}: is not a key a row in this state has.`,
      )
    }
    return [`${place}, ${issue.path.join('.')}: ${issue.message}`]
  })
}

/**
 * Reads a text as JSON without throwing.
 *
 * @param text - What a file holds.
 * @returns The value in an object of its own, since the value may be anything, or `undefined` when the text is no
 *   JSON.
 */
function jsonOf(text: string): { readonly value: unknown } | undefined {
  try {
    return { value: JSON.parse(text) }
  } catch {
    return undefined
  }
}

/**
 * Reads the rows of one step from its file's text, and says what is wrong with the file or with a row of it.
 *
 * @param step - The step, 0 to 21.
 * @param text - The file's text, or `undefined` when the step has no file.
 * @returns The step's sound rows, each with its step, and the problems, one line each.
 */
function parseStepFile(step: number, text: string | undefined): Ledger {
  const path = `${LEDGER_FOLDER}/${stepFileName(step)}`
  // A step with no file is a hole in the ledger, not an empty step
  if (text === undefined) {
    return {
      rows: [],
      problems: [
        `${path}: is missing: each of the steps 0 to ${LAST_STEP} has a file, an empty list when it has no row.`,
      ],
    }
  }
  const json = jsonOf(text)
  // Text that is no JSON gives no rows to read
  if (json === undefined)
    return { rows: [], problems: [`${path}: is not JSON.`] }
  // A file is a list of rows and nothing else
  if (!Array.isArray(json.value)) {
    return { rows: [], problems: [`${path}: holds no list of rows.`] }
  }
  const rows: LedgerRow[] = []
  const problems: string[] = []
  // Each row of the step: a sound row is kept, another one named with what is wrong with it
  for (const [index, raw] of json.value.entries()) {
    const result = ROW.safeParse(raw)
    // A row counts only when it holds all that its state asks for
    if (result.success) {
      rows.push({ ...result.data, step })
    } else {
      problems.push(
        ...rowProblems(`${path}, ${rowName(raw, index)}`, result.error.issues),
      )
    }
  }
  return { rows, problems }
}

/**
 * Reads the rows of the ledger from the text of its files, and says everything that is wrong with them: a step
 * without a file, a file that is no step's, a file that is no list, a row whose state is unknown or that lacks what
 * its state asks for, and an id that two rows share.
 *
 * {@link readLedger} calls it with the files on the disk, and the tests with files they write out.
 *
 * @param files - The text of each file in the ledger's folder, by the file's name.
 * @returns The rows that are sound, each with its step, in the order of the steps; and the problems, one line each.
 *
 * @example
 * ```ts
 * parseLedger({ 'step-00.json': '[]' }).problems[0]
 * // => 'spec/ledger/step-01.json: is missing: each of the steps 0 to 21 has a file, an empty list when it has no row.'
 * ```
 */
export function parseLedger(files: Readonly<Record<string, string>>): Ledger {
  const rows: LedgerRow[] = []
  const problems: string[] = []
  const fileOfId = new Map<string, string>()

  // Each step in order: what its file gives, then the ids of its rows against those of the steps before
  for (let step = 0; step <= LAST_STEP; step += 1) {
    const fileName = stepFileName(step)
    const ofStep = parseStepFile(step, files[fileName])
    problems.push(...ofStep.problems)
    // Each sound row is set against the ids of the rows already kept, whether of this step or an earlier one
    for (const row of ofStep.rows) {
      const firstFile = fileOfId.get(row.id)
      // An id names one row: the second row with it is left out
      if (firstFile !== undefined) {
        problems.push(
          `${LEDGER_FOLDER}/${fileName}, row "${row.id}", id: is also the id of a row in ${firstFile}: an id names one row.`,
        )
        continue
      }
      fileOfId.set(row.id, fileName)
      rows.push(row)
    }
  }

  // What else lies in the folder: nothing but the steps' files belongs there
  for (const fileName of Object.keys(files).toSorted()) {
    const step = STEP_FILE.exec(fileName)?.[1]
    // A name that is not step-NN.json, or that numbers a step the plan lacks, is no step's file
    if (step === undefined || Number(step) > LAST_STEP) {
      problems.push(`${LEDGER_FOLDER}/${fileName}: ${NO_STEP_FILE}`)
    }
  }
  return { rows, problems }
}

/**
 * Reads the ledger from the project's folder.
 *
 * The root guard test (`spec-ledger.test.ts`) and the status script (`scripts/spec-status.ts`) call it.
 *
 * @param projectRoot - The project's folder.
 * @returns The ledger's rows and its problems ({@link parseLedger}); a project without the folder lacks every step.
 *
 * @example
 * ```ts
 * readLedger(process.cwd()).problems // => []
 * ```
 */
export function readLedger(projectRoot: string): Ledger {
  const folder = join(projectRoot, LEDGER_FOLDER)
  const files: Record<string, string> = {}
  // Without the folder there is no file to read, and every step is reported missing
  if (existsSync(folder)) {
    // Every entry of the folder is listed, so that parseLedger can name each one that is no step's file
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      // Only a step's file is read; anything else is named by parseLedger and its content does not matter
      files[entry.name] =
        entry.isFile() && STEP_FILE.test(entry.name)
          ? readFileSync(join(folder, entry.name), 'utf8')
          : ''
    }
  }
  return parseLedger(files)
}

/**
 * Lists the titles of the tests a file declares: the first argument of each call of `test` itself, as the source
 * writes it between its quotes (a title with a variable is kept by its template's words).
 *
 * The file is read by TypeScript's parser, so a test in a comment or in a string, or a title that another call than
 * `test` gets (`suite.test(`), is no test: its row would name a check that never runs.
 *
 * @param file - The test file's path, which says whether it holds JSX.
 * @param text - The test file's text.
 * @returns The titles of the file's tests.
 */
function testTitlesIn(file: string, text: string): ReadonlySet<string> {
  const sourceFile = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  const titles = new Set<string>()
  const visit = (node: ts.Node): void => {
    const isTest =
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 'test'
    const title = isTest ? node.arguments[0] : undefined
    // A title is a string or a template: what stands between its quotes is the test's name, as the ledger writes it
    if (
      title !== undefined &&
      (ts.isStringLiteralLike(title) || ts.isTemplateExpression(title))
    ) {
      titles.add(title.getText(sourceFile).slice(1, -1))
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  return titles
}

/**
 * Says which rows name a check that does not exist: a test file that is not there, or a file that declares no test
 * with the title the row gives.
 *
 * The root guard test calls it with a reader of the project's files, so that a renamed or deleted test fails the
 * suite until its rows follow.
 *
 * @param rows - The ledger's rows.
 * @param readText - Gives a file's text by its path from the project's root, or `undefined` when there is none.
 * @returns One line for each check that does not exist, in the rows' order.
 *
 * @example
 * ```ts
 * checkProblems(rows, () => undefined)
 * // => ['row "CEO-L1-licence-files": its check’s file licence.test.ts does not exist.']
 * ```
 */
export function checkProblems(
  rows: readonly LedgerRow[],
  readText: (path: string) => string | undefined,
): string[] {
  const titlesOfFiles = new Map<string, ReadonlySet<string> | undefined>()
  return rows.flatMap((row) => {
    // An owner's row has no check, and an open row has one only once its test is written
    if (row.state === 'owner' || row.check === undefined) return []
    const { file, name } = row.check
    // Each file is read and parsed once, however many rows name it
    if (!titlesOfFiles.has(file)) {
      const text = readText(file)
      titlesOfFiles.set(
        file,
        text === undefined ? undefined : testTitlesIn(file, text),
      )
    }
    const titles = titlesOfFiles.get(file)
    // A row that names a test file the project lacks has a check that can never run
    if (titles === undefined) {
      return [`row "${row.id}": its check’s file ${file} does not exist.`]
    }
    return titles.has(name)
      ? []
      : [`row "${row.id}": ${file} holds no test named "${name}".`]
  })
}

/**
 * Counts how far the plan is. A step is green when none of its rows is open; the count of green steps runs from
 * step 1 and stops at the first step that has an open row, and it is 0 while a rule that stands through every step
 * (step 0) is open.
 *
 * The status script prints it ({@link describeStatus}).
 *
 * @param rows - The ledger's rows.
 * @returns The number of steps green in order, the counts by state and by step, and the open rows of the first
 *   step that is not green (none when all 21 are).
 *
 * @example
 * ```ts
 * ledgerStatus(rows).greenThrough // => 4
 * ```
 */
export function ledgerStatus(rows: readonly LedgerRow[]): LedgerStatus {
  const steps: StepStatus[] = []
  // One line of counts for each step, 0 to 21
  for (let step = 0; step <= LAST_STEP; step += 1) {
    const ofStep = rows.filter((row) => row.step === step)
    steps.push({
      step,
      met: ofStep.filter((row) => row.state === 'met').length,
      open: ofStep.filter((row) => row.state === 'open').length,
      owner: ofStep.filter((row) => row.state === 'owner').length,
    })
  }
  // The first step with an open row ends the count; step 0 comes first, so an open standing rule leaves it at 0
  const firstOpenStep = steps.find((status) => status.open > 0)?.step
  const open = rows.filter((row) => row.state === 'open')
  return {
    greenThrough:
      firstOpenStep === undefined ? LAST_STEP : Math.max(firstOpenStep - 1, 0),
    totals: {
      rows: rows.length,
      met: rows.filter((row) => row.state === 'met').length,
      owner: rows.filter((row) => row.state === 'owner').length,
      open: open.length,
      openBuilt: open.filter((row) => row.built === 'yes').length,
      openPartly: open.filter((row) => row.built === 'partly').length,
      openNotBuilt: open.filter((row) => row.built === 'no').length,
    },
    steps,
    firstOpen: open.filter((row) => row.step === firstOpenStep),
  }
}

/** What a report calls each state of building of an open row. */
const BUILT_LABELS: Readonly<Record<(typeof BUILT_STATES)[number], string>> = {
  yes: 'built, its check not yet seen failing',
  partly: 'partly built',
  no: 'not built',
}

/**
 * Writes the plan's state as a short report: how many steps are green, the counts, one line for each step, and the
 * open rows it is given, step by step.
 *
 * {@link ledgerReport} calls it for the status script (`pnpm spec:status`).
 *
 * @param status - The counts, from {@link ledgerStatus}.
 * @param openRows - The open rows to name: those of the first step that is not green, unless others are given.
 * @returns The report, its lines joined by line breaks.
 *
 * @example
 * ```ts
 * describeStatus(ledgerStatus(rows)).split('\n')[0] // => 'Green through step 4 of 21.'
 * ```
 */
export function describeStatus(
  status: LedgerStatus,
  openRows: readonly OpenRow[] = status.firstOpen,
): string {
  const { totals } = status
  const lines = [
    // "Green through step 0" would read as a green step, so no green step is said in its own words
    status.greenThrough === 0
      ? `No step of ${LAST_STEP} is green.`
      : `Green through step ${status.greenThrough} of ${LAST_STEP}.`,
    `${totals.rows} rows: ${totals.met} met, ${totals.owner} the owner’s, ${totals.open} open (${totals.openBuilt} built with a check not yet seen failing, ${totals.openPartly} partly built, ${totals.openNotBuilt} not built).`,
    '',
    'step  met  open  owner',
    ...status.steps.map(
      (step) =>
        `${String(step.step).padStart(4)}${String(step.met).padStart(5)}${String(step.open).padStart(6)}${String(step.owner).padStart(7)}`,
    ),
  ]
  // Each step that has a row to name, in order, under a heading of its own
  for (const { step } of status.steps) {
    const ofStep = openRows.filter((row) => row.step === step)
    // A step with nothing to name gets no heading
    if (ofStep.length === 0) continue
    lines.push(
      '',
      step === 0
        ? 'Open among the rules that stand through every step:'
        : `Open in step ${step}:`,
      ...ofStep.map(
        (row) =>
          `- ${row.id} (${BUILT_LABELS[row.built]}): ${row.requires}${row.note === undefined ? '' : ` ${row.note}`}`,
      ),
    )
  }
  return lines.join('\n')
}

/**
 * Writes what the status script prints: the ledger's problems when it has any, which is a failure, since counts of
 * the sound rows alone would mislead; otherwise the plan's state ({@link describeStatus}).
 *
 * `scripts/spec-status.ts` calls it and exits with a failure when it says so.
 *
 * @param ledger - The ledger, as {@link readLedger} gives it.
 * @param options - `everyOpenRow`: name the open rows of every step, and not of the first step that is not green
 *   alone.
 * @returns The text to print, and whether the command failed.
 *
 * @example
 * ```ts
 * ledgerReport(readLedger(process.cwd()), { everyOpenRow: false }).failed // => false
 * ```
 */
export function ledgerReport(
  ledger: Ledger,
  options: { readonly everyOpenRow: boolean },
): { readonly text: string; readonly failed: boolean } {
  const { problems, rows } = ledger
  // A ledger with a problem is not counted
  if (problems.length > 0) {
    return {
      failed: true,
      text: [
        `The ledger has ${problems.length === 1 ? 'a problem' : `${problems.length} problems`}, so nothing is counted:`,
        ...problems.map((problem) => `- ${problem}`),
      ].join('\n'),
    }
  }
  const status = ledgerStatus(rows)
  return {
    failed: false,
    text: options.everyOpenRow
      ? describeStatus(
          status,
          rows.filter((row) => row.state === 'open'),
        )
      : describeStatus(status),
  }
}

/**
 * Gives a reader of the project's files for {@link checkProblems}: a file's text by its path from the project's
 * root, and nothing for a path that names no file.
 *
 * The root guard test calls it, so that the test itself holds no branch.
 *
 * @param projectRoot - The project's folder.
 * @returns The reader.
 *
 * @example
 * ```ts
 * projectFileReader(process.cwd())('licence.test.ts') // => "import { readFileSync } from 'node:fs'…"
 * ```
 */
export function projectFileReader(
  projectRoot: string,
): (path: string) => string | undefined {
  return (path) => {
    const file = join(projectRoot, path)
    return existsSync(file) ? readFileSync(file, 'utf8') : undefined
  }
}
