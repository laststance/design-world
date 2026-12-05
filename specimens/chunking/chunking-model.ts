/**
 * The data and the rules of the chunking specimen: a recall test of made-up 12-digit codes. Four trials show a code
 * either as one unbroken run of digits or as three groups of four, the reader studies it for a few seconds, types it from
 * memory, and the page counts the digits that were right in place. Pure TypeScript with no DOM, no clock and no
 * `Math.random`: a seed comes in as an argument and the countdown comes in as `tick` actions, so that every rule is tested
 * with no timer at all.
 *
 * The page claims no number of its own. Every count it shows is a count of the reader's own digits.
 */

/** How the twelve digits of a code are shown: as one unbroken run, or as three groups of four. */
export type Form = 'run' | 'groups'

/**
 * Where the specimen is: waiting for Show the code, the code on screen, the field open, a scored trial, the end of the
 * four trials, or just cleared.
 */
type Phase =
  'ready' | 'studying' | 'recalling' | 'marked' | 'finished' | 'reset'

/** The name the page gives each {@link Phase}. */
export const PHASE_NAMES: Readonly<Record<Phase, string>> = {
  ready: 'Ready',
  studying: 'Studying',
  recalling: 'Recalling',
  marked: 'Marked',
  finished: 'Finished',
  reset: 'Reset',
}

/** How many digits a code has. */
export const CODE_LENGTH = 12

/** How many digits stand in one group of the `groups` form. */
const GROUP_SIZE = 4

/** How long a code stays on screen, in seconds. */
export const STUDY_SECONDS = 6

/** How long the page waits between two ticks of the countdown, in milliseconds. */
export const TICK_INTERVAL_MS = 1000

/** The two forms, in the order the summary lists them. */
export const FORMS: readonly Form[] = ['run', 'groups']

/** The words the summary uses for each {@link Form}. */
export const FORM_LABELS: Readonly<Record<Form, string>> = {
  run: 'One run',
  groups: 'Groups of four',
}

/** The words that finish "shown ..." in the trial line, for each {@link Form}. */
const FORM_PHRASES: Readonly<Record<Form, string>> = {
  run: `as one run of ${CODE_LENGTH} digits`,
  groups: 'in groups of four',
}

/**
 * The form of each trial, in order. The order is ABBA (run, groups, groups, run), so that what the reader learns from
 * practice falls evenly on both forms instead of on the one that always comes second.
 */
export const TRIAL_FORMS: readonly Form[] = ['run', 'groups', 'groups', 'run']

/** How many trials the test has. */
export const TRIAL_COUNT = TRIAL_FORMS.length

/** The sentence the page shows to say why the forms come in the order of {@link TRIAL_FORMS}. */
export const ORDER_SENTENCE =
  'The forms come in the order run, groups, groups, run, so that practice evens out between them.'

/** The sentence that follows every comparison: four tries of one reader are no statement about people. */
const CAVEAT_SENTENCE =
  'Four tries by one reader show how this run went, not how people in general remember.'

/** The form a trial index that is out of range falls back to (it never happens). */
const FIRST_FORM: Form = 'run'

/** How many different digits a code is made of: 0 to 9. */
const DIGIT_KINDS = 10

/** What a seed is multiplied by to give each trial of one seed a seed of its own (the golden-ratio constant). */
const TRIAL_SEED_STEP = 0x9e3779b9

/** What the seed generator adds to its state before each draw (the constant of the mulberry32 generator). */
const GENERATOR_STEP = 0x6d2b79f5

/** The number of different values of an unsigned 32-bit integer, which turns a draw into a fraction of 1. */
const UINT32_RANGE = 4_294_967_296

/**
 * Tells which form a trial is shown in.
 *
 * The reducer's state names the trial by its index, and the page asks here for the form to draw.
 *
 * @param trialIndex - Which trial, from 0.
 * @returns The form of that trial.
 *
 * @example
 * ```ts
 * formOfTrial(1) // => 'groups'
 * ```
 */
export function formOfTrial(trialIndex: number): Form {
  return TRIAL_FORMS.at(trialIndex) ?? FIRST_FORM
}

