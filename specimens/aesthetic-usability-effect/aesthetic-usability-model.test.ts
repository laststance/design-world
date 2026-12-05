import { expect, test } from 'vitest'

import {
  BUILD_ORDER,
  EMPTY_ANSWERS,
  RATING_VALUES,
  TASKS,
  buildOfRun,
  canStartRun,
  captionOf,
  describeGap,
  describeSlip,
  feltLine,
  focusTargetOf,
  formatSeconds,
  formatSlips,
  initialRunState,
  nextButtonLabel,
  parseDayChoice,
  ratingLabel,
  runHeading,
  runNumberOf,
  runReducer,
  slipsOf,
  statusLine,
  summariseBuilds,
  summaryRow,
  taskOfRun,
  taskText,
} from './aesthetic-usability-model.ts'
import type {
  Answers,
  BuildSummary,
  RunAction,
  RunState,
} from './aesthetic-usability-model.ts'

/**
 * Runs a list of actions through the reducer from the state the specimen starts in.
 *
 * @param actions - What happens, in order.
 * @returns The state after the last action.
 */
function play(actions: readonly RunAction[]): RunState {
  return actions.reduce(runReducer, initialRunState())
}

/** The actions of one run in which every field is right for task 1, sent 14.23 s after Start run began at `startAt`. */
function rightRunOne(startAt: number): readonly RunAction[] {
  return [
    { type: 'begin', at: startAt },
    { type: 'change', field: 'name', value: 'Ayla Rowe' },
    { type: 'change', field: 'phone', value: '555 0142' },
    { type: 'change', field: 'day', value: 'Thursday' },
    { type: 'change', field: 'round', value: 'first' },
    { type: 'send', at: startAt + 14_230 },
  ]
}

/** The answers that are right for the first task: Thursday morning for Ayla Rowe. */
const RIGHT_FOR_TASK_ONE: Answers = {
  name: 'Ayla Rowe',
  phone: '555 0142',
  day: 'Thursday',
  round: 'first',
}

test('the four tasks are written out in plain words with a day, a part of the day, a name and a 555 number', () => {
  // Arrange
  const tasks = TASKS

  // Act
  const written = tasks.map(taskText)

  // Assert
  expect(written).toEqual([
    'Ask for a callback on Thursday morning. Name: Ayla Rowe. Phone: 555 0142.',
    'Ask for a callback on Monday afternoon. Name: Tomas Vell. Phone: 555 0177.',
    'Ask for a callback on Wednesday afternoon. Name: Priya Sandoval. Phone: 555 0113.',
    'Ask for a callback on Friday morning. Name: Jonas Eke. Phone: 555 0168.',
  ])
})

test('the builds come plain, polished, polished, plain, so that practice lands on both builds equally', () => {
  // Arrange
  const runIndexes = [0, 1, 2, 3]

  // Act
  const builds = runIndexes.map(buildOfRun)

  // Assert
  expect(builds).toEqual(['plain', 'polished', 'polished', 'plain'])
  expect(BUILD_ORDER).toHaveLength(4)
})

test('a run number past the last one gets the first task and the plain build, never undefined', () => {
  // Arrange
  const runIndex = 9

  // Act
  const task = taskOfRun(runIndex)
  const build = buildOfRun(runIndex)

  // Assert
  expect(task.name).toBe('Ayla Rowe')
  expect(build).toBe('plain')
})

test('a form with every field right has no slips, whatever the case or the spaces of the name or the way the phone is written', () => {
  // Arrange
  const task = taskOfRun(0)
  const writings = [
    { ...RIGHT_FOR_TASK_ONE },
    { ...RIGHT_FOR_TASK_ONE, name: '  ayla ROWE  ' },
    { ...RIGHT_FOR_TASK_ONE, phone: '555-0142' },
    { ...RIGHT_FOR_TASK_ONE, phone: '5550142' },
    { ...RIGHT_FOR_TASK_ONE, phone: '(555) 0142' },
  ]

  // Act
  const slips = writings.map((answers) => slipsOf(task, answers))

  // Assert
  expect(slips).toEqual([[], [], [], [], []])
})

test('a wrong name is the only slip when the other three fields are right, and a name with a letter missing is wrong', () => {
  // Arrange
  const task = taskOfRun(0)
  const answers: Answers = { ...RIGHT_FOR_TASK_ONE, name: 'Ayla Row' }

  // Act
  const slips = slipsOf(task, answers)

  // Assert
  expect(slips).toEqual(['name'])
})

