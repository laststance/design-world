import { expect, test } from 'vitest'

import {
  cognitiveLoadReducer,
  compareRuns,
  comparedResultsOf,
  comparisonRows,
  formatSeconds,
  initialCognitiveLoadState,
  missedSentence,
  onScreenNow,
  resultRows,
  screenPosition,
  statusLine,
} from './cognitive-load-model.ts'
import type {
  CognitiveLoadAction,
  CognitiveLoadState,
  ComparedResults,
  RunResult,
} from './cognitive-load-model.ts'
import type { RequirementId } from './parcel-desk.ts'

/**
 * Plays actions one after another from the first state.
 *
 * @param actions - What the reader does, in order.
 * @returns The state after the last one.
 */
function play(actions: readonly CognitiveLoadAction[]): CognitiveLoadState {
  return actions.reduce(cognitiveLoadReducer, initialCognitiveLoadState())
}

/** The four answers that meet every requirement. */
const RIGHT_ANSWERS: readonly CognitiveLoadAction[] = [
  { type: 'answer', change: { field: 'size', value: 'small' } },
  { type: 'answer', change: { field: 'speed', value: 'standard' } },
  { type: 'answer', change: { field: 'signature', value: true } },
  {
    type: 'answer',
    change: { field: 'updates', option: 'text', value: true },
  },
]

/** A run of the crowded form that met everything: 41.3 s, one look back. */
const CROWDED_RESULT: RunResult = {
  version: 'crowded',
  elapsedMs: 41_260,
  looksBack: 3,
  moves: 0,
  missed: ['signature'],
  largest: { fields: 9, choices: 16, words: 146, requirementsNeeded: 4 },
}

/** A run of the staged flow that took longer and looked back once. */
const STAGED_RESULT: RunResult = {
  version: 'staged',
  elapsedMs: 53_600,
  looksBack: 1,
  moves: 4,
  missed: [],
  largest: { fields: 5, choices: 3, words: 39, requirementsNeeded: 0 },
}

test('the specimen starts in Choosing with no result', () => {
  // Arrange
  const state = initialCognitiveLoadState()

  // Act
  const line = statusLine(state)

  // Assert
  expect(state).toEqual({ phase: 'choosing', results: {} })
  expect(line).toBe('Pick a version to try. The task is the same in both.')
})

test('trying a version starts a run on its first screen with the task card open and nothing answered', () => {
  // Arrange
  const action: CognitiveLoadAction = {
    type: 'begin',
    version: 'staged',
    at: 1000,
  }

  // Act
  const state = play([action])

  // Assert
  expect(state.phase).toBe('working')
  expect(state).toMatchObject({
    run: {
      version: 'staged',
      startedAt: 1000,
      screenIndex: 0,
      taskOpen: true,
      looksBack: 0,
      moves: 0,
      answers: {
        size: null,
        speed: null,
        signature: false,
        updates: [],
        insurance: false,
        giftWrap: false,
        promo: '',
        note: '',
        newsletter: false,
      },
    },
  })
})

test('trying another version while a run goes on changes nothing', () => {
  // Arrange
  const working = play([{ type: 'begin', version: 'crowded', at: 0 }])

  // Act
  const state = cognitiveLoadReducer(working, {
    type: 'begin',
    version: 'staged',
    at: 500,
  })

  // Assert
  expect(state).toBe(working)
})

test('the first reading of the task card is not a look back, and closing it is not one either', () => {
  // Arrange
  const started = play([{ type: 'begin', version: 'crowded', at: 0 }])

  // Act
  const closed = cognitiveLoadReducer(started, { type: 'toggleTask' })

  // Assert
  expect(started).toMatchObject({ run: { taskOpen: true, looksBack: 0 } })
  expect(closed).toMatchObject({ run: { taskOpen: false, looksBack: 0 } })
})

