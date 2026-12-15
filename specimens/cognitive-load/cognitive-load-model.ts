/**
 * The rules of the cognitive load specimen: where the reader is (a phase), the run in progress (the version, the screen,
 * the open task card, the look-backs and the answers), what a finished run measured, the reducer that moves from one
 * to the next, and every sentence the page says about them. Pure TypeScript with no DOM and no clock: a time comes in
 * as an argument, so that every rule is tested with no timer at all.
 *
 * The page never makes up a score. It counts what a screen holds ({@link countScreen}) and it measures the reader's own
 * run: the time from the start to Place order, the times the task card was opened again, and the requirements that were
 * not met.
 */

import {
  EMPTY_ANSWERS,
  REQUIREMENTS,
  SCREENS,
  VERSION_NAMES,
  applyAnswer,
  checkAnswers,
  countScreen,
  largestScreen,
  screenAt,
  totalCounts,
} from './parcel-desk.ts'
import type {
  ActionKey,
  AnswerChange,
  Answers,
  RequirementId,
  ScreenCounts,
  Version,
} from './parcel-desk.ts'

/** Where the specimen is: choosing a version, working in one, one result in, both results in, or just cleared. */
type Phase = 'choosing' | 'working' | 'submitted' | 'compared' | 'reset'

/** The name the page gives each {@link Phase}. */
export const PHASE_NAMES: Readonly<Record<Phase, string>> = {
  choosing: 'Choosing',
  working: 'Working',
  submitted: 'Submitted',
  compared: 'Compared',
  reset: 'Reset',
}

/** One run of the task in progress. */
export interface Run {
  /** The version the reader works in. */
  readonly version: Version
  /** The clock's reading when the run started. */
  readonly startedAt: number
  /** The screen the reader is on, from 0. */
  readonly screenIndex: number
  /** Whether the task card is open. It is open when the run starts. */
  readonly taskOpen: boolean
  /** How many times the reader opened the task card again after closing it. */
  readonly looksBack: number
  /** How many times the reader moved from one screen to another (Next, Back or Skip). */
  readonly moves: number
  /** What the reader has answered so far. */
  readonly answers: Answers
}

/** What one finished run measured. */
export interface RunResult {
  /** The version that was run. */
  readonly version: Version
  /** The time from the start to Place order, in milliseconds. */
  readonly elapsedMs: number
  /** The times the task card was opened again. */
  readonly looksBack: number
  /** The moves from one screen to another. */
  readonly moves: number
  /** The requirements that were not met, in the task card's order. */
  readonly missed: readonly RequirementId[]
  /** The counts of the screen that held the most. */
  readonly largest: ScreenCounts
}

/** The latest result of each version; a version that was not run yet has none. */
type Results = Readonly<Partial<Record<Version, RunResult>>>

/** Both versions' results, which the comparison needs. */
export interface ComparedResults {
  /** The crowded form's latest result. */
  readonly crowded: RunResult
  /** The staged flow's latest result. */
  readonly staged: RunResult
}

/** Everything the specimen draws from. The run exists only while the reader works; the last result only after one. */
export type CognitiveLoadState =
  | { readonly phase: 'choosing' | 'reset'; readonly results: Results }
  | {
      readonly phase: 'working'
      readonly results: Results
      readonly run: Run
    }
  | {
      readonly phase: 'submitted' | 'compared'
      readonly results: Results
      readonly last: RunResult
    }

/** What can happen to the specimen. */
export type CognitiveLoadAction =
  /** The reader chose a version to try. */
  | { readonly type: 'begin'; readonly version: Version; readonly at: number }
  /** The reader changed an answer. */
  | { readonly type: 'answer'; readonly change: AnswerChange }
  /** The reader pressed Next. */
  | { readonly type: 'next' }
  /** The reader pressed Back. */
  | { readonly type: 'back' }
  /** The reader pressed Skip. */
  | { readonly type: 'skip' }
  /** The reader opened or closed the task card. */
  | { readonly type: 'toggleTask' }
  /** The reader pressed Place order. */
  | { readonly type: 'submit'; readonly at: number }
  /** The reader pressed Reset. */
  | { readonly type: 'reset' }

/**
 * The state the specimen starts in: choosing a version, with no result.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialCognitiveLoadState().phase // => 'choosing'
 * ```
 */
