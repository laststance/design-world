import { expect, test } from 'vitest'

import { fittingWait, WAIT_LENGTHS, WAIT_SUBJECTS } from './which-wait.ts'

test('needs no indicator for any wait under a second, whatever it is for', () => {
  // Arrange
  const subjects = WAIT_SUBJECTS.map((subject) => subject.id)

  // Act
  const names = subjects.map((subject) => fittingWait(subject, 'instant').name)

  // Assert
  expect(names).toEqual([
    'No indicator',
    'No indicator',
    'No indicator',
    'No indicator',
    'No indicator',
  ])
})

test('shows a skeleton screen for a whole page of known layout that takes a few seconds', () => {
  // Arrange
  const subject = 'page'

  // Act
  const fit = fittingWait(subject, 'short')

  // Assert
  expect(fit.name).toBe('Skeleton screen')
})

test('shows a spinner for one small module that takes a few seconds', () => {
  // Arrange
  const subject = 'module'

  // Act
  const fit = fittingWait(subject, 'short')

  // Assert
  expect(fit.name).toBe('Spinner')
})

test('shows a progress bar for a page or a module that takes ten seconds or more, which a skeleton or a spinner alone no longer carries', () => {
  // Arrange
  const subjects = ['page', 'module'] as const

  // Act
  const names = subjects.map((subject) => fittingWait(subject, 'long').name)

  // Assert
  expect(names).toEqual(['Progress bar', 'Progress bar'])
})

test('shows an optimistic update for an action that nearly always works, at any length of wait that needs an indicator', () => {
  // Arrange
  const lengths = ['short', 'long'] as const

  // Act
  const names = lengths.map((length) => fittingWait('action', length).name)

  // Assert
  expect(names).toEqual(['Optimistic update', 'Optimistic update'])
})

test('reveals nested content for a page whose parts arrive at different times, short or long', () => {
  // Arrange
  const lengths = ['short', 'long'] as const

  // Act
  const names = lengths.map((length) => fittingWait('parts', length).name)

  // Assert
  expect(names).toEqual([
    'Revealing nested content',
    'Revealing nested content',
  ])
})

test('shows a progress bar for a job that reports how far along it is, short or long', () => {
  // Arrange
  const lengths = ['short', 'long'] as const

  // Act
  const names = lengths.map((length) => fittingWait('job', length).name)

  // Assert
  expect(names).toEqual(['Progress bar', 'Progress bar'])
})

test('gives every choice of the piece a way to wait with a reason in a sentence', () => {
  // Arrange
  const choices = WAIT_SUBJECTS.flatMap((subject) =>
    WAIT_LENGTHS.map((length) => fittingWait(subject.id, length.id)),
  )

  // Act
  const reasonsWithoutAFullStop = choices.filter(
    (fit) => !fit.reason.endsWith('.'),
  )

  // Assert
  expect(choices).toHaveLength(15)
  expect(reasonsWithoutAFullStop).toEqual([])
})
