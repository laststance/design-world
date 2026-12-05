/**
 * The data and the rules of the aesthetic-usability effect specimen: one made-up callback form built two ways (plain and
 * polished) with the same four fields and the same flaw, the four tasks the reader does one run at a time, the phases of
 * a run, the reducer that moves between them, how slips are found, and the numbers and sentences the summary is made of.
 * Pure TypeScript with no DOM and no clock: a time comes in as an argument, so that every rule is tested with no timer.
 *
 * A run is only appended to the list when the reader has rated it. Until then the state holds the answers and the time
 * of the run that is waiting for its rating, and no {@link Run} with slips exists, so no part of the page can show a time or a
 * slip before the rating is given.
 */

/** The two builds of the same form: one that looks like a default page, one that is designed. */
export type Build = 'plain' | 'polished'

/** The builds in the order the summary table lists them. */
const BUILDS: readonly Build[] = ['plain', 'polished']

/** The word the page uses for each build, which names a row of the summary table and a caption. */
const BUILD_NAMES: Readonly<Record<Build, string>> = {
  plain: 'Plain',
  polished: 'Polished',
}

/** How many runs the reader does: two on each build. */
export const RUN_COUNT = 4

/**
 * The build of each run, plain, polished, polished, plain, so that getting used to the task (practice) lands on both
 * builds equally instead of on one.
 */
export const BUILD_ORDER: readonly Build[] = [
  'plain',
  'polished',
  'polished',
  'plain',
]

/** A weekday the form offers. */
type Day = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday'

/** The days the form's select offers, in order. */
export const DAYS: readonly Day[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
]

/** What the select holds: a day, or `''` before the reader chose one. */
type DayChoice = Day | ''

/** The part of the day a task asks for, in plain words. */
type DayPart = 'morning' | 'afternoon'

/**
 * The form's flaw: two options called the first and the second round. They mean the morning and the afternoon, and
 * nothing on the form says so.
 */
type Round = 'first' | 'second'

/** The rounds in the order the form lists them. */
export const ROUNDS: readonly Round[] = ['first', 'second']

/** The words on each option of the Round field. */
export const ROUND_LABELS: Readonly<Record<Round, string>> = {
  first: 'First round',
  second: 'Second round',
}

/** The round that a part of the day means: the morning is the first round and the afternoon the second. */
const ROUND_OF_DAY_PART: Readonly<Record<DayPart, Round>> = {
  morning: 'first',
  afternoon: 'second',
}

/** What the Round field holds: a round, or `''` before the reader chose one. */
type RoundChoice = Round | ''

/** One of the four fields of the form. */
type FieldName = 'name' | 'phone' | 'day' | 'round'

/** The fields in the order the form stands in, which is also the order slips are listed in. */
const FIELD_ORDER: readonly FieldName[] = ['name', 'phone', 'day', 'round']

/** The words of each field's label (the Round field's is its legend). */
export const FIELD_LABELS: Readonly<Record<FieldName, string>> = {
  name: 'Your name',
  phone: 'Phone number',
  day: 'Day',
  round: 'Round',
}

/** The words of the select's first option, which stands for no day chosen. */
export const DAY_PLACEHOLDER = 'Choose a day'

/** What the reader has put into the four fields. */
export interface Answers {
  /** The text of the name field. */
  readonly name: string
  /** The text of the phone field. */
  readonly phone: string
  /** The day selected, or `''`. */
  readonly day: DayChoice
  /** The round selected, or `''`. */
  readonly round: RoundChoice
}

/** The form before the reader touched it. */
export const EMPTY_ANSWERS: Answers = {
  name: '',
  phone: '',
  day: '',
  round: '',
}

/** One change of one field, which the form reports to the reducer. */
export type AnswerChange =
  | { readonly field: 'name' | 'phone'; readonly value: string }
  | { readonly field: 'day'; readonly value: DayChoice }
  | { readonly field: 'round'; readonly value: Round }

/** What the reader is asked to do in one run: a time of the week to ask for, and the person to give. */
interface Task {
  /** The weekday to ask for. */
  readonly day: Day
  /** Whether the callback is for the morning or the afternoon. */
  readonly dayPart: DayPart
  /** The name to give. */
  readonly name: string
  /** The phone number to give, as the task writes it. */
  readonly phone: string
}

/** The task of the first run, which stands in for an index that has no task (it never happens). */
const FIRST_TASK: Task = {
  day: 'Thursday',
  dayPart: 'morning',
  name: 'Ayla Rowe',
  phone: '555 0142',
}