/**
 * Makes a seeded stream of numbers between 0 and 1 (mulberry32), so that a code is made again from its seed and the
 * reducer holds no random state.
 *
 * @param seed - Any whole number.
 * @returns A function that gives the next number of the stream each time it is called.
 */
function createRandom(seed: number): () => number {
  let generatorState = seed >>> 0
  return (): number => {
    generatorState = (generatorState + GENERATOR_STEP) >>> 0
    let mixed = Math.imul(
      generatorState ^ (generatorState >>> 15),
      generatorState | 1,
    )
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / UINT32_RANGE
  }
}

/**
 * Turns a number between 0 and 1 (what `Math.random()` gives) into a seed.
 *
 * The page calls it once when it loads and once for each Reset, with a fresh `Math.random()`, so that no code is ever the
 * same twice and the reducer stays pure.
 *
 * @param randomValue - A number from 0 up to, but not including, 1.
 * @returns A whole number that fits in 32 bits.
 *
 * @example
 * ```ts
 * seedFrom(0.5) // => 2147483648
 * ```
 */
export function seedFrom(randomValue: number): number {
  return Math.floor(randomValue * UINT32_RANGE)
}

/**
 * Makes the code of one trial: {@link CODE_LENGTH} digits drawn from the seed. The same seed and trial always make the
 * same code, and another trial of the same seed makes another.
 *
 * The page calls it for the trial on screen, and the reducer calls it when it scores an attempt.
 *
 * @param seed - The seed the page drew.
 * @param trialIndex - Which trial, from 0.
 * @returns A string of {@link CODE_LENGTH} digits. It may begin with 0.
 *
 * @example
 * ```ts
 * digitsFor(7, 0).length // => 12
 * ```
 */
export function digitsFor(seed: number, trialIndex: number): string {
  const nextRandom = createRandom(
    seed + Math.imul(trialIndex + 1, TRIAL_SEED_STEP),
  )
  return Array.from({ length: CODE_LENGTH }, () =>
    String(Math.floor(nextRandom() * DIGIT_KINDS)),
  ).join('')
}

/**
 * Cuts a code into the pieces its form draws: one for the run, three of four digits for the groups.
 *
 * The code's picture draws one span for each piece, so that the gap between groups is real space and no space character.
 *
 * @param digits - A code.
 * @param form - How it is shown.
 * @returns The pieces, in order.
 *
 * @example
 * ```ts
 * groupsOf('407281936524', 'groups') // => ['4072', '8193', '6524']
 * groupsOf('407281936524', 'run') // => ['407281936524']
 * ```
 */
export function groupsOf(digits: string, form: Form): readonly string[] {
  // The run is one piece
  if (form === 'run') {
    return [digits]
  }
  return Array.from(
    { length: Math.ceil(digits.length / GROUP_SIZE) },
    (_unused, groupIndex) =>
      digits.slice(groupIndex * GROUP_SIZE, (groupIndex + 1) * GROUP_SIZE),
  )
}

/**
 * Tells whether the digit at a position starts a new group, which is where the marked rows leave a gap.
 *
 * @param position - The digit's place in the code, from 0.
 * @param form - How the code was shown.
 * @returns `true` for the first digit of the second and third group of the `groups` form, `false` otherwise.
 *
 * @example
 * ```ts
 * isGroupStart(4, 'groups') // => true
 * isGroupStart(4, 'run') // => false
 * ```
 */
export function isGroupStart(position: number, form: Form): boolean {
  return form === 'groups' && position > 0 && position % GROUP_SIZE === 0
}

/**
 * Writes a code the way a screen reader should say it: digit by digit, so that it does not read a 12-digit number. The
 * groups of the `groups` form are told apart by commas.
 *
 * The code's picture carries it as its `aria-label`.
 *
 * @param digits - A code.
 * @param form - How it is shown.
 * @returns For example `4 0 7 2, 8 1 9 3, 6 5 2 4`.
 *
 * @example
 * ```ts
 * ariaLabelOf('407281936524', 'groups') // => '4 0 7 2, 8 1 9 3, 6 5 2 4'
 * ```
 */
