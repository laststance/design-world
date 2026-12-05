import { expect, test } from 'vitest'

import {
  CODE_LENGTH,
  STUDY_SECONDS,
  TRIAL_COUNT,
  TRIAL_FORMS,
  ariaLabelOf,
  canCheck,
  chunkingReducer,
  compareForms,
  countdownText,
  currentCode,
  digitsFor,
  digitsOf,
  formOfTrial,
  formatMean,
  groupsOf,
  initialChunkingState,
  isGroupStart,
  isLastTrial,
  markDigits,
  nextButtonLabel,
  progressLine,
  scoreAttempt,
  scoreSentence,
  seedFrom,
  statusLine,
  studyTimeLine,
  summariseForms,
  trialCounter,
} from './chunking-model.ts'
import type {
  Attempt,
  ChunkingAction,
  ChunkingState,
  Form,
} from './chunking-model.ts'

/** The seed every reducer test uses. Its four codes are written out in the tests that need them. */
const TEST_SEED = 7

/**
 * Runs a list of actions through the reducer from the state the specimen starts in.
 *
 * @param actions - What happens, in order.
 * @returns The state after the last action.
 */
function run(actions: readonly ChunkingAction[]): ChunkingState {
  return actions.reduce(chunkingReducer, initialChunkingState(TEST_SEED))
}

/**
 * Makes one scored trial for the tests of the summaries.
 *
 * @param form - How the code was shown.
 * @param digitsRight - How many digits were right.
 * @returns The attempt.
 */
function attemptOf(form: Form, digitsRight: number): Attempt {
  return {
    trialIndex: 0,
    form,
    code: '000000000000',
    typedText: '',
    digitsRight,
    secondsUsed: STUDY_SECONDS,
  }
}

test('the same seed and trial always make the same code, so a code can be made again from the state', () => {
  // Arrange
  const seed = 7

  // Act
  const code = digitsFor(seed, 0)

  // Assert
  expect(code).toBe('737347076424')
  expect(digitsFor(seed, 0)).toBe('737347076424')
})

test('the four trials of one seed make four different codes, so the reader never sees a code twice', () => {
  // Arrange
  const seed = 7

  // Act
  const codes = [0, 1, 2, 3].map((trialIndex) => digitsFor(seed, trialIndex))

  // Assert
  expect(codes).toEqual([
    '737347076424',
    '377007661754',
    '753886476140',
    '002524831592',
  ])
})

test('another seed makes another code, so Reset gives the reader a fresh test', () => {
  // Arrange
  const firstSeed = 0
  const secondSeed = 1

  // Act
  const firstCode = digitsFor(firstSeed, 0)
  const secondCode = digitsFor(secondSeed, 0)

  // Assert
  expect(firstCode).toBe('316913044553')
  expect(secondCode).toBe('802356033908')
})

test('every code is exactly twelve digits and nothing else, whatever the seed', () => {
  // Arrange
  const seeds = [0, 1, 7, 2_147_483_648, 4_294_967_295]

  // Act
  const codes = seeds.flatMap((seed) =>
    [0, 1, 2, 3].map((trialIndex) => digitsFor(seed, trialIndex)),
  )

  // Assert
  expect(codes).toHaveLength(20)
  // Every generated code is twelve digits
  for (const code of codes) {
    expect(code).toMatch(/^\d{12}$/)
  }
})

test('a seed is made from a draw of Math.random across the whole 32-bit range', () => {
  // Arrange
  const draws = [0, 0.5, 0.999_999]

  // Act
  const seeds = draws.map(seedFrom)

  // Assert
  expect(seeds).toEqual([0, 2_147_483_648, 4_294_963_001])
})

test('the forms come in the order run, groups, groups, run, so that practice evens out between them', () => {
  // Arrange
  const trialIndexes = [0, 1, 2, 3]

  // Act
  const forms = trialIndexes.map(formOfTrial)

  // Assert
  expect(forms).toEqual(['run', 'groups', 'groups', 'run'])
  expect(TRIAL_FORMS).toEqual(['run', 'groups', 'groups', 'run'])
  expect(TRIAL_COUNT).toBe(4)
})