/** The four tasks, one for each run, every name and number made up. */
export const TASKS: readonly Task[] = [
  FIRST_TASK,
  {
    day: 'Monday',
    dayPart: 'afternoon',
    name: 'Tomas Vell',
    phone: '555 0177',
  },
  {
    day: 'Wednesday',
    dayPart: 'afternoon',
    name: 'Priya Sandoval',
    phone: '555 0113',
  },
  { day: 'Friday', dayPart: 'morning', name: 'Jonas Eke', phone: '555 0168' },
]

/**
 * Finds the task of the n-th run.
 *
 * @param runIndex - How many runs the reader has already rated, from 0.
 * @returns The task of the next run.
 *
 * @example
 * ```ts
 * taskOfRun(1).name // => 'Tomas Vell'
 * ```
 */
export function taskOfRun(runIndex: number): Task {
  return TASKS.at(runIndex) ?? FIRST_TASK
}

/**
 * Finds the build of the n-th run.
 *
 * @param runIndex - How many runs the reader has already rated, from 0.
 * @returns The build of the next run.
 *
 * @example
 * ```ts
 * buildOfRun(2) // => 'polished'
 * ```
 */
export function buildOfRun(runIndex: number): Build {
  return BUILD_ORDER.at(runIndex) ?? 'plain'
}

/**
 * Writes a task the way the page says it to the reader.
 *
 * @param task - What the reader is asked to do.
 * @returns One sentence about the time to ask for, then the name and the phone number to give.
 *
 * @example
 * ```ts
 * taskText(taskOfRun(0)) // => 'Ask for a callback on Thursday morning. Name: Ayla Rowe. Phone: 555 0142.'
 * ```
 */
export function taskText(task: Task): string {
  return `Ask for a callback on ${task.day} ${task.dayPart}. Name: ${task.name}. Phone: ${task.phone}.`
}

/**
 * Turns the text of the select into a day choice, so that no string the browser hands over is taken for a day.
 *
 * The select's change handler calls it.
 *
 * @param value - The `value` of the selected option.
 * @returns The day with that name, or `''` for any other text (the placeholder).
 *
 * @example
 * ```ts
 * parseDayChoice('Friday') // => 'Friday'
 * parseDayChoice('') // => ''
 * ```
 */
export function parseDayChoice(value: string): DayChoice {
  return DAYS.find((day) => day === value) ?? ''
}

/**
 * Keeps only the digits of a phone number, so that `555-0142`, `555 0142` and `5550142` are the same number.
 *
 * @param phone - A phone number as typed.
 * @returns The digits, in order.
 *
 * @example
 * ```ts
 * digitsOf('(555) 0142') // => '5550142'
 * ```
 */
function digitsOf(phone: string): string {
  return phone.replace(/\D/gu, '')
}

/**
 * Tells whether one field matches what the task asked for.
 *
 * A name compares without case and without the spaces at its ends, a phone number by its digits, a day by its name and
 * the round by what the part of the day means.
 *
 * @param task - What the reader was asked to do.
 * @param answers - What the reader put in the form.
 * @param field - The field to check.
 * @returns Whether the field matches.
 */
function fieldMatches(task: Task, answers: Answers, field: FieldName): boolean {
  // Each field is judged by its own rule
  switch (field) {
    case 'name':
      return answers.name.trim().toLowerCase() === task.name.toLowerCase()
    case 'phone':
      return digitsOf(answers.phone) === digitsOf(task.phone)
    case 'day':
      return answers.day === task.day
    case 'round':
      return answers.round === ROUND_OF_DAY_PART[task.dayPart]
  }
}

/**
 * Lists the fields of a form that do not match the task: the slips of the run.
 *
 * The reducer calls it when a run is rated, and nothing shows the result before that.
 *
 * @param task - What the reader was asked to do.
 * @param answers - What the reader put in the form.
 * @returns The names of the fields that are wrong or empty, in the form's order: none to four.
 *
 * @example
 * ```ts
 * slipsOf(taskOfRun(0), { name: 'ayla rowe ', phone: '555-0142', day: 'Thursday', round: 'second' }) // => ['round']
 * ```
 */
export function slipsOf(task: Task, answers: Answers): readonly FieldName[] {
  return FIELD_ORDER.filter((field) => !fieldMatches(task, answers, field))
}

/**
 * Says what the reader put in a text field, in words.
 *
 * @param typed - The text of the field.
 * @returns `you left it empty`, or `you typed "…"` with the text.
 */
function typedWords(typed: string): string {
  const trimmed = typed.trim()
  return trimmed === '' ? 'you left it empty' : `you typed "${trimmed}"`
}

/**
 * Says what the reader chose in a select or a group of options, in words.
 *
 * @param chosen - The words of the option chosen, or `''` for none.
 * @returns `you chose nothing`, or `you chose …` with the option.
 */
function chosenWords(chosen: string): string {
  return chosen === '' ? 'you chose nothing' : `you chose ${chosen}`
}