test('opening the task card again after closing it is one look back, and each later reopening is another', () => {
  // Arrange
  const closed = play([
    { type: 'begin', version: 'crowded', at: 0 },
    { type: 'toggleTask' },
  ])

  // Act
  const reopened = cognitiveLoadReducer(closed, { type: 'toggleTask' })
  const closedAgain = cognitiveLoadReducer(reopened, { type: 'toggleTask' })
  const reopenedAgain = cognitiveLoadReducer(closedAgain, {
    type: 'toggleTask',
  })

  // Assert
  expect(reopened).toMatchObject({ run: { taskOpen: true, looksBack: 1 } })
  expect(closedAgain).toMatchObject({ run: { taskOpen: false, looksBack: 1 } })
  expect(reopenedAgain).toMatchObject({ run: { taskOpen: true, looksBack: 2 } })
})

test('the task card does nothing outside a run', () => {
  // Arrange
  const state = initialCognitiveLoadState()

  // Act
  const after = cognitiveLoadReducer(state, { type: 'toggleTask' })

  // Assert
  expect(after).toBe(state)
})

test('an answer is kept in the run, and an answer outside a run is ignored', () => {
  // Arrange
  const outside = initialCognitiveLoadState()
  const working = play([{ type: 'begin', version: 'crowded', at: 0 }])

  // Act
  const ignored = cognitiveLoadReducer(outside, {
    type: 'answer',
    change: { field: 'size', value: 'small' },
  })
  const kept = cognitiveLoadReducer(working, {
    type: 'answer',
    change: { field: 'promo', value: 'SPRING5' },
  })

  // Assert
  expect(ignored).toBe(outside)
  expect(kept).toMatchObject({ run: { answers: { promo: 'SPRING5' } } })
})

test('Next walks the staged flow from Parcel size to Review, each press one screen change', () => {
  // Arrange
  const begin: CognitiveLoadAction = { type: 'begin', version: 'staged', at: 0 }

  // Act
  const atReview = play([
    begin,
    { type: 'next' },
    { type: 'next' },
    { type: 'next' },
    { type: 'next' },
  ])

  // Assert
  expect(atReview).toMatchObject({ run: { screenIndex: 4, moves: 4 } })
})

test('Next on the review does nothing: Place order stands in its place', () => {
  // Arrange
  const atReview = play([
    { type: 'begin', version: 'staged', at: 0 },
    { type: 'next' },
    { type: 'next' },
    { type: 'next' },
    { type: 'next' },
  ])

  // Act
  const after = cognitiveLoadReducer(atReview, { type: 'next' })

  // Assert
  expect(after).toBe(atReview)
})

test('Back on the first screen does nothing, and Back after Next returns to the first screen', () => {
  // Arrange
  const first = play([{ type: 'begin', version: 'staged', at: 0 }])

  // Act
  const stillFirst = cognitiveLoadReducer(first, { type: 'back' })
  const second = cognitiveLoadReducer(first, { type: 'next' })
  const backToFirst = cognitiveLoadReducer(second, { type: 'back' })

  // Assert
  expect(stillFirst).toBe(first)
  expect(second).toMatchObject({ run: { screenIndex: 1, moves: 1 } })
  expect(backToFirst).toMatchObject({ run: { screenIndex: 0, moves: 2 } })
})

test('Skip works on the extras only, and takes the reader to the review', () => {
  // Arrange
  const atSize = play([{ type: 'begin', version: 'staged', at: 0 }])
  const atExtras = play([
    { type: 'begin', version: 'staged', at: 0 },
    { type: 'next' },
    { type: 'next' },
    { type: 'next' },
  ])

  // Act
  const skippedOnSize = cognitiveLoadReducer(atSize, { type: 'skip' })
  const skippedOnExtras = cognitiveLoadReducer(atExtras, { type: 'skip' })

  // Assert
  expect(skippedOnSize).toBe(atSize)
  expect(skippedOnExtras).toMatchObject({ run: { screenIndex: 4, moves: 4 } })
})

test('the crowded form has one screen, so Next, Back and Skip change nothing', () => {
  // Arrange
  const crowded = play([{ type: 'begin', version: 'crowded', at: 0 }])
  const moves: readonly CognitiveLoadAction[] = [
    { type: 'next' },
    { type: 'back' },
    { type: 'skip' },
  ]

  // Act
  const afterMoves = moves.map((move) => cognitiveLoadReducer(crowded, move))

  // Assert
  expect(afterMoves[0]).toBe(crowded)
  expect(afterMoves[1]).toBe(crowded)
  expect(afterMoves[2]).toBe(crowded)
})