test('a trial index past the fourth falls back to the run form instead of breaking the page', () => {
  // Arrange
  const trialIndex = 9

  // Act
  const form = formOfTrial(trialIndex)

  // Assert
  expect(form).toBe('run')
})

test('a run is one piece and groups are three pieces of four digits', () => {
  // Arrange
  const code = '407281936524'

  // Act
  const run = groupsOf(code, 'run')
  const groups = groupsOf(code, 'groups')

  // Assert
  expect(run).toEqual(['407281936524'])
  expect(groups).toEqual(['4072', '8193', '6524'])
})

test('only the fifth and the ninth digit of the groups form start a new group', () => {
  // Arrange
  const positions = Array.from(
    { length: CODE_LENGTH },
    (_unused, index) => index,
  )

  // Act
  const starts = positions.filter((position) =>
    isGroupStart(position, 'groups'),
  )
  const runStarts = positions.filter((position) =>
    isGroupStart(position, 'run'),
  )

  // Assert
  expect(starts).toEqual([4, 8])
  expect(runStarts).toEqual([])
})

test('a screen reader is told the digits one by one, with commas between the groups, so it never reads a 12-digit number', () => {
  // Arrange
  const code = '407281936524'

  // Act
  const runLabel = ariaLabelOf(code, 'run')
  const groupsLabel = ariaLabelOf(code, 'groups')

  // Assert
  expect(runLabel).toBe('4 0 7 2 8 1 9 3 6 5 2 4')
  expect(groupsLabel).toBe('4 0 7 2, 8 1 9 3, 6 5 2 4')
})

test('only digits are kept from what was typed: spaces, letters and dashes are dropped, and full-width digits count', () => {
  // Arrange
  const typed = '4072 8193-65ab24 ４０'

  // Act
  const digits = digitsOf(typed)

  // Assert
  expect(digits).toBe('407281936524' + '40')
})

test('all twelve digits right in place score twelve, with spaces between groups ignored', () => {
  // Arrange
  const code = '407281936524'

  // Act
  const score = scoreAttempt(code, '4072 8193 6524')

  // Assert
  expect(score).toBe(12)
})

test('no digit right in place scores zero, even when the reader typed the right digits in another order', () => {
  // Arrange
  const code = '407281936524'

  // Act
  const score = scoreAttempt(code, '240728193652')

  // Assert
  expect(score).toBe(0)
})

test('a short answer scores the digits it has and counts the missing ones wrong', () => {
  // Arrange
  const code = '407281936524'

  // Act
  const score = scoreAttempt(code, '40728')

  // Assert
  expect(score).toBe(5)
})

test('digits typed beyond the twelfth are ignored, and letters between digits do not shift the places', () => {
  // Arrange
  const code = '407281936524'

  // Act
  const longScore = scoreAttempt(code, '4072819365249999')
  const lettersScore = scoreAttempt(code, '40x72abc81936524')

  // Assert
  expect(longScore).toBe(12)
  expect(lettersScore).toBe(12)
})

test('an empty answer scores zero', () => {
  // Arrange
  const code = '407281936524'

  // Act
  const score = scoreAttempt(code, '   ')

  // Assert
  expect(score).toBe(0)
})

test('the marks hold each place of the code against what was typed there, with null where nothing was typed', () => {
  // Arrange
  const code = '407'

  // Act
  const marks = markDigits(code, '4 1')

  // Assert
  expect(marks).toEqual([
    { expected: '4', typed: '4', isRight: true },
    { expected: '0', typed: '1', isRight: false },
    { expected: '7', typed: null, isRight: false },
  ])
})

test('the specimen starts ready on the first trial with nothing scored', () => {
  // Arrange
  const seed = 7

  // Act
  const state = initialChunkingState(seed)

  // Assert
  expect(state).toEqual({
    phase: 'ready',
    seed: 7,
    trialIndex: 0,
    secondsLeft: 6,
    secondsUsed: 0,
    typedText: '',
    attempts: [],
  })
  expect(currentCode(state)).toBe('737347076424')
})

test('Show the code starts the study with the full six seconds on the clock', () => {
  // Arrange
  const actions: readonly ChunkingAction[] = [{ type: 'begin' }]

  // Act
  const state = run(actions)

  // Assert
  expect(state.phase).toBe('studying')
  expect(state.secondsLeft).toBe(6)
})