/**
 * Describes one slip in words: the field, what the reader put there and what the task said.
 *
 * The result panel lists one of these for each slip of the run.
 *
 * @param task - What the reader was asked to do.
 * @param answers - What the reader put in the form.
 * @param field - A field that is a slip.
 * @returns For example `Round (you chose First round, the task said afternoon)`.
 *
 * @example
 * ```ts
 * describeSlip(taskOfRun(2), { ...EMPTY_ANSWERS, round: 'first' }, 'round') // => 'Round (you chose First round, the task said afternoon)'
 * ```
 */
export function describeSlip(
  task: Task,
  answers: Answers,
  field: FieldName,
): string {
  const label = FIELD_LABELS[field]
  // Each field says what the reader typed in its own words
  switch (field) {
    case 'name':
      return `${label} (${typedWords(answers.name)}, the task said ${task.name})`
    case 'phone':
      return `${label} (${typedWords(answers.phone)}, the task said ${task.phone})`
    case 'day':
      return `${label} (${chosenWords(answers.day)}, the task said ${task.day})`
    case 'round':
      return `${label} (${chosenWords(answers.round === '' ? '' : ROUND_LABELS[answers.round])}, the task said ${task.dayPart})`
  }
}

/** How easy a run felt, from 1 (hard) to 5 (easy). */
export type RatingValue = 1 | 2 | 3 | 4 | 5

/** The five ratings, hardest first. */
export const RATING_VALUES: readonly RatingValue[] = [1, 2, 3, 4, 5]

/** The words that go with each rating, which a screen reader hears after the number. */
const RATING_WORDS: Readonly<Record<RatingValue, string>> = {
  1: 'hard',
  2: 'fairly hard',
  3: 'in the middle',
  4: 'fairly easy',
  5: 'easy',
}

/**
 * Writes the accessible name of a rating button: the number and its word.
 *
 * @param value - The rating.
 * @returns For example `1, hard`.
 *
 * @example
 * ```ts
 * ratingLabel(5) // => '5, easy'
 * ```
 */
export function ratingLabel(value: RatingValue): string {
  return `${value}, ${RATING_WORDS[value]}`
}

/** The question the page asks after every run. */
export const RATING_QUESTION = 'How easy did that feel?'

/** A form the reader has sent and not yet rated: what was put in it and how long it took. */
interface Submission {
  /** What the reader put in the form. */
  readonly answers: Answers
  /** The time from Start run to Send request, in milliseconds. */
  readonly timeMs: number
}

/** One finished and rated run: everything the page shows after the rating and in the summary. */
export interface Run {
  /** Which run this is, from 1. */
  readonly number: number
  /** The build the reader used. */
  readonly build: Build
  /** What the reader was asked to do. */
  readonly task: Task
  /** What the reader put in the form. */
  readonly answers: Answers
  /** The time from Start run to Send request, in milliseconds. */
  readonly timeMs: number
  /** The fields that did not match the task. */
  readonly slips: readonly FieldName[]
  /** How easy the reader said it felt. */
  readonly rating: RatingValue
}

/** Where the specimen is, by the names the page shows. */
type Phase = 'ready' | 'working' | 'rating' | 'revealed' | 'finished' | 'reset'

/** The name the page gives each {@link Phase}. */
export const PHASE_NAMES: Readonly<Record<Phase, string>> = {
  ready: 'Ready',
  working: 'Working',
  rating: 'Rating',
  revealed: 'Revealed',
  finished: 'Finished',
  reset: 'Reset',
}

/**
 * Everything the specimen draws from. The members hold only what their phase can know: a run that waits for its rating
 * is a {@link Submission} and not yet a {@link Run}, so a time or a slip cannot reach the screen before the rating.
 */
export type RunState =
  | {
      /** Waiting for Start run: before the first run, between runs, at the end, or just cleared. */
      readonly phase: 'ready' | 'reset' | 'finished'
      /** The runs rated so far. */
      readonly runs: readonly Run[]
    }
  | {
      /** The form is on show and the clock runs. */
      readonly phase: 'working'
      readonly runs: readonly Run[]
      /** The clock's reading when Start run was pressed. */
      readonly startedAt: number
      /** What is in the form now. */
      readonly answers: Answers
    }
  | {
      /** The form was sent; the rating question is on show. */
      readonly phase: 'rating'
      readonly runs: readonly Run[]
      /** The answers and the time, kept out of sight until the rating. */
      readonly submission: Submission
    }
  | {
      /** The run was rated; its time and slips are on show. */
      readonly phase: 'revealed'
      /** The runs rated so far, the latest included. */
      readonly runs: readonly Run[]
      /** The run just rated. */
      readonly latest: Run
    }

