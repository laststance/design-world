/** The five things a row of the task can be. */
export type RowKind =
  'done' | 'running' | 'next' | 'queued' | 'failed' | 'skipped'

/** The small mark drawn inside a chip: a letter on a rounded square, never a real application's icon. */
interface ChipMark {
  /** The letter on the square. */
  readonly letter: string
  /** The name of the place the step works in, set beside the letter. */
  readonly name: string
}

/** One step of the made-up task: how its sentence reads in each tense and what its result figure says. */
export interface TaskRow {
  /** The row's id, unique in the task. */
  readonly id: string
  /** The sentence of a finished step, before its chip. */
  readonly past: string
  /** The sentence of the step that is running, before its chip. */
  readonly present: string
  /** The sentence of a step that has not begun, before its chip. */
  readonly plain: string
  /** The chip at the end of the sentence. */
  readonly chip: ChipMark
  /** What the right column says once the step is finished. */
  readonly figure: string
  /** What the right column says while the step runs: a live fraction. */
  readonly fraction: string
}

/** The steps of the made-up task, in the order they run. */
export const TASK_ROWS: readonly TaskRow[] = [
  {
    id: 'compare',
    past: 'Compared 3 suppliers',
    present: 'Comparing 3 suppliers',
    plain: 'Compare 3 suppliers',
    chip: { letter: 'W', name: 'Web' },
    figure: '41 sources',
    fraction: '2 of 3 suppliers',
  },
  {
    id: 'prices',
    past: 'Filled the price sheet in',
    present: 'Filling the price sheet in',
    plain: 'Fill the price sheet in',
    chip: { letter: 'S', name: 'Sheet' },
    figure: '24 rows',
    fraction: '9 of 24 rows',
  },
  {
    id: 'summary',
    past: 'Built the summary in',
    present: 'Building the summary in',
    plain: 'Build the summary in',
    chip: { letter: 'D', name: 'Slides' },
    figure: '12 slides',
    fraction: '7 of 12 slides',
  },
  {
    id: 'send',
    past: 'Sent the highlights to',
    present: 'Sending the highlights to',
    plain: 'Send the highlights to',
    chip: { letter: '#', name: '#studio' },
    figure: '5 highlights',
    fraction: '2 of 5 highlights',
  },
]

/** Where the task is: how many steps are finished, and whether the one that ran has failed. */
interface TaskState {
  /** How many steps are finished; the step after them is the one that runs. */
  readonly finished: number
  /** Whether the step that runs has failed, which stops the task there. */
  readonly hasFailed: boolean
}

/** What can happen to the task. */
type TaskAction =
  /** The reader pressed Advance: the running step ends and the next one begins. */
  | { readonly type: 'advance' }
  /** The reader made the running step fail. */
  | { readonly type: 'fail' }
  /** The reader pressed Start over. */
  | { readonly type: 'reset' }

/** The state the specimen arrives in: two steps done, the third running and the fourth next. */
export const INITIAL_TASK_STATE: TaskState = { finished: 2, hasFailed: false }

/**
 * Tells whether a step is running now: some step is left and the task has not failed.
 *
 * @param state - The task's state.
 * @returns Whether Advance and Fail have a step to work on.
 *
 * @example
 * ```ts
 * isRunning({ finished: 2, hasFailed: false }) // => true
 * ```
 */
export function isRunning(state: TaskState): boolean {
  return state.finished < TASK_ROWS.length && !state.hasFailed
}

/**
 * Moves the task on: Advance ends the running step, Fail stops the task at it, Start over goes back to the first step.
 *
 * The task steps specimen runs it in a reducer.
 *
 * @param state - The state before the action.
 * @param action - What happened.
 * @returns The state after it.
 *
 * @example
 * ```ts
 * taskReducer({ finished: 2, hasFailed: false }, { type: 'advance' }) // => { finished: 3, hasFailed: false }
 * ```
 */
export function taskReducer(state: TaskState, action: TaskAction): TaskState {
  // Each action is one kind of change
  switch (action.type) {
    case 'advance':
      return isRunning(state)
        ? { ...state, finished: state.finished + 1 }
        : state
    case 'fail':
      return isRunning(state) ? { ...state, hasFailed: true } : state
    case 'reset':
      return { finished: 0, hasFailed: false }
  }
}