export function initialCognitiveLoadState(): CognitiveLoadState {
  return { phase: 'choosing', results: {} }
}

/**
 * Tells whether a button of the screen does anything on the screen the run is on.
 *
 * @param run - The run.
 * @param key - The button.
 * @returns Whether the screen has the button and it is available.
 */
function hasAction(run: Run, key: ActionKey): boolean {
  return screenAt(run.version, run.screenIndex).actions.some(
    (action) => action.key === key && action.available,
  )
}

/**
 * Changes the run, when there is one.
 *
 * @param state - The state.
 * @param update - What to do to the run.
 * @returns The state with the changed run; the same state outside Working, or when the run did not change.
 */
function updateRun(
  state: CognitiveLoadState,
  update: (run: Run) => Run,
): CognitiveLoadState {
  // Outside Working there is no run to change
  if (state.phase !== 'working') {
    return state
  }
  const run = update(state.run)
  return run === state.run ? state : { ...state, run }
}

/**
 * Starts a run of a version. A run that is going on is not interrupted.
 *
 * @param state - The state.
 * @param version - The version to try.
 * @param at - The clock's reading.
 * @returns The Working state, with the task card open and nothing answered.
 */
function begin(
  state: CognitiveLoadState,
  version: Version,
  at: number,
): CognitiveLoadState {
  // A run is going on: Try has nothing to do
  if (state.phase === 'working') {
    return state
  }
  return {
    phase: 'working',
    results: state.results,
    run: {
      version,
      startedAt: at,
      screenIndex: 0,
      taskOpen: true,
      looksBack: 0,
      moves: 0,
      answers: EMPTY_ANSWERS,
    },
  }
}

/**
 * Moves to another screen, when the screen has the button for it.
 *
 * @param state - The state.
 * @param key - The button that was pressed.
 * @param offset - How many screens it moves: 1 forward, -1 back.
 * @returns The state on the other screen; the same state when the button is not on the screen or is not available.
 */
function move(
  state: CognitiveLoadState,
  key: ActionKey,
  offset: number,
): CognitiveLoadState {
  return updateRun(state, (run) =>
    hasAction(run, key)
      ? { ...run, screenIndex: run.screenIndex + offset, moves: run.moves + 1 }
      : run,
  )
}

/**
 * Opens or closes the task card. Opening it again after it was closed is a look back; closing it, and the first
 * reading, are not.
 *
 * @param state - The state.
 * @returns The state with the card flipped.
 */
function toggleTask(state: CognitiveLoadState): CognitiveLoadState {
  return updateRun(state, (run) => ({
    ...run,
    taskOpen: !run.taskOpen,
    looksBack: run.taskOpen ? run.looksBack : run.looksBack + 1,
  }))
}

/**
 * Finds both results, when the reader has run both versions.
 *
 * @param results - The latest result of each version.
 * @returns Both, or `null` while one is missing.
 *
 * @example
 * ```ts
 * comparedResultsOf({}) // => null
 * ```
 */
export function comparedResultsOf(results: Results): ComparedResults | null {
  const { crowded, staged } = results
  return crowded === undefined || staged === undefined
    ? null
    : { crowded, staged }
}

/**
 * Ends the run at Place order: checks the answers against the task, keeps the run's measures as the version's latest
 * result, and says whether both versions now have one.
 *
 * @param state - The state.
 * @param at - The clock's reading.
 * @returns The Submitted state, or the Compared state when both versions have a result; the same state when no run is
 * going on or the screen has no Place order.
 */
function submit(state: CognitiveLoadState, at: number): CognitiveLoadState {
  // Place order exists only on the last screen of a run
  if (state.phase !== 'working' || !hasAction(state.run, 'placeOrder')) {
    return state
  }
  const { run } = state
  const last: RunResult = {
    version: run.version,
    elapsedMs: Math.max(0, Math.round(at - run.startedAt)),
    looksBack: run.looksBack,
    moves: run.moves,
    missed: checkAnswers(run.answers),
    largest: largestScreen(run.version).counts,
  }
  // Each version keeps its latest result only
  const results: Results = { ...state.results, [run.version]: last }
  return {
    phase: comparedResultsOf(results) === null ? 'submitted' : 'compared',
    results,
    last,
  }
}