/** What can happen to the specimen. */
export type RunAction =
  /** The reader pressed Start run. */
  | { readonly type: 'begin'; readonly at: number }
  /** The reader changed a field. */
  | ({ readonly type: 'change' } & AnswerChange)
  /** The reader pressed Send request. */
  | { readonly type: 'send'; readonly at: number }
  /** The reader tapped a rating. */
  | { readonly type: 'rate'; readonly value: RatingValue }
  /** The reader pressed Next run or See the summary. */
  | { readonly type: 'next' }
  /** The reader pressed Reset. */
  | { readonly type: 'reset' }

/**
 * The state the specimen starts in: no runs, waiting for Start run.
 *
 * @returns The first state.
 *
 * @example
 * ```ts
 * initialRunState().phase // => 'ready'
 * ```
 */
export function initialRunState(): RunState {
  return { phase: 'ready', runs: [] }
}

/**
 * Applies one change of one field to the answers.
 *
 * @param answers - What is in the form.
 * @param change - The field and its new value.
 * @returns The answers with that field changed.
 */
function withAnswer(answers: Answers, change: AnswerChange): Answers {
  // Each field takes its own new value
  switch (change.field) {
    case 'name':
      return { ...answers, name: change.value }
    case 'phone':
      return { ...answers, phone: change.value }
    case 'day':
      return { ...answers, day: change.value }
    case 'round':
      return { ...answers, round: change.value }
  }
}

/**
 * Turns the sent form into a rated run: the moment the page may show the time and the slips.
 *
 * @param runs - The runs rated before this one.
 * @param submission - The answers and the time of the run.
 * @param rating - The rating the reader gave.
 * @returns The revealed state, with the run appended.
 */
function reveal(
  runs: readonly Run[],
  submission: Submission,
  rating: RatingValue,
): RunState {
  const runIndex = runs.length
  const task = taskOfRun(runIndex)
  const latest: Run = {
    number: runIndex + 1,
    build: buildOfRun(runIndex),
    task,
    answers: submission.answers,
    timeMs: submission.timeMs,
    slips: slipsOf(task, submission.answers),
    rating,
  }
  return { phase: 'revealed', runs: [...runs, latest], latest }
}

/**
 * Starts a run: Start run works while no run is on.
 *
 * @param state - The state before.
 * @param startedAt - The clock's reading when Start run was pressed.
 * @returns The working state with an empty form, or the same state while a run is on.
 */
function begin(state: RunState, startedAt: number): RunState {
  // A run that is already on cannot begin again
  if (state.phase !== 'ready' && state.phase !== 'reset') {
    return state
  }
  return {
    phase: 'working',
    runs: state.runs,
    startedAt,
    answers: EMPTY_ANSWERS,
  }
}

/**
 * Changes one field: a field changes only while the form is on show.
 *
 * @param state - The state before.
 * @param change - The field and its new value.
 * @returns The state with the field changed, or the same state outside the working phase.
 */
function changeField(state: RunState, change: AnswerChange): RunState {
  // Typing counts only while a run is on
  if (state.phase !== 'working') {
    return state
  }
  return { ...state, answers: withAnswer(state.answers, change) }
}

/**
 * Sends the form: the clock stops and the rating question comes, with no run appended yet.
 *
 * @param state - The state before.
 * @param sentAt - The clock's reading when Send request was pressed.
 * @returns The rating state holding the submission, or the same state outside the working phase.
 */
function send(state: RunState, sentAt: number): RunState {
  // Only a run that is on can be sent
  if (state.phase !== 'working') {
    return state
  }
  return {
    phase: 'rating',
    runs: state.runs,
    submission: {
      answers: state.answers,
      timeMs: Math.max(0, Math.round(sentAt - state.startedAt)),
    },
  }
}

/**
 * Rates the run that waits: the rating is what turns the submission into a run.
 *
 * @param state - The state before.
 * @param rating - The rating the reader gave.
 * @returns The revealed state, or the same state when no run waits for a rating.
 */
function rate(state: RunState, rating: RatingValue): RunState {
  // Only a run that waits for its rating can be rated
  if (state.phase !== 'rating') {
    return state
  }
  return reveal(state.runs, state.submission, rating)
}

/**
 * Leaves the result: the next run, or the summary after the last one.
 *
 * @param state - The state before.
 * @returns The ready state, the finished state, or the same state outside the revealed phase.
 */
function next(state: RunState): RunState {
  // Only a run that has been revealed can be followed by the next
  if (state.phase !== 'revealed') {
    return state
  }
  return {
    phase: state.runs.length >= RUN_COUNT ? 'finished' : 'ready',
    runs: state.runs,
  }
}