export function ariaLabelOf(digits: string, form: Form): string {
  return groupsOf(digits, form)
    .map((piece) => Array.from(piece).join(' '))
    .join(', ')
}

/**
 * Keeps the digits of what the reader typed and drops everything else: spaces, letters, dashes. Full-width digits (what
 * a Japanese keyboard types) count as digits.
 *
 * Scoring and the Check button both read it.
 *
 * @param typedText - What the field holds.
 * @returns Only the digits, in order.
 *
 * @example
 * ```ts
 * digitsOf('4072 8193-6524') // => '407281936524'
 * ```
 */
export function digitsOf(typedText: string): string {
  return typedText.normalize('NFKC').replace(/\D/g, '')
}

/** One place of the code held against what the reader typed there. */
export interface DigitMark {
  /** The digit the code has at this place. */
  readonly expected: string
  /** The digit the reader typed at this place, or `null` when the reader typed fewer digits than this. */
  readonly typed: string | null
  /** Whether the two are the same digit. A missing digit is wrong. */
  readonly isRight: boolean
}

/**
 * Holds what the reader typed against the code, place by place. Digits typed beyond the code's length are ignored.
 *
 * The marked trial draws one cell for each mark, and {@link scoreAttempt} counts the right ones.
 *
 * @param code - The code the reader saw.
 * @param typedText - What the field held when Check was pressed.
 * @returns One mark for each digit of the code.
 *
 * @example
 * ```ts
 * markDigits('407', '4 1') // => [
 * //   { expected: '4', typed: '4', isRight: true },
 * //   { expected: '0', typed: '1', isRight: false },
 * //   { expected: '7', typed: null, isRight: false },
 * // ]
 * ```
 */
export function markDigits(
  code: string,
  typedText: string,
): readonly DigitMark[] {
  const typedDigits = digitsOf(typedText)
  return Array.from(code, (expected, position) => {
    // A place the reader typed nothing at has no typed digit
    const typed = typedDigits.at(position) ?? null
    return { expected, typed, isRight: typed === expected }
  })
}

/**
 * Counts the digits that are right in place: the places where the typed digit is the code's digit. A missing digit is
 * wrong, and an extra one is ignored.
 *
 * The reducer calls it when Check is pressed.
 *
 * @param code - The code the reader saw.
 * @param typedText - What the field held.
 * @returns A whole number from 0 to the code's length.
 *
 * @example
 * ```ts
 * scoreAttempt('407281936524', '4072 8193 6500') // => 10
 * ```
 */
export function scoreAttempt(code: string, typedText: string): number {
  return markDigits(code, typedText).filter((mark) => mark.isRight).length
}

/** One scored trial: the code, what the reader typed and how many digits were right in place. */
export interface Attempt {
  /** Which trial this was, from 0. */
  readonly trialIndex: number
  /** How the code was shown. */
  readonly form: Form
  /** The code. */
  readonly code: string
  /** What the field held when Check was pressed. */
  readonly typedText: string
  /** How many digits were right in place. */
  readonly digitsRight: number
  /** How many seconds the code was on screen, which is less than {@link STUDY_SECONDS} when the reader hid it early. */
  readonly secondsUsed: number
}

/** Everything the specimen knows. */
export interface ChunkingState {
  /** Where the specimen is. */
  readonly phase: Phase
  /** The seed every code of this run is made from. */
  readonly seed: number
  /** Which trial the reader is on, from 0. */
  readonly trialIndex: number
  /** How many seconds the code stays on screen from now. It matters only while the phase is `studying`. */
  readonly secondsLeft: number
  /** How many seconds the code was on screen in this trial. It is set when the code goes. */
  readonly secondsUsed: number
  /** What the field holds. */
  readonly typedText: string
  /** The scored trials, in order. */
  readonly attempts: readonly Attempt[]
}

