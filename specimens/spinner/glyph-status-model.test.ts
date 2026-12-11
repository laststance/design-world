import { expect, test } from 'vitest'

import {
  LAST_SECOND,
  delayOf,
  formatTokens,
  initialStatusState,
  labelOf,
  labelRoomLeftOf,
  statusReducer,
  tokensAt,
} from './glyph-status-model.ts'

test('the job arrives at 13 seconds, counting, for a reader who allows motion', () => {
  // Arrange
  const state = initialStatusState(false)

  // Act
  const delay = delayOf(state)

  // Assert
  expect(state.seconds).toBe(13)
  expect(state.isPlaying).toBe(true)
  expect(delay).toBe(1000)
})

test('a reader who asked for less motion gets the job standing at 13 seconds with no second coming, and its label still names the work', () => {
  // Arrange
  const state = initialStatusState(true)

  // Act
  const delay = delayOf(state)

  // Assert
  expect(delay).toBeNull()
  expect(labelOf(state)).toBe('Indexing notes…')
})

test('a tick counts one second and the token count climbs with it', () => {
  // Arrange
  const state = initialStatusState(false)

  // Act
  const next = statusReducer(state, { type: 'tick' })

  // Assert
  expect(next.seconds).toBe(14)
  expect(tokensAt(next.seconds)).toBe(794)
})

test('the token count reads about 740 at 13 seconds and about 2.8k at 48, in the way a terminal writes it', () => {
  // Arrange
  const early = tokensAt(13)
  const late = tokensAt(48)

  // Act
  const words = [formatTokens(early), formatTokens(late)]

  // Assert
  expect(words).toEqual(['736', '2.8k'])
})

test('Stop ends the job with the figures it has, and Pause and Stop do nothing once it is done', () => {
  // Arrange
  const working = { ...initialStatusState(false), seconds: 41 }

  // Act
  const done = statusReducer(working, { type: 'stop' })
  const afterToggle = statusReducer(done, { type: 'toggle' })

  // Assert
  expect(done).toEqual({
    seconds: 41,
    phase: 'done',
    isPlaying: false,
    isHeld: false,
    isReducedMotion: false,
  })
  expect(afterToggle).toBe(done)
  expect(labelOf(done)).toBe('Indexed notes')
  expect(delayOf(done)).toBeNull()
})

test('the last second ends the job by itself, so that the counters never grow wider than two digits of seconds', () => {
  // Arrange
  const lastBut = { ...initialStatusState(false), seconds: LAST_SECOND - 1 }

  // Act
  const next = statusReducer(lastBut, { type: 'tick' })

  // Assert
  expect(next.phase).toBe('done')
  expect(next.seconds).toBe(99)
})

test('Run again starts the count from nothing, and Pause and Resume switch the clock', () => {
  // Arrange
  const done = statusReducer(initialStatusState(false), { type: 'stop' })

  // Act
  const again = statusReducer(done, { type: 'restart' })
  const paused = statusReducer(again, { type: 'toggle' })

  // Assert
  expect(again.seconds).toBe(0)
  expect(again.isPlaying).toBe(true)
  expect(labelOf(again)).toBe('Indexing notes…')
  expect(paused.isPlaying).toBe(false)
  expect(paused.isHeld).toBe(true)
  expect(labelOf(paused)).toBe('Indexing notes, paused')
})

test('asking for less motion while the job runs pauses it, and a setting that already holds changes nothing', () => {
  // Arrange
  const running = initialStatusState(false)

  // Act
  const reduced = statusReducer(running, { type: 'reduced-motion', isOn: true })
  const same = statusReducer(running, { type: 'reduced-motion', isOn: false })

  // Assert
  expect(reduced.isPlaying).toBe(false)
  expect(same).toBe(running)
})

test('the status row keeps the room of the paused label after its counters, so Pause and Stop wrap the row alike', () => {
  // Arrange
  const working = initialStatusState(false)
  const paused = statusReducer(working, { type: 'toggle' })
  const done = statusReducer(working, { type: 'stop' })

  // Act
  const rooms = [working, paused, done].map((state) =>
    labelRoomLeftOf(labelOf(state)),
  )

  // Assert
  expect(rooms).toEqual([7, 0, 9])
})