/**
 * Says what one action does to the state. An action that makes no sense in the phase (Send request before Start run, a
 * rating with no run waiting) changes nothing.
 *
 * The specimen's `useReducer` calls it.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * runReducer(initialRunState(), { type: 'begin', at: 1000 }).phase // => 'working'
 * ```
 */
export function runReducer(state: RunState, action: RunAction): RunState {
  // Each action moves the run its own way
  switch (action.type) {
    // Reset clears everything, whatever the phase
    case 'reset':
      return { phase: 'reset', runs: [] }
    case 'begin':
      return begin(state, action.at)
    case 'change':
      return changeField(state, action)
    case 'send':
      return send(state, action.at)
    case 'rate':
      return rate(state, action.value)
    case 'next':
      return next(state)
  }
}

/**
 * Finds the number of the run the page is about, from 1.
 *
 * @param state - The state.
 * @returns The run on show, or the next one to start; the last one once the summary is on show.
 *
 * @example
 * ```ts
 * runNumberOf(initialRunState()) // => 1
 * ```
 */
export function runNumberOf(state: RunState): number {
  // The rated run is still the one on show; the summary stays on the last
  if (state.phase === 'revealed') {
    return state.latest.number
  }
  return Math.min(state.runs.length + 1, RUN_COUNT)
}

/**
 * Tells whether Start run can start a run, so that the button looks disabled while a run is on.
 *
 * @param state - The state.
 * @returns Whether the phase is `ready` or `reset`.
 *
 * @example
 * ```ts
 * canStartRun(initialRunState()) // => true
 * ```
 */
export function canStartRun(state: RunState): boolean {
  return state.phase === 'ready' || state.phase === 'reset'
}

/**
 * Names the build of the run the page is about, in the words of a sentence.
 *
 * @param state - The state.
 * @returns `plain` or `polished`.
 */
function buildWordOf(state: RunState): string {
  return BUILD_NAMES[buildOfRun(runNumberOf(state) - 1)].toLowerCase()
}

/**
 * Writes the heading of the stage while a run is about to start or on: which run it is and which build.
 *
 * @param state - The state.
 * @returns For example `Run 2 of 4: the polished build`.
 *
 * @example
 * ```ts
 * runHeading(initialRunState()) // => 'Run 1 of 4: the plain build'
 * ```
 */
export function runHeading(state: RunState): string {
  return `Run ${runNumberOf(state)} of ${RUN_COUNT}: the ${buildWordOf(state)} build`
}

/**
 * Writes the caption under a build of the form.
 *
 * @param build - The build.
 * @returns `Plain build` or `Polished build`.
 *
 * @example
 * ```ts
 * captionOf('polished') // => 'Polished build'
 * ```
 */
export function captionOf(build: Build): string {
  return `${BUILD_NAMES[build]} build`
}

/**
 * Writes a time the way the page shows it.
 *
 * @param milliseconds - A time in milliseconds.
 * @returns Seconds with one decimal and the unit.
 *
 * @example
 * ```ts
 * formatSeconds(14_230) // => '14.2 s'
 * ```
 */
export function formatSeconds(milliseconds: number): string {
  return `${(milliseconds / MILLISECONDS_PER_SECOND).toFixed(1)} s`
}

/** How many milliseconds make a second. */
const MILLISECONDS_PER_SECOND = 1000

/**
 * Writes a number of slips.
 *
 * @param count - How many slips.
 * @returns For example `1 slip` or `2 slips`.
 *
 * @example
 * ```ts
 * formatSlips(0) // => '0 slips'
 * ```
 */
export function formatSlips(count: number): string {
  return `${count} ${count === 1 ? 'slip' : 'slips'}`
}

/**
 * Writes what the reader said about a run, in the words of the page.
 *
 * @param run - A rated run.
 * @returns For example `You said it felt 4 of 5`.
 *
 * @example
 * ```ts
 * feltLine(run) // => 'You said it felt 4 of 5'
 * ```
 */
export function feltLine(run: Run): string {
  return `You said it felt ${run.rating} of ${RATING_VALUES.length}`
}

/**
 * Writes the words of the button that leaves the result: the last run goes to the summary.
 *
 * @param run - The run just rated.
 * @returns `Next run`, or `See the summary` after the last run.
 *
 * @example
 * ```ts
 * nextButtonLabel(run) // => 'Next run'
 * ```
 */
export function nextButtonLabel(run: Run): string {
  return run.number >= RUN_COUNT ? 'See the summary' : 'Next run'
}

/**
 * Writes the sentence under the state's name: what to do next, and for the revealed run what happened. While a run waits
 * for its rating the sentence says nothing about the time or the slips.
 *
 * The status panel shows it, and a screen reader hears it as the panel's live text.
 *
 * @param state - The state.
 * @returns One or two sentences.
 *
 * @example
 * ```ts
 * statusLine(initialRunState()) // => 'Press Start run. Run 1 of 4 is the plain build.'
 * ```
 */