/** What can happen to the specimen. */
export type ChunkingAction =
  /** Show the code was pressed. */
  | { readonly type: 'begin' }
  /** One second of the countdown passed. */
  | { readonly type: 'tick' }
  /** Hide now was pressed. */
  | { readonly type: 'hide' }
  /** The field changed. */
  | { readonly type: 'type'; readonly text: string }
  /** Check was pressed, or Enter in the field. */
  | { readonly type: 'check' }
  /** Next trial, or See the summary, was pressed. */
  | { readonly type: 'next' }
  /** Reset was pressed; the page draws the new seed. */
  | { readonly type: 'reset'; readonly seed: number }

/**
 * Makes the state the specimen starts in: the first trial, ready to show its code.
 *
 * The component calls it once, through the reducer's lazy initialiser, with a seed it drew.
 *
 * @param seed - The seed the codes of this run are made from.
 * @returns The state before anything happened.
 *
 * @example
 * ```ts
 * initialChunkingState(7).phase // => 'ready'
 * ```
 */
export function initialChunkingState(seed: number): ChunkingState {
  return {
    phase: 'ready',
    seed,
    trialIndex: 0,
    secondsLeft: STUDY_SECONDS,
    secondsUsed: 0,
    typedText: '',
    attempts: [],
  }
}

/**
 * Tells whether Check can do anything: the specimen is waiting for an answer and the field holds at least one digit.
 *
 * The Check button reads it for its `aria-disabled`, and the reducer reads it before it scores.
 *
 * @param state - The state.
 * @returns Whether a press on Check scores the trial.
 *
 * @example
 * ```ts
 * canCheck({ ...initialChunkingState(7), phase: 'recalling', typedText: '4' }) // => true
 * ```
 */
export function canCheck(state: ChunkingState): boolean {
  return state.phase === 'recalling' && digitsOf(state.typedText).length > 0
}

/**
 * Tells the code of the trial the reader is on.
 *
 * @param state - The state.
 * @returns The code, made from the state's seed.
 *
 * @example
 * ```ts
 * currentCode(initialChunkingState(7)) // => digitsFor(7, 0)
 * ```
 */
export function currentCode(state: ChunkingState): string {
  return digitsFor(state.seed, state.trialIndex)
}

/**
 * Tells whether the trial on screen is the last of the test.
 *
 * @param state - The state.
 * @returns Whether `next` ends the test.
 *
 * @example
 * ```ts
 * isLastTrial({ ...initialChunkingState(7), trialIndex: 3 }) // => true
 * ```
 */
export function isLastTrial(state: ChunkingState): boolean {
  return state.trialIndex >= TRIAL_COUNT - 1
}

/**
 * Names the button that leaves a marked trial: the last trial leads to the summary.
 *
 * @param state - The state.
 * @returns `See the summary` on the last trial, `Next trial` otherwise.
 *
 * @example
 * ```ts
 * nextButtonLabel(initialChunkingState(7)) // => 'Next trial'
 * ```
 */
export function nextButtonLabel(state: ChunkingState): string {
  return isLastTrial(state) ? 'See the summary' : 'Next trial'
}

/**
 * The reducer of the specimen. An action that does not belong to the phase returns the very same state object, so that
 * a double press or a late tick changes nothing.
 *
 * `useReducer` in the component runs it for every press, every tick of the countdown and every keystroke in the field.
 *
 * @param state - The state before.
 * @param action - What happened.
 * @returns The state after.
 *
 * @example
 * ```ts
 * chunkingReducer(initialChunkingState(7), { type: 'begin' }).phase // => 'studying'
 * ```
 */
export function chunkingReducer(
  state: ChunkingState,
  action: ChunkingAction,
): ChunkingState {
  // Each action moves the trial its own way
  switch (action.type) {
    case 'begin':
      return startStudy(state)
    case 'tick':
      return tickCountdown(state)
    case 'hide':
      return hideCode(state)
    case 'type':
      return typeAnswer(state, action.text)
    case 'check':
      return checkAnswer(state)
    case 'next':
      return goToNextTrial(state)
    case 'reset':
      return { ...initialChunkingState(action.seed), phase: 'reset' }
  }
}

/**
 * Show the code was pressed: the code goes on screen with the full countdown and an empty field.
 *
 * @param state - The state before.
 * @returns The studying state, or the same state when the specimen is not waiting for the code.
 */