/**
 * Says what one action does to the state. An action that makes no sense in the phase (Next with no run, Skip on a screen
 * that has none) changes nothing.
 *
 * The specimen's `useReducer` calls it.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * cognitiveLoadReducer(initialCognitiveLoadState(), { type: 'begin', version: 'staged', at: 0 }).phase // => 'working'
 * ```
 */
export function cognitiveLoadReducer(
  state: CognitiveLoadState,
  action: CognitiveLoadAction,
): CognitiveLoadState {
  // Each action moves the run its own way
  switch (action.type) {
    case 'begin':
      return begin(state, action.version, action.at)
    case 'answer':
      return updateRun(state, (run) => ({
        ...run,
        answers: applyAnswer(run.answers, action.change),
      }))
    case 'next':
      return move(state, 'next', 1)
    case 'back':
      return move(state, 'back', -1)
    case 'skip':
      return move(state, 'skip', 1)
    case 'toggleTask':
      return toggleTask(state)
    case 'submit':
      return submit(state, action.at)
    case 'reset':
      // Reset clears every result and any run, whatever the phase
      return { phase: 'reset', results: {} }
  }
}

/**
 * Writes where the reader is in a run: the version and the screen's place in it.
 *
 * The "On screen now" panel shows it above the counts.
 *
 * @param run - The run.
 * @returns For example `Staged flow, screen 2 of 5`.
 *
 * @example
 * ```ts
 * screenPosition({ ...run, version: 'staged', screenIndex: 1 }) // => 'Staged flow, screen 2 of 5'
 * ```
 */
export function screenPosition(run: Run): string {
  return `${VERSION_NAMES[run.version]}, screen ${run.screenIndex + 1} of ${SCREENS[run.version].length}`
}

/**
 * Counts what is on the screen the reader looks at.
 *
 * @param run - The run.
 * @returns The four counts of that screen with the answers so far.
 *
 * @example
 * ```ts
 * onScreenNow({ ...run, version: 'crowded', screenIndex: 0 }).fields // => 9
 * ```
 */
export function onScreenNow(run: Run): ScreenCounts {
  return countScreen(screenAt(run.version, run.screenIndex), run.answers)
}

/**
 * Writes a time the way the page shows it: seconds, one decimal.
 *
 * @param milliseconds - A time in milliseconds.
 * @returns The time in seconds with the unit.
 *
 * @example
 * ```ts
 * formatSeconds(41_260) // => '41.3 s'
 * ```
 */
export function formatSeconds(milliseconds: number): string {
  return `${(Math.round(milliseconds / 100) / 10).toFixed(1)} s`
}

/** Writes a count and its noun: `1 time`, `2 times`. */
function counted(count: number, noun: string): string {
  return `${count} ${count === 1 ? noun : `${noun}s`}`
}

/**
 * Names the requirements that were not met, in words and never as "wrong".
 *
 * @param missed - The ids of the requirements that were not met.
 * @returns For example `Missed: signature on delivery.`, or `Missed: nothing.` when every one was met.
 *
 * @example
 * ```ts
 * missedSentence(['signature']) // => 'Missed: signature on delivery.'
 * ```
 */
export function missedSentence(missed: readonly RequirementId[]): string {
  const names = missedNames(missed)
  return names.length === 0
    ? 'Missed: nothing.'
    : `Missed: ${names.join(', ')}.`
}

/** Finds the words for the requirements that were not met, in the task card's order. */
function missedNames(missed: readonly RequirementId[]): readonly string[] {
  return REQUIREMENTS.filter((requirement) =>
    missed.includes(requirement.id),
  ).map((requirement) => requirement.missedText)
}

/** Says what a finished run measured, in three short sentences. */
function resultSentence(result: RunResult): string {
  return `${VERSION_NAMES[result.version]} placed in ${formatSeconds(result.elapsedMs)}. Looked back at the task ${counted(result.looksBack, 'time')}. ${missedSentence(result.missed)}`
}