test('a wrong phone number is the only slip when a digit differs', () => {
  // Arrange
  const task = taskOfRun(0)
  const answers: Answers = { ...RIGHT_FOR_TASK_ONE, phone: '555 0143' }

  // Act
  const slips = slipsOf(task, answers)

  // Assert
  expect(slips).toEqual(['phone'])
})

test('a wrong day is the only slip when the other fields are right', () => {
  // Arrange
  const task = taskOfRun(0)
  const answers: Answers = { ...RIGHT_FOR_TASK_ONE, day: 'Friday' }

  // Act
  const slips = slipsOf(task, answers)

  // Assert
  expect(slips).toEqual(['day'])
})

test('the second round is wrong for a morning task, and the first round is wrong for an afternoon task', () => {
  // Arrange
  const morningTask = taskOfRun(0)
  const afternoonTask = taskOfRun(1)
  const secondRoundForMorning: Answers = {
    ...RIGHT_FOR_TASK_ONE,
    round: 'second',
  }
  const firstRoundForAfternoon: Answers = {
    name: 'Tomas Vell',
    phone: '555 0177',
    day: 'Monday',
    round: 'first',
  }
  const secondRoundForAfternoon: Answers = {
    ...firstRoundForAfternoon,
    round: 'second',
  }

  // Act
  const morningSlips = slipsOf(morningTask, secondRoundForMorning)
  const afternoonSlips = slipsOf(afternoonTask, firstRoundForAfternoon)
  const afternoonRight = slipsOf(afternoonTask, secondRoundForAfternoon)

  // Assert
  expect(morningSlips).toEqual(['round'])
  expect(afternoonSlips).toEqual(['round'])
  expect(afternoonRight).toEqual([])
})

test('an untouched form is four slips, listed in the form order', () => {
  // Arrange
  const task = taskOfRun(0)

  // Act
  const slips = slipsOf(task, EMPTY_ANSWERS)

  // Assert
  expect(slips).toEqual(['name', 'phone', 'day', 'round'])
})

test('a slip is described with what the reader put and what the task said, the round in the task writer words of morning and afternoon', () => {
  // Arrange
  const task = taskOfRun(2)
  const answers: Answers = {
    name: 'Priya Sandovl',
    phone: '555 0114',
    day: 'Tuesday',
    round: 'first',
  }

  // Act
  const described = (['name', 'phone', 'day', 'round'] as const).map((field) =>
    describeSlip(task, answers, field),
  )

  // Assert
  expect(described).toEqual([
    'Your name (you typed "Priya Sandovl", the task said Priya Sandoval)',
    'Phone number (you typed "555 0114", the task said 555 0113)',
    'Day (you chose Tuesday, the task said Wednesday)',
    'Round (you chose First round, the task said afternoon)',
  ])
})

test('a field the reader left empty is described as empty or as nothing chosen', () => {
  // Arrange
  const task = taskOfRun(1)

  // Act
  const described = (['name', 'phone', 'day', 'round'] as const).map((field) =>
    describeSlip(task, EMPTY_ANSWERS, field),
  )

  // Assert
  expect(described).toEqual([
    'Your name (you left it empty, the task said Tomas Vell)',
    'Phone number (you left it empty, the task said 555 0177)',
    'Day (you chose nothing, the task said Monday)',
    'Round (you chose nothing, the task said afternoon)',
  ])
})

test('the select text of a day becomes that day, and any other text becomes no choice', () => {
  // Arrange
  const texts = ['Monday', 'Friday', '', 'Sunday']

  // Act
  const choices = texts.map(parseDayChoice)

  // Assert
  expect(choices).toEqual(['Monday', 'Friday', '', ''])
})

test('the specimen starts in Ready with no run rated', () => {
  // Arrange
  const state = initialRunState()

  // Act
  const phase = state.phase

  // Assert
  expect(phase).toBe('ready')
  expect(state.runs).toEqual([])
})

test('Start run opens the form, empty, and starts the clock at the moment it was pressed', () => {
  // Arrange
  const state = initialRunState()

  // Act
  const started = runReducer(state, { type: 'begin', at: 5000 })

  // Assert
  expect(started).toEqual({
    phase: 'working',
    runs: [],
    startedAt: 5000,
    answers: { name: '', phone: '', day: '', round: '' },
  })
})