function startStudy(state: ChunkingState): ChunkingState {
  // Only a waiting specimen shows a code: the first trial's Ready, or the Reset that follows a clear
  if (state.phase !== 'ready' && state.phase !== 'reset') {
    return state
  }
  return {
    ...state,
    phase: 'studying',
    secondsLeft: STUDY_SECONDS,
    secondsUsed: 0,
    typedText: '',
  }
}

/**
 * One second of the countdown passed: the code stays, or goes when the clock reaches 0.
 *
 * @param state - The state before.
 * @returns The state with one second less, the recalling state at 0, or the same state when no code is on screen.
 */
function tickCountdown(state: ChunkingState): ChunkingState {
  // A late tick after the code went changes nothing
  if (state.phase !== 'studying') {
    return state
  }
  const secondsLeft = state.secondsLeft - 1
  // Seconds remain: the code stays
  if (secondsLeft > 0) {
    return { ...state, secondsLeft }
  }
  // The countdown ran out: the code goes and the field opens
  return {
    ...state,
    phase: 'recalling',
    secondsLeft: 0,
    secondsUsed: STUDY_SECONDS,
  }
}

/**
 * Hide now was pressed: the code goes early and the seconds it was on screen are recorded.
 *
 * @param state - The state before.
 * @returns The recalling state, or the same state when no code is on screen.
 */
function hideCode(state: ChunkingState): ChunkingState {
  // Only a code on screen can be hidden
  if (state.phase !== 'studying') {
    return state
  }
  return {
    ...state,
    phase: 'recalling',
    secondsUsed: STUDY_SECONDS - state.secondsLeft,
  }
}

/**
 * The field changed: keep what it holds.
 *
 * @param state - The state before.
 * @param text - What the field holds now.
 * @returns The state with the text, or the same state when the field is not open.
 */
function typeAnswer(state: ChunkingState, text: string): ChunkingState {
  // The field exists only while the reader recalls
  if (state.phase !== 'recalling') {
    return state
  }
  return { ...state, typedText: text }
}

/**
 * Check was pressed: score the typed digits against the code and keep the attempt.
 *
 * @param state - The state before.
 * @returns The marked state, or the same state when nothing can be scored (no digit typed, or not recalling).
 */
function checkAnswer(state: ChunkingState): ChunkingState {
  // Nothing typed, or not recalling: no score
  if (!canCheck(state)) {
    return state
  }
  const code = currentCode(state)
  const attempt: Attempt = {
    trialIndex: state.trialIndex,
    form: formOfTrial(state.trialIndex),
    code,
    typedText: state.typedText,
    digitsRight: scoreAttempt(code, state.typedText),
    secondsUsed: state.secondsUsed,
  }
  return { ...state, phase: 'marked', attempts: [...state.attempts, attempt] }
}

/**
 * Next trial, or See the summary, was pressed: the next trial waits for its code, or the test is finished.
 *
 * @param state - The state before.
 * @returns The ready state of the next trial, the finished state after the last one, or the same state when no trial is
 * marked.
 */
function goToNextTrial(state: ChunkingState): ChunkingState {
  // Only a scored trial has a next one
  if (state.phase !== 'marked') {
    return state
  }
  // The last trial leads to the summary
  if (isLastTrial(state)) {
    return { ...state, phase: 'finished' }
  }
  return {
    ...state,
    phase: 'ready',
    trialIndex: state.trialIndex + 1,
    typedText: '',
  }
}

/** What one form came to over the reader's tries. */
interface FormSummary {
  /** Which form. */
  readonly form: Form
  /** How many tries were made in this form. */
  readonly attempts: number
  /** The digits right in each try, in order. */
  readonly digitsRight: readonly number[]
  /** The digits right over all tries. */
  readonly total: number
  /** The digits right per try, or `null` when no try was made in this form. */
  readonly mean: number | null
}

/**
 * Adds up what each form came to over the reader's own tries.
 *
 * The summary table draws its rows from it, and {@link compareForms} reads it.
 *
 * @param attempts - The scored trials.
 * @returns One summary for each form.
 *
 * @example
 * ```ts
 * summariseForms([]).run.mean // => null
 * ```
 */
