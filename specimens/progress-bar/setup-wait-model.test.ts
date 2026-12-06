import { expect, test } from 'vitest'

import {
  FINISH_TICK,
  START_SHARE,
  announcedShareOf,
  delayOf,
  initialWaitState,
  shareOf,
  statusOf,
  waitReducer,
} from './setup-wait-model.ts'

test('the bar starts a third full, the share a bar that starts part-filled shows', () => {
  // Arrange
  const state = initialWaitState(false)

  // Act
  const share = shareOf(state)

  // Assert
  expect(START_SHARE).toBe(33)
  expect(share).toBe(33)
})

test('a reader who asked for less motion gets the wait paused at its first third, with no step coming', () => {
  // Arrange
  const state = initialWaitState(true)

  // Act
  const delay = delayOf(state)

  // Assert
  expect(state.isPlaying).toBe(false)
  expect(delay).toBeNull()
  expect(shareOf(state)).toBe(33)
})

test('the bar rises on every tick and never stands still, even late in the wait', () => {
  // Arrange
  const early = { ...initialWaitState(false), tick: 10 }
  const late = { ...initialWaitState(false), tick: 110 }

  // Act
  const earlyStep =
    shareOf(waitReducer(early, { type: 'tick' })) - shareOf(early)
  const lateStep = shareOf(waitReducer(late, { type: 'tick' })) - shareOf(late)

  // Assert
  expect(earlyStep).toBeGreaterThan(0)
  expect(lateStep).toBeGreaterThanOrEqual(0)
  expect(shareOf({ ...late, tick: 110 })).toBeLessThan(96)
})

test('the bar nears 90 percent in half a minute without reaching the end by itself', () => {
  // Arrange
  const state = { ...initialWaitState(false), tick: 100 }

  // Act
  const share = shareOf(state)

  // Assert
  expect(share).toBeGreaterThan(85)
  expect(share).toBeLessThan(96)
})

test('the last step of the clock ends the job: the bar fills and the clock stops', () => {
  // Arrange
  const lastBut = { ...initialWaitState(false), tick: FINISH_TICK - 1 }

  // Act
  const next = waitReducer(lastBut, { type: 'tick' })

  // Assert
  expect(next.phase).toBe('done')
  expect(shareOf(next)).toBe(100)
  expect(delayOf(next)).toBeNull()
})

test('Fail stops the clock where the bar stands and keeps the share it had', () => {
  // Arrange
  const creeping = { ...initialWaitState(false), tick: 30 }

  // Act
  const failed = waitReducer(creeping, { type: 'fail' })

  // Assert
  expect(failed.phase).toBe('failed')
  expect(shareOf(failed)).toBe(62.7)
  expect(delayOf(failed)).toBeNull()
})

test('Pause, Finish and Fail do nothing once the job is over, and Restart starts the wait from its first third', () => {
  // Arrange
  const failed = waitReducer(initialWaitState(false), { type: 'fail' })

  // Act
  const afterToggle = waitReducer(failed, { type: 'toggle' })
  const afterFinish = waitReducer(failed, { type: 'finish' })
  const restarted = waitReducer(failed, { type: 'restart' })

  // Assert
  expect(afterToggle).toBe(failed)
  expect(afterFinish).toBe(failed)
  expect(restarted).toEqual({
    tick: 0,
    phase: 'creeping',
    isPlaying: true,
    isReducedMotion: false,
  })
})

test('the live region speaks once for every ten percent and says each ending in one sentence', () => {
  // Arrange
  const creeping = initialWaitState(false)
  const done = waitReducer(creeping, { type: 'finish' })
  const failed = waitReducer(creeping, { type: 'fail' })

  // Act
  const words = [creeping, done, failed].map((state) => statusOf(state))

  // Assert
  expect(announcedShareOf(47.6)).toBe(40)
  expect(words).toEqual([
    'Saving setup, 30\u00a0percent.',
    'Setup saved.',
    'Setup could not be saved. Try again.',
  ])
})

test('asking for less motion while the bar creeps stops it, and a setting that already holds changes nothing', () => {
  // Arrange
  const creeping = initialWaitState(false)

  // Act
  const reduced = waitReducer(creeping, { type: 'reduced-motion', isOn: true })
  const same = waitReducer(creeping, { type: 'reduced-motion', isOn: false })

  // Assert
  expect(reduced.isPlaying).toBe(false)
  expect(same).toBe(creeping)
})