test('each field of the form changes on its own and leaves the other three as they were', () => {
  // Arrange
  const started = play([{ type: 'begin', at: 0 }])

  // Act
  const written = [
    { type: 'change', field: 'name', value: 'Ayla Rowe' },
    { type: 'change', field: 'phone', value: '555 0142' },
    { type: 'change', field: 'day', value: 'Thursday' },
    { type: 'change', field: 'round', value: 'second' },
  ] as const satisfies readonly RunAction[]
  const result = written.reduce(runReducer, started)

  // Assert
  expect(result).toEqual({
    phase: 'working',
    runs: [],
    startedAt: 0,
    answers: {
      name: 'Ayla Rowe',
      phone: '555 0142',
      day: 'Thursday',
      round: 'second',
    },
  })
})

test('Send request stops the clock and moves to Rating with no run in the list, so no time or slip exists to show', () => {
  // Arrange
  const actions = rightRunOne(1000)

  // Act
  const state = play(actions)

  // Assert
  expect(state.phase).toBe('rating')
  expect(state.runs).toEqual([])
  expect(Object.keys(state).sort()).toEqual(['phase', 'runs', 'submission'])
})

test('the rating turns the sent form into the first run, with its time, its slips and its rating, and moves to Revealed', () => {
  // Arrange
  const sent = play(rightRunOne(1000))

  // Act
  const revealed = runReducer(sent, { type: 'rate', value: 4 })

  // Assert
  expect(revealed.phase).toBe('revealed')
  expect(revealed.runs).toHaveLength(1)
  expect(revealed.phase === 'revealed' ? revealed.latest : null).toEqual({
    number: 1,
    build: 'plain',
    task: {
      day: 'Thursday',
      dayPart: 'morning',
      name: 'Ayla Rowe',
      phone: '555 0142',
    },
    answers: RIGHT_FOR_TASK_ONE,
    timeMs: 14_230,
    slips: [],
    rating: 4,
  })
})

test('a run with a wrong round keeps that slip in the list the result shows', () => {
  // Arrange
  const sent = play([
    { type: 'begin', at: 0 },
    { type: 'change', field: 'name', value: 'Ayla Rowe' },
    { type: 'change', field: 'phone', value: '5550142' },
    { type: 'change', field: 'day', value: 'Thursday' },
    { type: 'change', field: 'round', value: 'second' },
    { type: 'send', at: 9_049.6 },
  ])

  // Act
  const revealed = runReducer(sent, { type: 'rate', value: 5 })

  // Assert
  expect(revealed.phase === 'revealed' ? revealed.latest.slips : null).toEqual([
    'round',
  ])
  expect(revealed.phase === 'revealed' ? revealed.latest.timeMs : null).toBe(
    9050,
  )
})

test('Next run leads to Ready for the second run, with the first run kept', () => {
  // Arrange
  const revealed = play([...rightRunOne(0), { type: 'rate', value: 3 }])

  // Act
  const next = runReducer(revealed, { type: 'next' })

  // Assert
  expect(next.phase).toBe('ready')
  expect(next.runs).toHaveLength(1)
  expect(runNumberOf(next)).toBe(2)
  expect(buildOfRun(next.runs.length)).toBe('polished')
})

test('after the fourth run Next leads to Finished, which keeps all four runs', () => {
  // Arrange
  const oneRun = (rating: 1 | 2 | 3 | 4 | 5): readonly RunAction[] => [
    { type: 'begin', at: 0 },
    { type: 'send', at: 1000 },
    { type: 'rate', value: rating },
    { type: 'next' },
  ]

  // Act
  const state = play([
    ...oneRun(1),
    ...oneRun(2),
    ...oneRun(3),
    { type: 'begin', at: 0 },
    { type: 'send', at: 1000 },
    { type: 'rate', value: 4 },
  ])
  const finished = runReducer(state, { type: 'next' })

  // Assert
  expect(state.phase).toBe('revealed')
  expect(finished.phase).toBe('finished')
  expect(finished.runs.map((run) => run.rating)).toEqual([1, 2, 3, 4])
  expect(finished.runs.map((run) => run.build)).toEqual([
    'plain',
    'polished',
    'polished',
    'plain',
  ])
})