test('Place order on the crowded form checks the answers and keeps the run in Submitted', () => {
  // Arrange
  const answered = play([
    { type: 'begin', version: 'crowded', at: 1000 },
    ...RIGHT_ANSWERS,
  ])

  // Act
  const state = cognitiveLoadReducer(answered, { type: 'submit', at: 42_260 })

  // Assert
  expect(state.phase).toBe('submitted')
  expect(state).toMatchObject({
    last: {
      version: 'crowded',
      elapsedMs: 41_260,
      looksBack: 0,
      moves: 0,
      missed: [],
      largest: { fields: 9, choices: 16, words: 146, requirementsNeeded: 4 },
    },
  })
})

test('Place order with nothing answered names all four requirements as missed', () => {
  // Arrange
  const started = play([{ type: 'begin', version: 'crowded', at: 0 }])

  // Act
  const state = cognitiveLoadReducer(started, { type: 'submit', at: 5000 })

  // Assert
  expect(state).toMatchObject({
    last: { missed: ['size', 'speed', 'signature', 'textUpdates'] },
  })
})

test('a clock that reads earlier than the start gives a time of zero, never a negative one', () => {
  // Arrange
  const started = play([{ type: 'begin', version: 'crowded', at: 5000 }])

  // Act
  const state = cognitiveLoadReducer(started, { type: 'submit', at: 4000 })

  // Assert
  expect(state).toMatchObject({ last: { elapsedMs: 0 } })
})

test('Place order is not on the staged flow until the review, so submitting earlier changes nothing', () => {
  // Arrange
  const atSpeed = play([
    { type: 'begin', version: 'staged', at: 0 },
    { type: 'next' },
  ])

  // Act
  const after = cognitiveLoadReducer(atSpeed, { type: 'submit', at: 9000 })

  // Assert
  expect(after).toBe(atSpeed)
})

test('Place order outside a run changes nothing', () => {
  // Arrange
  const state = initialCognitiveLoadState()

  // Act
  const after = cognitiveLoadReducer(state, { type: 'submit', at: 9000 })

  // Assert
  expect(after).toBe(state)
})

test('the staged flow counts the look-backs and the screen changes of its run, and records its busiest screen', () => {
  // Arrange
  const reviewed = play([
    { type: 'begin', version: 'staged', at: 0 },
    { type: 'toggleTask' },
    { type: 'toggleTask' },
    { type: 'next' },
    { type: 'next' },
    { type: 'back' },
    { type: 'next' },
    { type: 'next' },
    { type: 'next' },
  ])

  // Act
  const state = cognitiveLoadReducer(reviewed, { type: 'submit', at: 30_000 })

  // Assert
  expect(state).toMatchObject({
    last: {
      version: 'staged',
      elapsedMs: 30_000,
      looksBack: 1,
      moves: 6,
      largest: { fields: 5, choices: 3, words: 39, requirementsNeeded: 0 },
    },
  })
})

test('the second version to finish moves the page to Compared, with both results kept', () => {
  // Arrange
  const crowdedDone = play([
    { type: 'begin', version: 'crowded', at: 0 },
    { type: 'submit', at: 40_000 },
  ])

  // Act
  const stagedStarted = cognitiveLoadReducer(crowdedDone, {
    type: 'begin',
    version: 'staged',
    at: 50_000,
  })
  const toReview: readonly CognitiveLoadAction[] = [
    { type: 'next' },
    { type: 'next' },
    { type: 'next' },
    { type: 'next' },
  ]
  const atReview = toReview.reduce(cognitiveLoadReducer, stagedStarted)
  const compared = cognitiveLoadReducer(atReview, {
    type: 'submit',
    at: 95_000,
  })

  // Assert
  expect(crowdedDone.phase).toBe('submitted')
  expect(stagedStarted).toMatchObject({
    phase: 'working',
    results: { crowded: { elapsedMs: 40_000 } },
  })
  expect(compared.phase).toBe('compared')
  expect(compared.results.crowded?.elapsedMs).toBe(40_000)
  expect(compared.results.staged?.elapsedMs).toBe(45_000)
})