/**
 * Says what kind of row a step is in the task's state.
 *
 * @param state - The task's state.
 * @param place - The step's place in {@link TASK_ROWS}.
 * @returns `done` before the running step, `running` or `failed` at it, `next` for the step right after it, `queued`
 * for the rest, and `skipped` for the steps after a failure.
 *
 * @example
 * ```ts
 * kindOf({ finished: 2, hasFailed: false }, 3) // => 'next'
 * ```
 */
export function kindOf(state: TaskState, place: number): RowKind {
  // A finished step is done whatever came after it
  if (place < state.finished) {
    return 'done'
  }
  // The step at the line is the one that runs, or the one that failed
  if (place === state.finished) {
    return state.hasFailed ? 'failed' : 'running'
  }
  // After a failure nothing else runs
  if (state.hasFailed) {
    return 'skipped'
  }
  return place === state.finished + 1 ? 'next' : 'queued'
}

/**
 * Gives the sentence of a row in the tense of its kind.
 *
 * @param row - The step.
 * @param kind - The row's kind.
 * @returns The words before the chip.
 *
 * @example
 * ```ts
 * leadOf(TASK_ROWS[2], 'running') // => 'Building the summary in'
 * ```
 */
export function leadOf(row: TaskRow, kind: RowKind): string {
  // Finished work is told in the past tense, a running step as it happens, and the rest as a thing to do
  if (kind === 'done') {
    return row.past
  }
  return kind === 'running' || kind === 'failed' ? row.present : row.plain
}

/**
 * Gives the words of a row's right column: the figure of a finished step, the live fraction of the running one, and a
 * plain word for the rest.
 *
 * @param row - The step.
 * @param kind - The row's kind.
 * @returns The result figure.
 *
 * @example
 * ```ts
 * resultOf(TASK_ROWS[2], 'running') // => '7 of 12 slides'
 * ```
 */
export function resultOf(row: TaskRow, kind: RowKind): string {
  // Each kind has its own words
  switch (kind) {
    case 'done':
      return row.figure
    case 'running':
      return row.fraction
    case 'next':
      return 'Next'
    case 'queued':
      return 'Queued'
    case 'failed':
      return 'Stopped'
    case 'skipped':
      return 'Not run'
  }
}

/** The word a screen reader hears before each row's sentence, since the glyph is a picture. */
export const KIND_WORDS: Readonly<Record<RowKind, string>> = {
  done: 'Done',
  running: 'Running',
  next: 'Next',
  queued: 'Queued',
  failed: 'Failed',
  skipped: 'Not run',
}

/** What the header's pill says and how it is drawn. */
interface HeaderPill {
  /** The pill's words. */
  readonly words: string
  /** The look of the pill. */
  readonly tone: 'running' | 'done' | 'failed'
}

/**
 * Gives the header pill: Running while a step runs, Done once every step is finished, Stopped after a failure.
 *
 * @param state - The task's state.
 * @returns The pill's words and look.
 *
 * @example
 * ```ts
 * headerOf({ finished: 4, hasFailed: false }) // => { words: 'Done', tone: 'done' }
 * ```
 */
export function headerOf(state: TaskState): HeaderPill {
  // A failure and an end each change the pill
  if (state.hasFailed) {
    return { words: 'Stopped', tone: 'failed' }
  }
  return state.finished >= TASK_ROWS.length
    ? { words: 'Done', tone: 'done' }
    : { words: 'Running', tone: 'running' }
}

/**
 * Says what the live region holds after a change: the step that now runs, or the end of the task.
 *
 * @param state - The task's state.
 * @returns The sentence for a screen reader.
 *
 * @example
 * ```ts
 * statusOf({ finished: 2, hasFailed: false }) // => 'Step 3 of 4 is running: Building the summary in Slides, 7 of 12 slides.'
 * ```
 */
export function statusOf(state: TaskState): string {
  const row = TASK_ROWS[state.finished]
  // Every step is finished
  if (row === undefined) {
    return `All ${String(TASK_ROWS.length)} steps are done.`
  }
  const place = `Step ${String(state.finished + 1)} of ${String(TASK_ROWS.length)}`
  // A failure stops the task at its step
  if (state.hasFailed) {
    return `${place} failed: ${row.present} ${row.chip.name}. The steps after it did not run.`
  }
  return `${place} is running: ${row.present} ${row.chip.name}, ${row.fraction}.`
}