test('Reset clears every run from any phase and names the phase Reset', () => {
  // Arrange
  const midRun = play([...rightRunOne(0), { type: 'rate', value: 2 }])

  // Act
  const fromRevealed = runReducer(midRun, { type: 'reset' })
  const fromReady = runReducer(initialRunState(), { type: 'reset' })

  // Assert
  expect(fromRevealed).toEqual({ phase: 'reset', runs: [] })
  expect(fromReady).toEqual({ phase: 'reset', runs: [] })
})

test('Start run works again after Reset and opens run 1', () => {
  // Arrange
  const cleared = play([
    ...rightRunOne(0),
    { type: 'rate', value: 2 },
    { type: 'reset' },
  ])

  // Act
  const started = runReducer(cleared, { type: 'begin', at: 7 })

  // Assert
  expect(started.phase).toBe('working')
  expect(runNumberOf(started)).toBe(1)
})

test('an action that does not fit the phase changes nothing: Start run while working, a send or a rating or a next at the wrong time', () => {
  // Arrange
  const ready = initialRunState()
  const working = play([{ type: 'begin', at: 0 }])
  const rating = play([
    { type: 'begin', at: 0 },
    { type: 'send', at: 10 },
  ])
  const revealed = play([
    { type: 'begin', at: 0 },
    { type: 'send', at: 10 },
    { type: 'rate', value: 3 },
  ])

  // Act
  const beginWhileWorking = runReducer(working, { type: 'begin', at: 99 })
  const sendBeforeBegin = runReducer(ready, { type: 'send', at: 99 })
  const rateBeforeSend = runReducer(ready, { type: 'rate', value: 5 })
  const nextBeforeRating = runReducer(ready, { type: 'next' })
  const changeBeforeBegin = runReducer(ready, {
    type: 'change',
    field: 'name',
    value: 'x',
  })
  const changeWhileRating = runReducer(rating, {
    type: 'change',
    field: 'name',
    value: 'x',
  })
  const nextWhileRating = runReducer(rating, { type: 'next' })
  const sendWhileRating = runReducer(rating, { type: 'send', at: 99 })
  const rateTwice = runReducer(revealed, { type: 'rate', value: 1 })
  const beginWhileRevealed = runReducer(revealed, { type: 'begin', at: 99 })

  // Assert
  expect(beginWhileWorking).toBe(working)
  expect(sendBeforeBegin).toBe(ready)
  expect(rateBeforeSend).toBe(ready)
  expect(nextBeforeRating).toBe(ready)
  expect(changeBeforeBegin).toBe(ready)
  expect(changeWhileRating).toBe(rating)
  expect(nextWhileRating).toBe(rating)
  expect(sendWhileRating).toBe(rating)
  expect(rateTwice).toBe(revealed)
  expect(beginWhileRevealed).toBe(revealed)
})

test('a clock that reads earlier at Send request than at Start run gives a time of zero, never a negative one', () => {
  // Arrange
  const started = play([{ type: 'begin', at: 500 }])

  // Act
  const sent = runReducer(started, { type: 'send', at: 100 })

  // Assert
  expect(sent.phase === 'rating' ? sent.submission.timeMs : null).toBe(0)
})

test('Start run is available in Ready and Reset only, so it looks disabled in every other phase', () => {
  // Arrange
  const ready = initialRunState()
  const reset = runReducer(ready, { type: 'reset' })
  const working = runReducer(ready, { type: 'begin', at: 0 })
  const rating = runReducer(working, { type: 'send', at: 1 })
  const revealed = runReducer(rating, { type: 'rate', value: 3 })

  // Act
  const available = [ready, reset, working, rating, revealed].map(canStartRun)

  // Assert
  expect(available).toEqual([true, true, false, false, false])
})

test('the run number is 1 at the start, stays on the run that was just rated, and stays 4 on the summary', () => {
  // Arrange
  const ready = initialRunState()
  const revealed = play([...rightRunOne(0), { type: 'rate', value: 3 }])
  const finished: RunState = {
    phase: 'finished',
    runs: [
      ...revealed.runs,
      ...revealed.runs,
      ...revealed.runs,
      ...revealed.runs,
    ],
  }

  // Act
  const numbers = [ready, revealed, finished].map(runNumberOf)

  // Assert
  expect(numbers).toEqual([1, 1, 4])
})