test('each tick takes one second off the countdown while the code stays on screen', () => {
  // Arrange
  const actions: readonly ChunkingAction[] = [
    { type: 'begin' },
    { type: 'tick' },
    { type: 'tick' },
  ]

  // Act
  const state = run(actions)

  // Assert
  expect(state.phase).toBe('studying')
  expect(state.secondsLeft).toBe(4)
})

test('the sixth tick ends the study and opens the field, with six seconds recorded as used', () => {
  // Arrange
  const actions: readonly ChunkingAction[] = [
    { type: 'begin' },
    ...Array.from({ length: 6 }, (): ChunkingAction => ({ type: 'tick' })),
  ]

  // Act
  const state = run(actions)

  // Assert
  expect(state.phase).toBe('recalling')
  expect(state.secondsLeft).toBe(0)
  expect(state.secondsUsed).toBe(6)
})

test('Hide now ends the study early and records only the seconds the code was on screen', () => {
  // Arrange
  const actions: readonly ChunkingAction[] = [
    { type: 'begin' },
    { type: 'tick' },
    { type: 'tick' },
    { type: 'hide' },
  ]

  // Act
  const state = run(actions)

  // Assert
  expect(state.phase).toBe('recalling')
  expect(state.secondsUsed).toBe(2)
})

test('Check does nothing while the field holds no digit, so a blank answer is never scored', () => {
  // Arrange
  const waiting = run([
    { type: 'begin' },
    { type: 'hide' },
    { type: 'type', text: ' a- ' },
  ])

  // Act
  const after = chunkingReducer(waiting, { type: 'check' })

  // Assert
  expect(after).toBe(waiting)
  expect(canCheck(waiting)).toBe(false)
})

test('Check scores the typed digits against the code and shows the trial as Marked', () => {
  // Arrange
  const typing = run([
    { type: 'begin' },
    { type: 'tick' },
    { type: 'hide' },
    { type: 'type', text: '7373 4707 6400' },
  ])

  // Act
  const marked = chunkingReducer(typing, { type: 'check' })

  // Assert
  expect(canCheck(typing)).toBe(true)
  expect(marked.phase).toBe('marked')
  expect(marked.attempts).toEqual([
    {
      trialIndex: 0,
      form: 'run',
      code: '737347076424',
      typedText: '7373 4707 6400',
      digitsRight: 10,
      secondsUsed: 1,
    },
  ])
})

test('Next trial moves to the second trial, in groups, and clears the field', () => {
  // Arrange
  const marked = run([
    { type: 'begin' },
    { type: 'hide' },
    { type: 'type', text: '1' },
    { type: 'check' },
  ])

  // Act
  const next = chunkingReducer(marked, { type: 'next' })

  // Assert
  expect(next.phase).toBe('ready')
  expect(next.trialIndex).toBe(1)
  expect(next.typedText).toBe('')
  expect(formOfTrial(next.trialIndex)).toBe('groups')
  expect(currentCode(next)).toBe('377007661754')
})

test('the fourth trial ends the test: See the summary leads to Finished', () => {
  // Arrange
  const playTrial: readonly ChunkingAction[] = [
    { type: 'begin' },
    { type: 'hide' },
    { type: 'type', text: '1' },
    { type: 'check' },
  ]
  const beforeLast = run([
    ...playTrial,
    { type: 'next' },
    ...playTrial,
    { type: 'next' },
    ...playTrial,
    { type: 'next' },
    ...playTrial,
  ])

  // Act
  const finished = chunkingReducer(beforeLast, { type: 'next' })

  // Assert
  expect(isLastTrial(beforeLast)).toBe(true)
  expect(nextButtonLabel(beforeLast)).toBe('See the summary')
  expect(finished.phase).toBe('finished')
  expect(finished.attempts.map((attempt) => attempt.form)).toEqual([
    'run',
    'groups',
    'groups',
    'run',
  ])
})