export function statusLine(state: RunState): string {
  const runWords = `Run ${runNumberOf(state)} of ${RUN_COUNT}`
  // Each phase says what to do next in its own words
  switch (state.phase) {
    case 'ready':
      return `Press Start run. ${runWords} is the ${buildWordOf(state)} build.`
    case 'reset':
      return `Cleared. Press Start run. ${runWords} is the ${buildWordOf(state)} build.`
    case 'working':
      return `${runWords}, ${buildWordOf(state)} build. Do the task and press Send request. Your time is kept and shown after you rate.`
    case 'rating':
      return 'Sent. How easy did that feel? Tap a number from 1 (hard) to 5 (easy). Your time and slips show after you rate.'
    case 'revealed':
      return `${runWords} done: ${formatSeconds(state.latest.timeMs)}, ${formatSlips(state.latest.slips.length)}. ${feltLine(state.latest)}. Press ${nextButtonLabel(state.latest)}.`
    case 'finished':
      return `All ${RUN_COUNT} runs done. Read the summary below, or press Reset to start over.`
  }
}

/** Where the keyboard goes when a phase begins, named so that each control can mark itself as the one to take it. */
type FocusTarget =
  'start-run' | 'first-field' | 'first-rating' | 'next-run' | 'reset'

/**
 * Says which control takes the focus when the state changes, so that the focus never falls onto the page when the
 * control just pressed leaves it.
 *
 * The specimen's effect calls it after each change of state; the control that carries `data-focus-target` with the
 * answer is focused.
 *
 * @param state - The state.
 * @returns The control to focus, or `null` for the state the page starts in (the page must not take the focus when it
 * opens).
 *
 * @example
 * ```ts
 * focusTargetOf(initialRunState()) // => null
 * ```
 */
export function focusTargetOf(state: RunState): FocusTarget | null {
  // Each phase hands the focus to its own control
  switch (state.phase) {
    // The very first screen leaves the focus where the page put it
    case 'ready':
      return state.runs.length === 0 ? null : 'start-run'
    case 'reset':
      return 'start-run'
    case 'working':
      return 'first-field'
    case 'rating':
      return 'first-rating'
    case 'revealed':
      return 'next-run'
    case 'finished':
      return 'reset'
  }
}

/** What the runs of one build add up to. */
export interface BuildSummary {
  /** The build. */
  readonly build: Build
  /** How many rated runs it has. */
  readonly runCount: number
  /** The mean time of those runs in milliseconds, or `null` with no run. */
  readonly meanTimeMs: number | null
  /** The slips of all those runs added up. */
  readonly totalSlips: number
  /** The mean rating of those runs, or `null` with no run. */
  readonly meanRating: number | null
}

/**
 * Takes the mean of some numbers.
 *
 * @param values - The numbers.
 * @returns The mean, or `null` for no number.
 */
function meanOf(values: readonly number[]): number | null {
  return values.length === 0
    ? null
    : values.reduce((sum, value) => sum + value, 0) / values.length
}

/**
 * Adds up the runs of each build: how many, the mean time, the slips and the mean rating.
 *
 * The summary table and {@link describeGap} read it.
 *
 * @param runs - Every run the reader rated.
 * @returns One summary for each build, the plain build first.
 *
 * @example
 * ```ts
 * summariseBuilds([]) // => [{ build: 'plain', runCount: 0, meanTimeMs: null, totalSlips: 0, meanRating: null }, …]
 * ```
 */
export function summariseBuilds(runs: readonly Run[]): readonly BuildSummary[] {
  return BUILDS.map((build) => {
    const own = runs.filter((run) => run.build === build)
    return {
      build,
      runCount: own.length,
      meanTimeMs: meanOf(own.map((run) => run.timeMs)),
      totalSlips: own.reduce((sum, run) => sum + run.slips.length, 0),
      meanRating: meanOf(own.map((run) => run.rating)),
    }
  })
}

/** The cells of one row of the summary table, written as the page shows them. */
interface SummaryRow {
  /** The build's name. */
  readonly label: string
  /** How many runs. */
  readonly runs: string
  /** The mean time. */
  readonly meanTime: string
  /** The slips added up. */
  readonly totalSlips: string
  /** The mean rating. */
  readonly meanRating: string
}

/**
 * Writes one build's summary as the cells of its table row. A build with no run shows a dash where a mean would be.
 *
 * @param summary - What the build's runs add up to.
 * @returns The row's cells.
 *
 * @example
 * ```ts
 * summaryRow({ build: 'plain', runCount: 2, meanTimeMs: 20_400, totalSlips: 1, meanRating: 3 }).meanRating // => '3.0'
 * ```
 */