test('the heading says which run it is and which build, the caption names the build, and the next button says Next run until the last run', () => {
  // Arrange
  const ready = initialRunState()
  const second = play([
    ...rightRunOne(0),
    { type: 'rate', value: 3 },
    { type: 'next' },
  ])

  // Act
  const headings = [ready, second].map(runHeading)
  const captions = [captionOf('plain'), captionOf('polished')]

  // Assert
  expect(headings).toEqual([
    'Run 1 of 4: the plain build',
    'Run 2 of 4: the polished build',
  ])
  expect(captions).toEqual(['Plain build', 'Polished build'])
  expect(
    nextButtonLabel({
      number: 3,
      build: 'polished',
      task: taskOfRun(2),
      answers: EMPTY_ANSWERS,
      timeMs: 1,
      slips: [],
      rating: 1,
    }),
  ).toBe('Next run')
  expect(
    nextButtonLabel({
      number: 4,
      build: 'plain',
      task: taskOfRun(3),
      answers: EMPTY_ANSWERS,
      timeMs: 1,
      slips: [],
      rating: 1,
    }),
  ).toBe('See the summary')
})

test('a time is written in seconds with one decimal, a slip count has its plural, and a rating has its word', () => {
  // Arrange
  const milliseconds = 14_230

  // Act
  const seconds = formatSeconds(milliseconds)
  const slips = [0, 1, 2].map(formatSlips)
  const labels = RATING_VALUES.map(ratingLabel)

  // Assert
  expect(seconds).toBe('14.2 s')
  expect(slips).toEqual(['0 slips', '1 slip', '2 slips'])
  expect(labels).toEqual([
    '1, hard',
    '2, fairly hard',
    '3, in the middle',
    '4, fairly easy',
    '5, easy',
  ])
})

test('the status line says what to do next in each phase and tells nothing about the time or the slips while the run waits for its rating', () => {
  // Arrange
  const ready = initialRunState()
  const reset = runReducer(ready, { type: 'reset' })
  const working = runReducer(ready, { type: 'begin', at: 0 })
  const rating = play([...rightRunOne(0)])
  const revealed = runReducer(rating, { type: 'rate', value: 4 })
  const finished: RunState = { phase: 'finished', runs: revealed.runs }

  // Act
  const lines = [ready, reset, working, rating, revealed, finished].map(
    statusLine,
  )

  // Assert
  expect(lines).toEqual([
    'Press Start run. Run 1 of 4 is the plain build.',
    'Cleared. Press Start run. Run 1 of 4 is the plain build.',
    'Run 1 of 4, plain build. Do the task and press Send request. Your time is kept and shown after you rate.',
    'Sent. How easy did that feel? Tap a number from 1 (hard) to 5 (easy). Your time and slips show after you rate.',
    'Run 1 of 4 done: 14.2 s, 0 slips. You said it felt 4 of 5. Press Next run.',
    'All 4 runs done. Read the summary below, or press Reset to start over.',
  ])
  expect(lines[3]).not.toContain('14.2')
})

test('the rating says what the reader said, in the form "You said it felt 4 of 5"', () => {
  // Arrange
  const revealed = play([...rightRunOne(0), { type: 'rate', value: 4 }])

  // Act
  const line = revealed.phase === 'revealed' ? feltLine(revealed.latest) : ''

  // Assert
  expect(line).toBe('You said it felt 4 of 5')
})

test('the control that takes the focus follows the phase, and the first screen takes none', () => {
  // Arrange
  const ready = initialRunState()
  const working = runReducer(ready, { type: 'begin', at: 0 })
  const rating = runReducer(working, { type: 'send', at: 1 })
  const revealed = runReducer(rating, { type: 'rate', value: 2 })
  const secondReady = runReducer(revealed, { type: 'next' })
  const reset = runReducer(ready, { type: 'reset' })
  const finished: RunState = { phase: 'finished', runs: revealed.runs }

  // Act
  const targets = [
    ready,
    working,
    rating,
    revealed,
    secondReady,
    reset,
    finished,
  ].map(focusTargetOf)

  // Assert
  expect(targets).toEqual([
    null,
    'first-field',
    'first-rating',
    'next-run',
    'start-run',
    'start-run',
    'reset',
  ])
})