test('Reset clears every attempt, draws the new seed and names the state Reset, until Show the code is pressed', () => {
  // Arrange
  const played = run([
    { type: 'begin' },
    { type: 'hide' },
    { type: 'type', text: '1' },
    { type: 'check' },
    { type: 'next' },
  ])

  // Act
  const cleared = chunkingReducer(played, { type: 'reset', seed: 1 })
  const shown = chunkingReducer(cleared, { type: 'begin' })

  // Assert
  expect(cleared.phase).toBe('reset')
  expect(cleared.attempts).toEqual([])
  expect(cleared.trialIndex).toBe(0)
  expect(currentCode(cleared)).toBe('802356033908')
  expect(shown.phase).toBe('studying')
})

test('an action that does not belong to the phase returns the very same state, so a double press or a late tick changes nothing', () => {
  // Arrange
  const ready = initialChunkingState(TEST_SEED)
  const studying = run([{ type: 'begin' }])
  const recalling = run([{ type: 'begin' }, { type: 'hide' }])
  const marked = run([
    { type: 'begin' },
    { type: 'hide' },
    { type: 'type', text: '1' },
    { type: 'check' },
  ])

  // Act
  const results = [
    chunkingReducer(ready, { type: 'tick' }),
    chunkingReducer(ready, { type: 'hide' }),
    chunkingReducer(ready, { type: 'type', text: '1' }),
    chunkingReducer(ready, { type: 'check' }),
    chunkingReducer(ready, { type: 'next' }),
    chunkingReducer(studying, { type: 'begin' }),
    chunkingReducer(studying, { type: 'type', text: '1' }),
    chunkingReducer(studying, { type: 'next' }),
    chunkingReducer(recalling, { type: 'begin' }),
    chunkingReducer(recalling, { type: 'tick' }),
    chunkingReducer(recalling, { type: 'hide' }),
    chunkingReducer(marked, { type: 'check' }),
    chunkingReducer(marked, { type: 'type', text: '2' }),
  ]

  // Assert
  expect(results[0]).toBe(ready)
  expect(results[1]).toBe(ready)
  expect(results[2]).toBe(ready)
  expect(results[3]).toBe(ready)
  expect(results[4]).toBe(ready)
  expect(results[5]).toBe(studying)
  expect(results[6]).toBe(studying)
  expect(results[7]).toBe(studying)
  expect(results[8]).toBe(recalling)
  expect(results[9]).toBe(recalling)
  expect(results[10]).toBe(recalling)
  expect(results[11]).toBe(marked)
  expect(results[12]).toBe(marked)
})

test('each form gets its own tries, the digits right in each, their total and their mean per try', () => {
  // Arrange
  const attempts = [
    attemptOf('run', 6),
    attemptOf('groups', 9),
    attemptOf('groups', 10),
    attemptOf('run', 7),
  ]

  // Act
  const summary = summariseForms(attempts)

  // Assert
  expect(summary.run).toEqual({
    form: 'run',
    attempts: 2,
    digitsRight: [6, 7],
    total: 13,
    mean: 6.5,
  })
  expect(summary.groups).toEqual({
    form: 'groups',
    attempts: 2,
    digitsRight: [9, 10],
    total: 19,
    mean: 9.5,
  })
})

test('a form with no try has a null mean, shown as a dash', () => {
  // Arrange
  const attempts: readonly Attempt[] = []

  // Act
  const summary = summariseForms(attempts)

  // Assert
  expect(summary.run.mean).toBeNull()
  expect(formatMean(summary.run.mean)).toBe('–')
  expect(formatMean(9.5)).toBe('9.5')
  expect(formatMean(7)).toBe('7.0')
})

test('more digits right in groups says so with both means and ends on the caution about one reader', () => {
  // Arrange
  const summary = summariseForms([
    attemptOf('run', 6),
    attemptOf('groups', 9),
    attemptOf('groups', 10),
    attemptOf('run', 7),
  ])

  // Act
  const sentence = compareForms(summary)

  // Assert
  expect(sentence).toBe(
    'More digits right in groups of four: 9.5 per try against 6.5 as one run. Four tries by one reader show how this run went, not how people in general remember.',
  )
})