test('a version tried again keeps only its latest result and leaves the other version alone', () => {
  // Arrange
  const bothDone = play([
    { type: 'begin', version: 'crowded', at: 0 },
    { type: 'submit', at: 40_000 },
    { type: 'begin', version: 'staged', at: 50_000 },
    { type: 'next' },
    { type: 'next' },
    { type: 'next' },
    { type: 'next' },
    { type: 'submit', at: 90_000 },
  ])

  // Act
  const again = cognitiveLoadReducer(bothDone, {
    type: 'begin',
    version: 'crowded',
    at: 100_000,
  })
  const finished = cognitiveLoadReducer(again, { type: 'submit', at: 125_000 })

  // Assert
  expect(finished.phase).toBe('compared')
  expect(finished.results.crowded?.elapsedMs).toBe(25_000)
  expect(finished.results.staged?.elapsedMs).toBe(40_000)
})

test('Reset clears every result and names the state Reset', () => {
  // Arrange
  const submitted = play([
    { type: 'begin', version: 'crowded', at: 0 },
    { type: 'submit', at: 40_000 },
  ])

  // Act
  const state = cognitiveLoadReducer(submitted, { type: 'reset' })

  // Assert
  expect(state).toEqual({ phase: 'reset', results: {} })
  expect(statusLine(state)).toBe('Cleared. Pick a version to try.')
})

test('Reset during a run abandons the run', () => {
  // Arrange
  const working = play([{ type: 'begin', version: 'staged', at: 0 }])

  // Act
  const state = cognitiveLoadReducer(working, { type: 'reset' })

  // Assert
  expect(state).toEqual({ phase: 'reset', results: {} })
})

test('trying a version after Reset starts a fresh run', () => {
  // Arrange
  const reset = play([{ type: 'reset' }])

  // Act
  const state = cognitiveLoadReducer(reset, {
    type: 'begin',
    version: 'crowded',
    at: 10,
  })

  // Assert
  expect(state.phase).toBe('working')
  expect(state.results).toEqual({})
})

test('both results are found only when both versions have one', () => {
  // Arrange
  const onlyCrowded = { crowded: CROWDED_RESULT }
  const both = { crowded: CROWDED_RESULT, staged: STAGED_RESULT }

  // Act
  const missingStaged = comparedResultsOf(onlyCrowded)
  const missingCrowded = comparedResultsOf({ staged: STAGED_RESULT })
  const found = comparedResultsOf(both)

  // Assert
  expect(missingStaged).toBeNull()
  expect(missingCrowded).toBeNull()
  expect(found).toEqual({ crowded: CROWDED_RESULT, staged: STAGED_RESULT })
})

test('the status line says the crowded form started, with its nine fields on one screen', () => {
  // Arrange
  const state = play([{ type: 'begin', version: 'crowded', at: 0 }])

  // Act
  const line = statusLine(state)

  // Assert
  expect(line).toBe(
    'Crowded form started. The task card is open. All 9 fields are on one screen. Press Place order when you are done.',
  )
})

test('the status line says the staged flow started on step 1, then names each step the reader moves to', () => {
  // Arrange
  const started = play([{ type: 'begin', version: 'staged', at: 0 }])

  // Act
  const second = cognitiveLoadReducer(started, { type: 'next' })
  const backToFirst = cognitiveLoadReducer(second, { type: 'back' })

  // Assert
  expect(statusLine(started)).toBe(
    'Staged flow started. The task card is open. Step 1 of 5: Parcel size.',
  )
  expect(statusLine(second)).toBe('Step 2 of 5: Delivery speed.')
  expect(statusLine(backToFirst)).toBe('Step 1 of 5: Parcel size.')
})

test('the status line after the first result gives the time, the look-backs and what was missed, and asks for the other version', () => {
  // Arrange
  const state = play([
    { type: 'begin', version: 'crowded', at: 1000 },
    { type: 'toggleTask' },
    { type: 'toggleTask' },
    { type: 'submit', at: 42_260 },
  ])

  // Act
  const line = statusLine(state)

  // Assert
  expect(line).toBe(
    'Crowded form placed in 41.3 s. Looked back at the task 1 time. Missed: a small parcel, the cheapest option that arrives by Friday, signature on delivery, updates by text message. Try the other version to compare.',
  )
})