test('each build is summed from its own runs: how many, the mean time, the slips added and the mean rating', () => {
  // Arrange
  const runs = [
    {
      number: 1,
      build: 'plain',
      task: taskOfRun(0),
      answers: EMPTY_ANSWERS,
      timeMs: 20_000,
      slips: ['name'],
      rating: 4,
    },
    {
      number: 2,
      build: 'polished',
      task: taskOfRun(1),
      answers: EMPTY_ANSWERS,
      timeMs: 30_000,
      slips: [],
      rating: 5,
    },
    {
      number: 3,
      build: 'polished',
      task: taskOfRun(2),
      answers: EMPTY_ANSWERS,
      timeMs: 10_000,
      slips: ['round', 'day'],
      rating: 4,
    },
    {
      number: 4,
      build: 'plain',
      task: taskOfRun(3),
      answers: EMPTY_ANSWERS,
      timeMs: 22_000,
      slips: [],
      rating: 3,
    },
  ] as const

  // Act
  const summaries = summariseBuilds(runs)

  // Assert
  expect(summaries).toEqual([
    {
      build: 'plain',
      runCount: 2,
      meanTimeMs: 21_000,
      totalSlips: 1,
      meanRating: 3.5,
    },
    {
      build: 'polished',
      runCount: 2,
      meanTimeMs: 20_000,
      totalSlips: 2,
      meanRating: 4.5,
    },
  ])
})

test('a build with no run has no mean, and its row shows a dash instead of a number', () => {
  // Arrange
  const summaries = summariseBuilds([])

  // Act
  const rows = summaries.map(summaryRow)

  // Assert
  expect(rows).toEqual([
    {
      label: 'Plain',
      runs: '0',
      meanTime: '—',
      totalSlips: '0',
      meanRating: '—',
    },
    {
      label: 'Polished',
      runs: '0',
      meanTime: '—',
      totalSlips: '0',
      meanRating: '—',
    },
  ])
})

test('a summary row is written the way the table shows it: seconds with one decimal and a rating with one decimal', () => {
  // Arrange
  const summary: BuildSummary = {
    build: 'polished',
    runCount: 2,
    meanTimeMs: 20_400,
    totalSlips: 3,
    meanRating: 4.5,
  }

  // Act
  const row = summaryRow(summary)

  // Assert
  expect(row).toEqual({
    label: 'Polished',
    runs: '2',
    meanTime: '20.4 s',
    totalSlips: '3',
    meanRating: '4.5',
  })
})

test('a higher rating on the polished build with more slips and more time is a gap between how it felt and what happened', () => {
  // Arrange
  const summaries: readonly BuildSummary[] = [
    {
      build: 'plain',
      runCount: 2,
      meanTimeMs: 20_000,
      totalSlips: 1,
      meanRating: 3,
    },
    {
      build: 'polished',
      runCount: 2,
      meanTimeMs: 20_400,
      totalSlips: 2,
      meanRating: 4.5,
    },
  ]

  // Act
  const sentence = describeGap(summaries)

  // Assert
  expect(sentence).toBe(
    'You rated the polished build 1.5 higher, made 1 slip more in it, and took 0.4 s longer per run in it. The build you rated higher went worse for you, so in this run how it felt and what happened pulled apart.',
  )
})

test('a higher rating on the plain build with fewer slips and less time is said to agree with what happened', () => {
  // Arrange
  const summaries: readonly BuildSummary[] = [
    {
      build: 'plain',
      runCount: 2,
      meanTimeMs: 18_000,
      totalSlips: 0,
      meanRating: 4,
    },
    {
      build: 'polished',
      runCount: 2,
      meanTimeMs: 21_500,
      totalSlips: 2,
      meanRating: 3,
    },
  ]

  // Act
  const sentence = describeGap(summaries)

  // Assert
  expect(sentence).toBe(
    'You rated the plain build 1.0 higher, made 2 slips fewer in it, and took 3.5 s less per run in it. The build you rated higher also went better for you, so in this run how it felt and what happened agree.',
  )
})

test('a higher rating with fewer slips but more time is said to point two ways, with no verdict', () => {
  // Arrange
  const summaries: readonly BuildSummary[] = [
    {
      build: 'plain',
      runCount: 2,
      meanTimeMs: 20_000,
      totalSlips: 2,
      meanRating: 3.5,
    },
    {
      build: 'polished',
      runCount: 2,
      meanTimeMs: 25_000,
      totalSlips: 0,
      meanRating: 4,
    },
  ]

  // Act
  const sentence = describeGap(summaries)

  // Assert
  expect(sentence).toBe(
    'You rated the polished build 0.5 higher, made 2 slips fewer in it, and took 5.0 s longer per run in it. Your slips and your time point in opposite directions, so this run does not show whether the higher rating matched what happened.',
  )
})