export function summariseForms(
  attempts: readonly Attempt[],
): Readonly<Record<Form, FormSummary>> {
  const summarise = (form: Form): FormSummary => {
    const digitsRight = attempts
      .filter((attempt) => attempt.form === form)
      .map((attempt) => attempt.digitsRight)
    const total = digitsRight.reduce((sum, count) => sum + count, 0)
    return {
      form,
      attempts: digitsRight.length,
      digitsRight,
      total,
      mean: digitsRight.length === 0 ? null : total / digitsRight.length,
    }
  }
  return { run: summarise('run'), groups: summarise('groups') }
}

/**
 * Writes a mean the way the page shows it.
 *
 * @param mean - Digits right per try, or `null` for a form with no try.
 * @returns One decimal, or a dash when there is no mean.
 *
 * @example
 * ```ts
 * formatMean(8.5) // => '8.5'
 * formatMean(null) // => '–'
 * ```
 */
export function formatMean(mean: number | null): string {
  return mean === null ? '–' : mean.toFixed(1)
}

/**
 * Says what the reader's own tries show, and only that: more digits right in groups, more as one run, or the same. It
 * names the two means and always ends on {@link CAVEAT_SENTENCE}. It makes no statement about anyone else.
 *
 * The summary and the status line of the finished test both print it.
 *
 * @param summary - What each form came to.
 * @returns One or two sentences.
 *
 * @example
 * ```ts
 * compareForms(summariseForms([])) // => 'Nothing scored yet.'
 * ```
 */
export function compareForms(
  summary: Readonly<Record<Form, FormSummary>>,
): string {
  const formsWithoutTries = FORMS.filter(
    (form) => summary[form].attempts === 0,
  ).length
  // No try at all: nothing to compare and nothing to caution about
  if (formsWithoutTries === FORMS.length) {
    return 'Nothing scored yet.'
  }
  // One form still has no try: a comparison needs both
  if (formsWithoutTries > 0) {
    return 'Only one form is scored so far, so there is nothing to compare yet.'
  }
  return compareMeans(
    formatMean(summary.run.mean),
    formatMean(summary.groups.mean),
  )
}

/**
 * Words the comparison of two means, each written as the page prints it, so that two numbers the reader sees as equal are
 * called the same.
 *
 * @param runMean - Digits right per try as one run, with one decimal.
 * @param groupsMean - Digits right per try in groups of four, with one decimal.
 * @returns The sentence for the larger one, or for the same, and {@link CAVEAT_SENTENCE}.
 */
function compareMeans(runMean: string, groupsMean: string): string {
  // Groups of four came out ahead
  if (Number(groupsMean) > Number(runMean)) {
    return `More digits right in groups of four: ${groupsMean} per try against ${runMean} as one run. ${CAVEAT_SENTENCE}`
  }
  // One run came out ahead
  if (Number(runMean) > Number(groupsMean)) {
    return `More digits right as one run: ${runMean} per try against ${groupsMean} in groups of four. ${CAVEAT_SENTENCE}`
  }
  return `The same number right either way: ${groupsMean} per try in groups of four and ${runMean} as one run. ${CAVEAT_SENTENCE}`
}

/**
 * Writes where the reader is in the test.
 *
 * The status panel shows it beside the state's name.
 *
 * @param state - The state.
 * @returns For example `Trial 2 of 4`.
 *
 * @example
 * ```ts
 * trialCounter({ ...initialChunkingState(7), trialIndex: 1 }) // => 'Trial 2 of 4'
 * ```
 */
export function trialCounter(state: ChunkingState): string {
  return `Trial ${state.trialIndex + 1} of ${TRIAL_COUNT}`
}

/**
 * Writes the countdown the page shows while the code is on screen. It is plain text that changes once a second and
 * never sits in the live line, which would announce it every second.
 *
 * @param secondsLeft - Seconds until the code goes.
 * @returns For example `Hides in 4 s`.
 *
 * @example
 * ```ts
 * countdownText(4) // => 'Hides in 4 s'
 * ```
 */