test('more digits right as one run says so with both means and ends on the caution about one reader', () => {
  // Arrange
  const summary = summariseForms([
    attemptOf('run', 11),
    attemptOf('groups', 8),
    attemptOf('groups', 9),
    attemptOf('run', 12),
  ])

  // Act
  const sentence = compareForms(summary)

  // Assert
  expect(sentence).toBe(
    'More digits right as one run: 11.5 per try against 8.5 in groups of four. Four tries by one reader show how this run went, not how people in general remember.',
  )
})

test('equal means are called the same, never a win for either form', () => {
  // Arrange
  const summary = summariseForms([
    attemptOf('run', 8),
    attemptOf('groups', 7),
    attemptOf('groups', 9),
    attemptOf('run', 8),
  ])

  // Act
  const sentence = compareForms(summary)

  // Assert
  expect(sentence).toBe(
    'The same number right either way: 8.0 per try in groups of four and 8.0 as one run. Four tries by one reader show how this run went, not how people in general remember.',
  )
})

test('with no attempt at all nothing is compared, and with only one form scored the page says a comparison needs both', () => {
  // Arrange
  const nothing = summariseForms([])
  const onlyRun = summariseForms([attemptOf('run', 5)])

  // Act
  const emptySentence = compareForms(nothing)
  const oneFormSentence = compareForms(onlyRun)

  // Assert
  expect(emptySentence).toBe('Nothing scored yet.')
  expect(oneFormSentence).toBe(
    'Only one form is scored so far, so there is nothing to compare yet.',
  )
})

test('the small sentences read as the page shows them', () => {
  // Arrange
  const state = { ...initialChunkingState(TEST_SEED), trialIndex: 1 }

  // Act
  const counter = trialCounter(state)
  const countdown = countdownText(4)
  const score = scoreSentence({ digitsRight: 9 })

  // Assert
  expect(counter).toBe('Trial 2 of 4')
  expect(studyTimeLine(4)).toBe('The code was on screen for 4 s.')
  expect(countdown).toBe('Hides in 4 s')
  expect(score).toBe('9 of 12 digits right in place.')
  expect(progressLine(0)).toBe('Nothing scored yet.')
  expect(progressLine(2)).toBe(
    '2 of 4 trials scored. The summary appears after the last one.',
  )
})

test('a marked state that somehow holds no attempt says zero digits right instead of breaking the live line', () => {
  // Arrange
  const state: ChunkingState = {
    ...initialChunkingState(TEST_SEED),
    phase: 'marked',
  }

  // Act
  const line = statusLine(state)

  // Assert
  expect(line).toBe('0 of 12 digits right in place. Press Next trial.')
})

test('the live line names what the reader sees and what to press in every phase, and holds no countdown', () => {
  // Arrange
  const ready = initialChunkingState(TEST_SEED)
  const secondTrial = run([
    { type: 'begin' },
    { type: 'hide' },
    { type: 'type', text: '7373 4707 6400' },
    { type: 'check' },
    { type: 'next' },
  ])
  const studying = run([{ type: 'begin' }, { type: 'tick' }])
  const recalling = run([{ type: 'begin' }, { type: 'hide' }])
  const marked = run([
    { type: 'begin' },
    { type: 'hide' },
    { type: 'type', text: '7373 4707 6400' },
    { type: 'check' },
  ])
  const finished = { ...marked, phase: 'finished' } satisfies ChunkingState
  const reset = chunkingReducer(ready, { type: 'reset', seed: 1 })

  // Act
  const lines = [
    statusLine(ready),
    statusLine(secondTrial),
    statusLine(studying),
    statusLine(recalling),
    statusLine(marked),
    statusLine(finished),
    statusLine(reset),
  ]

  // Assert
  expect(lines).toEqual([
    'Trial 1 of 4, shown as one run of 12 digits. Press Show the code.',
    'Trial 2 of 4, shown in groups of four. Press Show the code.',
    'The code is on screen for 6 seconds. Press Hide now to end it early.',
    'The code is hidden. Type the 12 digits you saw, then press Check.',
    '10 of 12 digits right in place. Press Next trial.',
    'All 4 trials are scored. The comparison and the table are in the summary.',
    'Nothing scored yet. Trial 1 of 4, shown as one run of 12 digits. Press Show the code.',
  ])
})