test('the status line after both results says to compare them below', () => {
  // Arrange
  const state = play([
    { type: 'begin', version: 'crowded', at: 0 },
    { type: 'submit', at: 40_000 },
    { type: 'begin', version: 'staged', at: 50_000 },
    { type: 'next' },
    { type: 'next' },
    { type: 'next' },
    { type: 'next' },
    ...RIGHT_ANSWERS,
    { type: 'submit', at: 90_000 },
  ])

  // Act
  const line = statusLine(state)

  // Assert
  expect(line).toBe(
    'Staged flow placed in 40.0 s. Looked back at the task 0 times. Missed: nothing. Both versions have a result: compare them below.',
  )
})

test('seconds are written with one decimal and round at the tenth', () => {
  // Arrange
  const times = [0, 949, 950, 41_260, 125_000]

  // Act
  const written = times.map(formatSeconds)

  // Assert
  expect(written).toEqual(['0.0 s', '0.9 s', '1.0 s', '41.3 s', '125.0 s'])
})

test('a miss is named in words, and a run with no miss says nothing was missed', () => {
  // Arrange
  const one: readonly RequirementId[] = ['signature']

  // Act
  const named = missedSentence(one)
  const nothing = missedSentence([])

  // Assert
  expect(named).toBe('Missed: signature on delivery.')
  expect(nothing).toBe('Missed: nothing.')
})

test('the screen the reader looks at is named with its place in the version', () => {
  // Arrange
  const crowded = play([{ type: 'begin', version: 'crowded', at: 0 }])
  const staged = play([
    { type: 'begin', version: 'staged', at: 0 },
    { type: 'next' },
  ])

  // Act
  const positions = [crowded, staged].map((state) =>
    state.phase === 'working' ? screenPosition(state.run) : '',
  )

  // Assert
  expect(positions).toEqual([
    'Crowded form, screen 1 of 1',
    'Staged flow, screen 2 of 5',
  ])
})

test('the On screen now counts follow the screen and the answers: the delivery speed screen holds 1 field and 5 choices', () => {
  // Arrange
  const crowded = play([{ type: 'begin', version: 'crowded', at: 0 }])
  const speed = play([
    { type: 'begin', version: 'staged', at: 0 },
    { type: 'next' },
  ])

  // Act
  const counts = [crowded, speed].map((state) =>
    state.phase === 'working' ? onScreenNow(state.run) : null,
  )

  // Assert
  expect(counts).toEqual([
    { fields: 9, choices: 16, words: 146, requirementsNeeded: 4 },
    { fields: 1, choices: 5, words: 40, requirementsNeeded: 1 },
  ])
})

test('a result is listed as time, look-backs, misses, screen changes and the counts of the busiest screen', () => {
  // Arrange
  const result = STAGED_RESULT

  // Act
  const rows = resultRows(result)

  // Assert
  expect(rows).toEqual([
    { measure: 'Time', value: '53.6 s' },
    { measure: 'Looked back at the task', value: '1 time' },
    { measure: 'Requirements missed', value: '0 of 4' },
    { measure: 'Screen changes', value: '4' },
    { measure: 'Screens in this version', value: '5' },
    { measure: 'Fields on the busiest screen', value: '5' },
    { measure: 'Choices on the busiest screen', value: '3' },
    { measure: 'Words on the busiest screen', value: '39' },
  ])
})