/** Says what the reader sees and does in a run: that it started, or which screen it is on now. */
function workingLine(run: Run): string {
  const screen = screenAt(run.version, run.screenIndex)
  const fields = onScreenNow(run).fields
  // The form on one screen counts its fields, a field and its verb in the singular at one; a step says where it is
  const where =
    screen.stepLine === null
      ? `All ${counted(fields, 'field')} ${fields === 1 ? 'is' : 'are'} on one screen. Press Place order when you are done.`
      : `${screen.stepLine}: ${screen.title}.`
  // The first line of a run says it started; a later one says only where the reader is
  return run.moves === 0
    ? `${VERSION_NAMES[run.version]} started. The task card is open. ${where}`
    : where
}

/**
 * Writes the sentence under the state's name: what to do next, or what the last event was.
 *
 * The status line shows it, and a screen reader hears it as the panel's live text. It changes when a run starts, when
 * the screen changes and when a run ends, and at no other time.
 *
 * @param state - The state.
 * @returns One to four sentences.
 *
 * @example
 * ```ts
 * statusLine(initialCognitiveLoadState()) // => 'Pick a version to try. The task is the same in both.'
 * ```
 */
export function statusLine(state: CognitiveLoadState): string {
  // Each phase says its own line
  switch (state.phase) {
    case 'choosing':
      return 'Pick a version to try. The task is the same in both.'
    case 'reset':
      return 'Cleared. Pick a version to try.'
    case 'working':
      return workingLine(state.run)
    case 'submitted':
      return `${resultSentence(state.last)} Try the other version to compare.`
    case 'compared':
      return `${resultSentence(state.last)} Both versions have a result: compare them below.`
  }
}

/** Writes how many requirements a run missed, and which. */
function missedValue(result: RunResult): string {
  const names = missedNames(result.missed)
  const count = `${result.missed.length} of ${REQUIREMENTS.length}`
  return names.length === 0 ? count : `${count}: ${names.join(', ')}`
}

/** One thing a finished run is described by: its name and how to write its value. */
interface Measure {
  /** What was measured or counted. */
  readonly name: string
  /** Writes the value of a run. */
  readonly read: (result: RunResult) => string
}

/** The measures of a run, in the order the card and the table list them: the reader's own first, then the counts. */
const MEASURES: readonly Measure[] = [
  { name: 'Time', read: (result) => formatSeconds(result.elapsedMs) },
  {
    name: 'Looked back at the task',
    read: (result) => counted(result.looksBack, 'time'),
  },
  { name: 'Requirements missed', read: missedValue },
  { name: 'Screen changes', read: (result) => String(result.moves) },
  {
    name: 'Screens in this version',
    read: (result) => String(SCREENS[result.version].length),
  },
  {
    name: 'Fields on the busiest screen',
    read: (result) => String(result.largest.fields),
  },
  {
    name: 'Choices on the busiest screen',
    read: (result) => String(result.largest.choices),
  },
  {
    name: 'Words on the busiest screen',
    read: (result) => String(result.largest.words),
  },
]

/** One line of a result: what was measured and the value. */
interface ResultRow {
  /** What was measured. */
  readonly measure: string
  /** The value, in words. */
  readonly value: string
}

/**
 * Lists what a run measured and counted, as rows of a name and a value.
 *
 * The result card draws it after Place order.
 *
 * @param result - A finished run.
 * @returns The rows: the reader's own measures first, then what the busiest screen held.
 *
 * @example
 * ```ts
 * resultRows(result)[0] // => { measure: 'Time', value: '41.3 s' }
 * ```
 */
export function resultRows(result: RunResult): readonly ResultRow[] {
  return MEASURES.map((measure) => ({
    measure: measure.name,
    value: measure.read(result),
  }))
}

/** One line of the comparison: what was measured, and the value in each version. */
interface ComparisonRow {
  /** What was measured. */
  readonly measure: string
  /** The crowded form's value. */
  readonly crowded: string
  /** The staged flow's value. */
  readonly staged: string
}

/**
 * Lists the two runs side by side, a row for each measure. It draws from the same measures as {@link resultRows}, so the
 * table and the card never differ.
 *
 * The comparison table draws it once both versions have a result.
 *
 * @param results - The latest result of each version.
 * @returns One row for each measure.
 *
 * @example
 * ```ts
 * comparisonRows(results)[0] // => { measure: 'Time', crowded: '41.3 s', staged: '53.6 s' }
 * ```
 */
export function comparisonRows(
  results: ComparedResults,
): readonly ComparisonRow[] {
  return MEASURES.map((measure) => ({
    measure: measure.name,
    crowded: measure.read(results.crowded),
    staged: measure.read(results.staged),
  }))
}

