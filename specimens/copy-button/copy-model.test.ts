import { expect, test } from 'vitest'

import {
  announcementFor,
  copyReducer,
  labelFor,
  resetDelayOf,
} from './copy-model.ts'

test('a press on an idle button starts a copy', () => {
  // Arrange
  const phase = 'idle'

  // Act
  const next = copyReducer(phase, { type: 'press' })

  // Assert
  expect(next).toBe('copying')
})

test('a second press while a copy is running changes nothing, so the clipboard is written once', () => {
  // Arrange
  const phase = 'copying'

  // Act
  const next = copyReducer(phase, { type: 'press' })

  // Assert
  expect(next).toBe('copying')
})

test('a press on Copied starts a new copy instead of waiting for the timer', () => {
  // Arrange
  const phase = 'copied'

  // Act
  const next = copyReducer(phase, { type: 'press' })

  // Assert
  expect(next).toBe('copying')
})

test('a press after a failed copy tries again', () => {
  // Arrange
  const phase = 'failed'

  // Act
  const next = copyReducer(phase, { type: 'press' })

  // Assert
  expect(next).toBe('copying')
})

test('the clipboard taking the text turns a running copy into Copied', () => {
  // Arrange
  const phase = 'copying'

  // Act
  const next = copyReducer(phase, { type: 'succeeded' })

  // Assert
  expect(next).toBe('copied')
})

test('the clipboard refusing turns a running copy into failed', () => {
  // Arrange
  const phase = 'copying'

  // Act
  const next = copyReducer(phase, { type: 'refused' })

  // Assert
  expect(next).toBe('failed')
})

test('an answer of the clipboard that arrives with no copy running is ignored', () => {
  // Arrange
  const idle = 'idle'
  const copied = 'copied'

  // Act
  const lateSuccess = copyReducer(idle, { type: 'succeeded' })
  const lateRefusal = copyReducer(copied, { type: 'refused' })

  // Assert
  expect(lateSuccess).toBe('idle')
  expect(lateRefusal).toBe('copied')
})

test('the timer sends Copied and a failed copy back to idle, and never ends a running copy', () => {
  // Arrange
  const phases = ['copied', 'failed', 'copying', 'idle'] as const

  // Act
  const afterReset = phases.map((phase) =>
    copyReducer(phase, { type: 'reset' }),
  )

  // Assert
  expect(afterReset).toEqual(['idle', 'idle', 'copying', 'idle'])
})

test('Copied resets after 2000 ms and a failed copy after 6000 ms, and idle and copying wait for an event', () => {
  // Arrange
  const phases = ['copied', 'failed', 'idle', 'copying'] as const

  // Act
  const delays = phases.map((phase) => resetDelayOf(phase))

  // Assert
  expect(delays).toEqual([2000, 6000, null, null])
})

test('the live region says what was copied once copied, and what to do by hand after a failure', () => {
  // Arrange
  const subject = 'install command'

  // Act
  const copied = announcementFor('copied', subject, false)
  const failed = announcementFor('failed', subject, false)

  // Assert
  expect(copied).toBe('Copied the install command to the clipboard.')
  expect(failed).toBe(
    'Could not copy the install command. It is selected: press Ctrl+C or Command+C to copy it.',
  )
})

test('after a failure the live region of a phone tells to touch and hold the text, since a finger has no Ctrl or Command key', () => {
  // Arrange
  const subject = 'invite link'

  // Act
  const failed = announcementFor('failed', subject, true)

  // Assert
  expect(failed).toBe(
    'Could not copy the invite link. It is selected: touch and hold it, then choose Copy.',
  )
})

test('the live region stays silent while idle and while copying, so a press is announced once by its result', () => {
  // Arrange
  const subject = 'invite link'

  // Act
  const idle = announcementFor('idle', subject, false)
  const copying = announcementFor('copying', subject, false)

  // Assert
  expect(idle).toBe('')
  expect(copying).toBe('')
})

test('a labelled button shows its own words at rest and Copying…, Copied and Copy failed in the other phases', () => {
  // Arrange
  const phases = ['idle', 'copying', 'copied', 'failed'] as const

  // Act
  const labels = phases.map((phase) => labelFor(phase, 'Copy invite link'))

  // Assert
  expect(labels).toEqual([
    'Copy invite link',
    'Copying…',
    'Copied',
    'Copy failed',
  ])
})
