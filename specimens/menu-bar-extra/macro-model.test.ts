import { expect, test } from 'vitest'

import { isStoppable, macroReducer } from './macro-model.ts'

test('stops a macro that plays and one that waits, and leaves a stopped or idle macro as it is', () => {
  // Arrange
  const stopped = macroReducer('playing', { type: 'stop' })

  // Act
  const fromWaiting = macroReducer('waiting', { type: 'stop' })
  const fromStopped = macroReducer('stopped', { type: 'stop' })
  const fromIdle = macroReducer('idle', { type: 'stop' })

  // Assert
  expect(stopped).toBe('stopped')
  expect(fromWaiting).toBe('stopped')
  expect(fromStopped).toBe('stopped')
  expect(fromIdle).toBe('idle')
})

test('takes a stopped macro back to idle on clear, and ignores clear in every other phase', () => {
  // Arrange
  const phases = ['playing', 'waiting', 'idle'] as const

  // Act
  const fromStopped = macroReducer('stopped', { type: 'clear' })
  const others = phases.map((phase) => macroReducer(phase, { type: 'clear' }))

  // Assert
  expect(fromStopped).toBe('idle')
  expect(others).toEqual(['playing', 'waiting', 'idle'])
})

test('lets a waiting macro play on when answered, and ignores an answer in every other phase', () => {
  // Arrange
  const phases = ['playing', 'stopped', 'idle'] as const

  // Act
  const fromWaiting = macroReducer('waiting', { type: 'answer' })
  const others = phases.map((phase) => macroReducer(phase, { type: 'answer' }))

  // Assert
  expect(fromWaiting).toBe('playing')
  expect(others).toEqual(['playing', 'stopped', 'idle'])
})

test('jumps to the phase the simulation switch names', () => {
  // Arrange
  const action = { type: 'set', phase: 'waiting' } as const

  // Act
  const phase = macroReducer('idle', action)

  // Assert
  expect(phase).toBe('waiting')
})

test('offers a stop only while the macro plays or waits', () => {
  // Arrange
  const phases = ['playing', 'waiting', 'stopped', 'idle'] as const

  // Act
  const stoppable = phases.map(isStoppable)

  // Assert
  expect(stoppable).toEqual([true, true, false, false])
})