export function summaryRow(summary: BuildSummary): SummaryRow {
  return {
    label: BUILD_NAMES[summary.build],
    runs: String(summary.runCount),
    meanTime:
      summary.meanTimeMs === null ? '—' : formatSeconds(summary.meanTimeMs),
    totalSlips: String(summary.totalSlips),
    meanRating:
      summary.meanRating === null ? '—' : summary.meanRating.toFixed(1),
  }
}

/** One build's numbers in whole tenths, which is how the page rounds them: two numbers that print alike are equal. */
interface TenthsReading {
  /** The slips added up. */
  readonly slips: number
  /** The mean rating in tenths of a point. */
  readonly ratingTenths: number
  /** The mean time in tenths of a second. */
  readonly timeTenths: number
}

/** How many tenths make a whole: a rating of 4.5 is 45 tenths of a point. */
const TENTHS_PER_WHOLE = 10

/** How many milliseconds make a tenth of a second. */
const MILLISECONDS_PER_TENTH = 100

/**
 * Rounds one build's summary to the tenths the page prints.
 *
 * @param summary - What the build's runs add up to.
 * @returns The reading, or `null` for a build with no run.
 */
function readingOf(summary: BuildSummary): TenthsReading | null {
  // A build with no run has nothing to read
  if (summary.meanRating === null || summary.meanTimeMs === null) {
    return null
  }
  return {
    slips: summary.totalSlips,
    ratingTenths: Math.round(summary.meanRating * TENTHS_PER_WHOLE),
    timeTenths: Math.round(summary.meanTimeMs / MILLISECONDS_PER_TENTH),
  }
}

/** What the page says when the builds cannot be compared: one has no run, or they have different numbers of runs. */
const NOT_COMPARABLE =
  'The two builds need the same number of runs before they can be compared.'

/** The two builds' readings, once they can be compared. */
interface ComparableReadings {
  /** The plain build's reading. */
  readonly plain: TenthsReading
  /** The polished build's reading. */
  readonly polished: TenthsReading
}

/**
 * Reads both builds, or says that they cannot be compared.
 *
 * @param summaries - What each build's runs add up to.
 * @returns Both readings, or `null` when a build is missing, has no run, or has a different number of runs.
 */
function comparableReadings(
  summaries: readonly BuildSummary[],
): ComparableReadings | null {
  const plain = summaries.find((summary) => summary.build === 'plain')
  const polished = summaries.find((summary) => summary.build === 'polished')
  // A missing build, or one with a different number of runs, has no fair total to compare
  if (
    plain === undefined ||
    polished === undefined ||
    plain.runCount !== polished.runCount
  ) {
    return null
  }
  const plainReading = readingOf(plain)
  const polishedReading = readingOf(polished)
  // A build with no run has no mean to compare
  if (plainReading === null || polishedReading === null) {
    return null
  }
  return { plain: plainReading, polished: polishedReading }
}

/** How the build the reader rated higher compares with the other, in the numbers of the page. */
interface Gap {
  /** The build rated higher; the polished build when the ratings tie. */
  readonly favoured: Build
  /** The difference of the mean ratings in tenths of a point, never negative: zero on a tie. */
  readonly ratingTenths: number
  /** The favoured build's slips minus the other's. */
  readonly slips: number
  /** The favoured build's mean time minus the other's, in tenths of a second. */
  readonly timeTenths: number
}

/**
 * Compares the build the reader rated higher with the other.
 *
 * @param readings - Both builds' readings.
 * @returns The gap, with the polished build as the favoured one on a tie.
 */
function gapOf(readings: ComparableReadings): Gap {
  const polishedLead =
    readings.polished.ratingTenths - readings.plain.ratingTenths
  const favoured: Build = polishedLead < 0 ? 'plain' : 'polished'
  const other: Build = favoured === 'plain' ? 'polished' : 'plain'
  return {
    favoured,
    ratingTenths: Math.abs(polishedLead),
    slips: readings[favoured].slips - readings[other].slips,
    timeTenths: readings[favoured].timeTenths - readings[other].timeTenths,
  }
}

/**
 * Writes the part of the sentence about ratings.
 *
 * @param gap - The gap.
 * @returns For example `You rated the polished build 1.5 higher`, or `You rated both builds the same`.
 */
function ratingClause(gap: Gap): string {
  // Equal ratings name no side
  if (gap.ratingTenths === 0) {
    return 'You rated both builds the same'
  }
  return `You rated the ${gap.favoured} build ${(gap.ratingTenths / TENTHS_PER_WHOLE).toFixed(1)} higher`
}

/**
 * Writes the part of the sentence about slips.
 *
 * @param gap - The gap.
 * @param subject - The words that name the favoured build.
 * @returns For example `made 1 slip more in it`.
 */