export function countdownText(secondsLeft: number): string {
  return `Hides in ${secondsLeft} s`
}

/** The label of the field the reader types the digits in. */
export const RECALL_LABEL = `Type the ${CODE_LENGTH} digits you saw`

/** The hint under the field: what the page does with spaces and other characters. */
export const RECALL_HINT =
  'Spaces are fine. Anything that is not a digit is ignored.'

/**
 * Writes how long the reader looked at the code in a scored trial.
 *
 * The marked trial shows it under the score, so that a code hidden early is not mistaken for one studied in full.
 *
 * @param secondsUsed - Seconds the code was on screen.
 * @returns For example `The code was on screen for 4 s.`
 *
 * @example
 * ```ts
 * studyTimeLine(4) // => 'The code was on screen for 4 s.'
 * ```
 */
export function studyTimeLine(secondsUsed: number): string {
  return `The code was on screen for ${secondsUsed} s.`
}

/**
 * Writes how well a scored trial went, in the sentence the page uses everywhere.
 *
 * @param attempt - A scored trial.
 * @returns For example `9 of 12 digits right in place.`
 *
 * @example
 * ```ts
 * scoreSentence({ digitsRight: 9 }) // => '9 of 12 digits right in place.'
 * ```
 */
export function scoreSentence(attempt: Pick<Attempt, 'digitsRight'>): string {
  return `${attempt.digitsRight} of ${CODE_LENGTH} digits right in place.`
}

/**
 * Writes the line of the summary before the test is finished.
 *
 * @param scoredCount - How many trials are scored.
 * @returns `Nothing scored yet.` before the first, how many are scored after it.
 *
 * @example
 * ```ts
 * progressLine(2) // => '2 of 4 trials scored. The summary appears after the last one.'
 * ```
 */
export function progressLine(scoredCount: number): string {
  // Nothing scored: the empty summary
  if (scoredCount === 0) {
    return 'Nothing scored yet.'
  }
  return `${scoredCount} of ${TRIAL_COUNT} trials scored. The summary appears after the last one.`
}

/**
 * Writes the sentence the live line says: what the state is and what to do next. It holds no countdown.
 *
 * The status panel calls it after every change of the state.
 *
 * @param state - The state.
 * @returns One or two sentences.
 *
 * @example
 * ```ts
 * statusLine(initialChunkingState(7)) // => 'Trial 1 of 4, shown as one run of 12 digits. Press Show the code.'
 * ```
 */
export function statusLine(state: ChunkingState): string {
  return STATUS_LINES[state.phase](state)
}

/**
 * Words the trial that waits for its code: which trial, in which form, and what to press.
 *
 * @param state - The state.
 * @returns For example `Trial 2 of 4, shown in groups of four. Press Show the code.`
 */
function waitingLine(state: ChunkingState): string {
  return `${trialCounter(state)}, shown ${FORM_PHRASES[formOfTrial(state.trialIndex)]}. Press Show the code.`
}

/**
 * Words a scored trial: how many digits were right and what leaves the trial.
 *
 * @param state - The state.
 * @returns For example `9 of 12 digits right in place. Press Next trial.`
 */
function markedLine(state: ChunkingState): string {
  // A marked state always has its attempt; 0 only keeps the type honest
  const digitsRight = state.attempts.at(-1)?.digitsRight ?? 0
  return `${scoreSentence({ digitsRight })} Press ${nextButtonLabel(state)}.`
}

/** The sentence of each phase, which {@link statusLine} picks from. */
const STATUS_LINES: Readonly<Record<Phase, (state: ChunkingState) => string>> =
  {
    ready: waitingLine,
    reset: (state) => `Nothing scored yet. ${waitingLine(state)}`,
    studying: () =>
      `The code is on screen for ${STUDY_SECONDS} seconds. Press Hide now to end it early.`,
    recalling: () =>
      `The code is hidden. Type the ${CODE_LENGTH} digits you saw, then press Check.`,
    marked: markedLine,
    finished: () =>
      `All ${TRIAL_COUNT} trials are scored. The comparison and the table are in the summary.`,
  }
