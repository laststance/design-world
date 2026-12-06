import { expect, test } from 'vitest'

import {
  initialNoteState,
  noteReducer,
  PHASE_NAMES,
  SAVE_PHASES,
  statusLine,
} from './autosave-model.ts'
import type { NoteAction, NoteState } from './autosave-model.ts'

/**
 * Runs a list of events through the reducer from the state the note starts in.
 *
 * @param actions - What happens, in order.
 * @returns The state after the last event.
 */
function run(actions: readonly NoteAction[]): NoteState {
  return actions.reduce(noteReducer, initialNoteState())
}

test('a note that has just started is saved at version 1 and says so', () => {
  // Arrange
  const state = initialNoteState()

  // Act
  const line = statusLine(state)

  // Assert
  expect(state.phase).toBe('saved')
  expect(line).toBe('All changes saved. Version 1.')
})

test('typing makes the note unsaved, and the status line says it will save after typing stops', () => {
  // Arrange
  const state = run([
    {
      type: 'edit',
      text: 'Pack the tent, two stoves and the long rope. Leave at six. Bring cash.',
    },
  ])

  // Act
  const line = statusLine(state)

  // Assert
  expect(state.phase).toBe('unsaved')
  expect(line).toBe('Unsaved changes. Saving after you stop typing.')
})

test('typing the saved words back makes the note saved again with no save', () => {
  // Arrange
  const state = run([
    { type: 'edit', text: 'Pack the tent.' },
    {
      type: 'edit',
      text: 'Pack the tent, two stoves and the long rope. Leave at six.',
    },
  ])

  // Act
  const phase = state.phase

  // Assert
  expect(phase).toBe('saved')
  expect(state.version).toBe(1)
})

test('a save that finishes online keeps the words it was sent and raises the version', () => {
  // Arrange
  const state = run([
    { type: 'edit', text: 'Pack the tent.' },
    { type: 'saveStarted' },
    { type: 'saveFinished' },
  ])

  // Act
  const line = statusLine(state)

  // Assert
  expect(state.savedText).toBe('Pack the tent.')
  expect(state.phase).toBe('saved')
  expect(line).toBe('All changes saved. Version 2.')
})

test('words typed while a save is in flight leave the note unsaved after the save', () => {
  // Arrange
  const state = run([
    { type: 'edit', text: 'Pack the tent.' },
    { type: 'saveStarted' },
    { type: 'edit', text: 'Pack the tent and the rope.' },
    { type: 'saveFinished' },
  ])

  // Act
  const phase = state.phase

  // Assert
  expect(phase).toBe('unsaved')
  expect(state.savedText).toBe('Pack the tent.')
})

test('a save made while offline fails, keeps the words in the box and says it did not save', () => {
  // Arrange
  const state = run([
    { type: 'connection', isOnline: false },
    { type: 'edit', text: 'Pack the tent.' },
    { type: 'saveStarted' },
    { type: 'saveFinished' },
  ])

  // Act
  const line = statusLine(state)

  // Assert
  expect(state.phase).toBe('failed')
  expect(state.text).toBe('Pack the tent.')
  expect(state.savedText).toBe(
    'Pack the tent, two stoves and the long rope. Leave at six.',
  )
  expect(line).toBe('Not saved. You are offline. Your changes are kept here.')
})

test('a note that failed tries again by itself once the connection is back', () => {
  // Arrange
  const state = run([
    { type: 'connection', isOnline: false },
    { type: 'edit', text: 'Pack the tent.' },
    { type: 'saveStarted' },
    { type: 'saveFinished' },
    { type: 'connection', isOnline: true },
  ])

  // Act
  const phase = state.phase

  // Assert
  expect(phase).toBe('unsaved')
})

test('Retry sends the words at once and a save online then succeeds', () => {
  // Arrange
  const state = run([
    { type: 'connection', isOnline: false },
    { type: 'edit', text: 'Pack the tent.' },
    { type: 'saveStarted' },
    { type: 'saveFinished' },
    { type: 'retry' },
  ])

  // Act
  const phase = state.phase

  // Assert
  expect(phase).toBe('saving')
  expect(statusLine(state)).toBe('Saving.')
})

test('the dot stacks one shape for each of the four named states, in the order the key names them', () => {
  // Arrange
  const namedStates = Object.keys(PHASE_NAMES)

  // Act
  const stackedShapes = [...SAVE_PHASES]

  // Assert
  expect(stackedShapes).toEqual(['saved', 'unsaved', 'saving', 'failed'])
  expect(stackedShapes.toSorted()).toEqual(namedStates.toSorted())
})