test('the comparison lists the two runs side by side, a row for each measure', () => {
  // Arrange
  const results: ComparedResults = {
    crowded: CROWDED_RESULT,
    staged: STAGED_RESULT,
  }

  // Act
  const rows = comparisonRows(results)

  // Assert
  expect(rows).toEqual([
    { measure: 'Time', crowded: '41.3 s', staged: '53.6 s' },
    {
      measure: 'Looked back at the task',
      crowded: '3 times',
      staged: '1 time',
    },
    {
      measure: 'Requirements missed',
      crowded: '1 of 4: signature on delivery',
      staged: '0 of 4',
    },
    { measure: 'Screen changes', crowded: '0', staged: '4' },
    { measure: 'Screens in this version', crowded: '1', staged: '5' },
    { measure: 'Fields on the busiest screen', crowded: '9', staged: '5' },
    { measure: 'Choices on the busiest screen', crowded: '16', staged: '3' },
    { measure: 'Words on the busiest screen', crowded: '146', staged: '39' },
  ])
})

test('a result with a miss names it beside the count', () => {
  // Arrange
  const result = CROWDED_RESULT

  // Act
  const missedRow = resultRows(result).find(
    (row) => row.measure === 'Requirements missed',
  )

  // Assert
  expect(missedRow?.value).toBe('1 of 4: signature on delivery')
})

test('the comparison says the staged flow took longer, the crowded form looked back and missed more, and what both hold', () => {
  // Arrange
  const results: ComparedResults = {
    crowded: CROWDED_RESULT,
    staged: STAGED_RESULT,
  }

  // Act
  const sentence = compareRuns(results)

  // Assert
  expect(sentence).toBe(
    'The staged flow took 12.3 s longer than the crowded form. The crowded form looked back at the task 2 more times (3 against 1). The crowded form missed 1 more requirement (1 against 0). Both versions hold the same 9 fields and 16 choices: the staged flow spreads them over five screens, and it costs steps.',
  )
})

test('the comparison says the crowded form took longer, the staged flow looked back and missed more, one look back more in the singular', () => {
  // Arrange
  const results: ComparedResults = {
    crowded: { ...CROWDED_RESULT, elapsedMs: 70_000, looksBack: 1, missed: [] },
    staged: {
      ...STAGED_RESULT,
      elapsedMs: 52_000,
      looksBack: 2,
      missed: ['size', 'speed'],
    },
  }

  // Act
  const sentence = compareRuns(results)

  // Assert
  expect(sentence).toBe(
    'The crowded form took 18.0 s longer than the staged flow. The staged flow looked back at the task 1 more time (2 against 1). The staged flow missed 2 more requirements (2 against 0). Both versions hold the same 9 fields and 16 choices: the staged flow spreads them over five screens, and it costs steps.',
  )
})

test('the comparison says so when the times, the look-backs and the misses are the same, and none was missed', () => {
  // Arrange
  const results: ComparedResults = {
    crowded: { ...CROWDED_RESULT, elapsedMs: 30_000, looksBack: 0, missed: [] },
    staged: { ...STAGED_RESULT, elapsedMs: 30_040, looksBack: 0, missed: [] },
  }

  // Act
  const sentence = compareRuns(results)

  // Assert
  expect(sentence).toBe(
    'Both took the same time, 30.0 s. Both looked back at the task 0 times. Neither version missed a requirement. Both versions hold the same 9 fields and 16 choices: the staged flow spreads them over five screens, and it costs steps.',
  )
})

test('the comparison counts a shared look-back and a shared miss', () => {
  // Arrange
  const results: ComparedResults = {
    crowded: {
      ...CROWDED_RESULT,
      elapsedMs: 30_000,
      looksBack: 1,
      missed: ['size'],
    },
    staged: {
      ...STAGED_RESULT,
      elapsedMs: 30_000,
      looksBack: 1,
      missed: ['speed'],
    },
  }

  // Act
  const sentence = compareRuns(results)

  // Assert
  expect(sentence).toBe(
    'Both took the same time, 30.0 s. Both looked back at the task 1 time. Both missed 1 requirement. Both versions hold the same 9 fields and 16 choices: the staged flow spreads them over five screens, and it costs steps.',
  )
})

test('the comparison never says which version is better', () => {
  // Arrange
  const results: ComparedResults = {
    crowded: CROWDED_RESULT,
    staged: STAGED_RESULT,
  }

  // Act
  const sentence = compareRuns(results).toLowerCase()

  // Assert
  expect(sentence).not.toContain('better')
  expect(sentence).not.toContain('worse')
  expect(sentence).not.toContain('wrong')
})