function slipClause(gap: Gap, subject: string): string {
  // Equal slips name no side
  if (gap.slips === 0) {
    return 'made the same number of slips in both builds'
  }
  return `made ${formatSlips(Math.abs(gap.slips))} ${gap.slips > 0 ? 'more' : 'fewer'} in ${subject}`
}

/**
 * Writes the part of the sentence about time.
 *
 * @param gap - The gap.
 * @param subject - The words that name the favoured build.
 * @returns For example `took 0.4 s longer per run in it`.
 */
function timeClause(gap: Gap, subject: string): string {
  // Equal times name no side
  if (gap.timeTenths === 0) {
    return 'took the same time per run in both builds'
  }
  const seconds = (Math.abs(gap.timeTenths) / TENTHS_PER_WHOLE).toFixed(1)
  return `took ${seconds} s ${gap.timeTenths > 0 ? 'longer' : 'less'} per run in ${subject}`
}

/**
 * Says what the numbers show when the two ratings tie: only whether the builds worked alike.
 *
 * @param gap - The gap.
 * @returns One sentence.
 */
function tiedVerdict(gap: Gap): string {
  // No gap in slips and none in time is a tie that holds for the whole run
  if (gap.slips === 0 && gap.timeTenths === 0) {
    return 'So there is no gap in this run: you rated the builds the same and they worked the same.'
  }
  return 'So in this run your ratings did not follow the difference in how the builds worked.'
}

/**
 * Says what the numbers show when one build was rated higher: whether it also went better, worse, or the same.
 *
 * @param gap - The gap.
 * @returns One sentence.
 */
function differingVerdict(gap: Gap): string {
  const didWorse = gap.slips > 0 || gap.timeTenths > 0
  const didBetter = gap.slips < 0 || gap.timeTenths < 0
  // Slips and time disagree: neither build clearly worked better
  if (didWorse && didBetter) {
    return 'Your slips and your time point in opposite directions, so this run does not show whether the higher rating matched what happened.'
  }
  // The build rated higher went worse for the reader
  if (didWorse) {
    return 'The build you rated higher went worse for you, so in this run how it felt and what happened pulled apart.'
  }
  // The build rated higher went better for the reader
  if (didBetter) {
    return 'The build you rated higher also went better for you, so in this run how it felt and what happened agree.'
  }
  return 'The two builds worked the same for you, so in this run the higher rating came with no difference in slips or time.'
}

/**
 * Compares how the two builds felt with how they went, from the reader's numbers only, and says which kind of gap this
 * run shows. It handles every case (the higher rating on either build or on neither, crossed with slips and time better,
 * worse or equal) and never says that the effect exists.
 *
 * The summary calls it under the table.
 *
 * @param summaries - What each build's runs add up to, from {@link summariseBuilds}.
 * @returns Two sentences, or one sentence that says the builds cannot be compared yet.
 *
 * @example
 * ```ts
 * describeGap(summariseBuilds(runs)) // => 'You rated the polished build 1.5 higher, made 1 slip more in it, and took 0.4 s longer per run in it. The build you rated higher went worse for you, so in this run how it felt and what happened pulled apart.'
 * ```
 */
export function describeGap(summaries: readonly BuildSummary[]): string {
  const readings = comparableReadings(summaries)
  // Without a run of each build there is nothing to compare
  if (readings === null) {
    return NOT_COMPARABLE
  }
  const gap = gapOf(readings)
  const isTied = gap.ratingTenths === 0
  // On a tie the polished build is named in full, since "it" would have nothing to point at
  const subject = isTied ? 'the polished build' : 'it'
  const verdict = isTied ? tiedVerdict(gap) : differingVerdict(gap)
  return `${ratingClause(gap)}, ${slipClause(gap, subject)}, and ${timeClause(gap, subject)}. ${verdict}`
}

/** The sentence that keeps four runs from being read as more than they are. It follows every summary. */
export const SUMMARY_CAVEAT =
  'Four runs by one reader show how this run went, not how people in general judge a design.'

/** The caution the Nielsen Norman Group gives, in other words: what people say about a design is not what they do in it. */
export const LOOKS_CAN_HIDE_PROBLEMS_NOTE =
  'A pleasing look can hide problems from a usability test, so watch what people do as well as what they say.'

/** What the first study found, in other words, with the study's own numbers. */
export const STUDY_NOTE =
  'In a 1995 study by two researchers at an electronics company, 252 people rated 26 versions of a cash machine screen: how good a version looked went with how easy people said it was, more than with how easy it really was.'

/** The sentence that says why the builds come in the order plain, polished, polished, plain. */
export const ORDER_NOTE =
  'The builds come in the order plain, polished, polished, plain, so that getting used to the task evens out between them.'