test('a higher rating with the same slips and times that print alike is said to come with no difference', () => {
  // Arrange
  const summaries: readonly BuildSummary[] = [
    {
      build: 'plain',
      runCount: 2,
      meanTimeMs: 20_000,
      totalSlips: 1,
      meanRating: 2,
    },
    {
      build: 'polished',
      runCount: 2,
      meanTimeMs: 20_040,
      totalSlips: 1,
      meanRating: 4,
    },
  ]

  // Act
  const sentence = describeGap(summaries)

  // Assert
  expect(sentence).toBe(
    'You rated the polished build 2.0 higher, made the same number of slips in both builds, and took the same time per run in both builds. The two builds worked the same for you, so in this run the higher rating came with no difference in slips or time.',
  )
})

test('a higher rating on the plain build that took longer with the same slips is a build that went worse', () => {
  // Arrange
  const summaries: readonly BuildSummary[] = [
    {
      build: 'plain',
      runCount: 2,
      meanTimeMs: 23_000,
      totalSlips: 1,
      meanRating: 5,
    },
    {
      build: 'polished',
      runCount: 2,
      meanTimeMs: 20_000,
      totalSlips: 1,
      meanRating: 4,
    },
  ]

  // Act
  const sentence = describeGap(summaries)

  // Assert
  expect(sentence).toBe(
    'You rated the plain build 1.0 higher, made the same number of slips in both builds, and took 3.0 s longer per run in it. The build you rated higher went worse for you, so in this run how it felt and what happened pulled apart.',
  )
})

test('equal ratings and equal results say there is no gap in this run', () => {
  // Arrange
  const summaries: readonly BuildSummary[] = [
    {
      build: 'plain',
      runCount: 2,
      meanTimeMs: 20_000,
      totalSlips: 1,
      meanRating: 3.5,
    },
    {
      build: 'polished',
      runCount: 2,
      meanTimeMs: 20_000,
      totalSlips: 1,
      meanRating: 3.5,
    },
  ]

  // Act
  const sentence = describeGap(summaries)

  // Assert
  expect(sentence).toBe(
    'You rated both builds the same, made the same number of slips in both builds, and took the same time per run in both builds. So there is no gap in this run: you rated the builds the same and they worked the same.',
  )
})

test('equal ratings with different results say that the ratings did not follow the difference', () => {
  // Arrange
  const summaries: readonly BuildSummary[] = [
    {
      build: 'plain',
      runCount: 2,
      meanTimeMs: 20_000,
      totalSlips: 1,
      meanRating: 3,
    },
    {
      build: 'polished',
      runCount: 2,
      meanTimeMs: 21_000,
      totalSlips: 2,
      meanRating: 3,
    },
  ]

  // Act
  const sentence = describeGap(summaries)

  // Assert
  expect(sentence).toBe(
    'You rated both builds the same, made 1 slip more in the polished build, and took 1.0 s longer per run in the polished build. So in this run your ratings did not follow the difference in how the builds worked.',
  )
})

test('builds with no run, or with different numbers of runs, are said to be not comparable and no gap is claimed', () => {
  // Arrange
  const noRuns = summariseBuilds([])
  const unevenRuns: readonly BuildSummary[] = [
    {
      build: 'plain',
      runCount: 2,
      meanTimeMs: 20_000,
      totalSlips: 1,
      meanRating: 3,
    },
    {
      build: 'polished',
      runCount: 1,
      meanTimeMs: 20_000,
      totalSlips: 1,
      meanRating: 3,
    },
  ]
  const missingBuild: readonly BuildSummary[] = [
    {
      build: 'plain',
      runCount: 2,
      meanTimeMs: 20_000,
      totalSlips: 1,
      meanRating: 3,
    },
  ]

  // Act
  const sentences = [noRuns, unevenRuns, missingBuild].map(describeGap)

  // Assert
  expect(sentences).toEqual([
    'The two builds need the same number of runs before they can be compared.',
    'The two builds need the same number of runs before they can be compared.',
    'The two builds need the same number of runs before they can be compared.',
  ])
})