/** The subject of a sentence about a version. */
const SUBJECTS: Readonly<Record<Version, string>> = {
  crowded: 'The crowded form',
  staged: 'The staged flow',
}

/** A version in the middle of a sentence. */
const OBJECTS: Readonly<Record<Version, string>> = {
  crowded: 'the crowded form',
  staged: 'the staged flow',
}

/** The two versions, one to compare and the one it is compared with. */
interface Contrast {
  /** The version with the higher number. */
  readonly more: Version
  /** The version with the lower number. */
  readonly fewer: Version
  /** The higher number. */
  readonly high: number
  /** The lower number. */
  readonly low: number
}

/**
 * Compares one number of the two runs.
 *
 * @param results - Both results.
 * @param measure - Reads the number from a result.
 * @returns Which version had more, and the two numbers; `null` when they are equal.
 */
function contrastOf(
  results: ComparedResults,
  measure: (result: RunResult) => number,
): Contrast | null {
  const crowded = measure(results.crowded)
  const staged = measure(results.staged)
  // Equal numbers have no version that leads
  if (crowded === staged) {
    return null
  }
  return crowded > staged
    ? { more: 'crowded', fewer: 'staged', high: crowded, low: staged }
    : { more: 'staged', fewer: 'crowded', high: staged, low: crowded }
}

/** Reads a time to the tenth of a second, as the page shows it, so that two times that look equal compare equal. */
function tenthsOf(result: RunResult): number {
  return Math.round(result.elapsedMs / 100)
}

/** Says which run took longer, or that the two took the same time. */
function timeSentence(results: ComparedResults): string {
  const contrast = contrastOf(results, tenthsOf)
  // The same tenth of a second: no version took longer
  if (contrast === null) {
    return `Both took the same time, ${formatSeconds(results.crowded.elapsedMs)}.`
  }
  return `${SUBJECTS[contrast.more]} took ${formatSeconds((contrast.high - contrast.low) * 100)} longer than ${OBJECTS[contrast.fewer]}.`
}

/** Says which run looked back at the task more often, or that the two looked back as often. */
function looksSentence(results: ComparedResults): string {
  const contrast = contrastOf(results, (result) => result.looksBack)
  // The same number of look-backs: no version looked back more
  if (contrast === null) {
    return `Both looked back at the task ${counted(results.crowded.looksBack, 'time')}.`
  }
  const gap = contrast.high - contrast.low
  return `${SUBJECTS[contrast.more]} looked back at the task ${gap} more ${gap === 1 ? 'time' : 'times'} (${contrast.high} against ${contrast.low}).`
}

/** Says which run missed more requirements, or that the two missed as many. */
function missesSentence(results: ComparedResults): string {
  const contrast = contrastOf(results, (result) => result.missed.length)
  // When both runs missed as many, no side is named
  if (contrast === null) {
    const count = results.crowded.missed.length
    return count === 0
      ? 'Neither version missed a requirement.'
      : `Both missed ${counted(count, 'requirement')}.`
  }
  const gap = contrast.high - contrast.low
  return `${SUBJECTS[contrast.more]} missed ${gap} more ${gap === 1 ? 'requirement' : 'requirements'} (${contrast.high} against ${contrast.low}).`
}

/**
 * Compares the two runs in a few sentences made of the numbers alone: which took longer, which looked back more often,
 * which missed more, and what both versions hold. It never says which version is better.
 *
 * The comparison draws it under the table.
 *
 * @param results - The latest result of each version.
 * @returns The sentences, ending with the one about the fields and choices that both versions hold.
 *
 * @example
 * ```ts
 * compareRuns(results) // => 'The staged flow took 12.3 s longer than the crowded form. ... Both versions hold the same 9 fields and 16 choices: ...'
 * ```
 */
export function compareRuns(results: ComparedResults): string {
  const totals = totalCounts('crowded')
  // The staged flow has five screens: parcel-desk.test.ts fails if it ever has another number
  return [
    timeSentence(results),
    looksSentence(results),
    missesSentence(results),
    `Both versions hold the same ${counted(totals.fields, 'field')} and ${counted(totals.choices, 'choice')}: the staged flow spreads them over five screens, and it costs steps.`,
  ].join(' ')
}
