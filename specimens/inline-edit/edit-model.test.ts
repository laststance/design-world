import { expect, test } from 'vitest'

import { editReducer, initialEditState, judgeDraft } from './edit-model.ts'

const REQUIRED_RULES = { isRequired: true, maxLength: 20, noun: 'project name' }
const OPTIONAL_RULES = { isRequired: false, maxLength: 20, noun: 'note' }

test('refuses an empty draft where a value is required and a draft past the length, and takes an empty draft where it is optional', () => {
  // Arrange
  const tooLong = 'a'.repeat(21)

  // Act
  const results = [
    judgeDraft('   ', REQUIRED_RULES),
    judgeDraft(tooLong, REQUIRED_RULES),
    judgeDraft('Harbour Cup', REQUIRED_RULES),
    judgeDraft('', OPTIONAL_RULES),
  ]

  // Assert
  expect(results).toEqual([
    'Enter a project name. It cannot be empty.',
    'Keep the project name to 20 characters or fewer.',
    null,
    null,
  ])
})

test('opens the input with the saved value as the draft and says which keys save and cancel', () => {
  // Arrange
  const state = initialEditState('Harbour Cup', 'project name')

  // Act
  const editing = editReducer(state, { type: 'begin' }, REQUIRED_RULES)

  // Assert
  expect(editing.phase).toBe('editing')
  expect(editing.draft).toBe('Harbour Cup')
  expect(editing.message).toBe(
    'Editing the project name. Enter saves, Escape cancels.',
  )
})

test('keeps a wrong draft open with its error, and takes the error away when the reader types again', () => {
  // Arrange
  const editing = editReducer(
    initialEditState('Harbour Cup', 'project name'),
    { type: 'begin' },
    REQUIRED_RULES,
  )
  const emptied = editReducer(
    editing,
    { type: 'change', draft: '' },
    REQUIRED_RULES,
  )

  // Act
  const committed = editReducer(emptied, { type: 'commit' }, REQUIRED_RULES)
  const typedAgain = editReducer(
    committed,
    { type: 'change', draft: 'H' },
    REQUIRED_RULES,
  )

  // Assert
  expect(committed.phase).toBe('editing')
  expect(committed.error).toBe('Enter a project name. It cannot be empty.')
  expect(typedAgain.error).toBeNull()
})

test('sends a changed draft to be saved, trimmed, and makes it the saved value when the server answers', () => {
  // Arrange
  const typed = editReducer(
    editReducer(
      initialEditState('Harbour Cup', 'project name'),
      { type: 'begin' },
      REQUIRED_RULES,
    ),
    { type: 'change', draft: '  Harbour Cup 2027  ' },
    REQUIRED_RULES,
  )

  // Act
  const saving = editReducer(typed, { type: 'commit' }, REQUIRED_RULES)
  const saved = editReducer(saving, { type: 'save-finished' }, REQUIRED_RULES)
  const plain = editReducer(saved, { type: 'flash-ended' }, REQUIRED_RULES)

  // Assert
  expect(saving.phase).toBe('saving')
  expect(saving.message).toBe('Saving…')
  expect(saved.phase).toBe('saved')
  expect(saved.saved).toBe('Harbour Cup 2027')
  expect(saved.message).toBe('The project name is saved.')
  expect(plain.phase).toBe('reading')
})

test('saves nothing when the draft equals the saved value, and says there is no change', () => {
  // Arrange
  const editing = editReducer(
    initialEditState('Harbour Cup', 'project name'),
    { type: 'begin' },
    REQUIRED_RULES,
  )

  // Act
  const committed = editReducer(editing, { type: 'commit' }, REQUIRED_RULES)

  // Assert
  expect(committed.phase).toBe('reading')
  expect(committed.message).toBe('No change to the project name.')
})

test('throws the draft away on cancel, and ignores a cancel or a commit when no input is open', () => {
  // Arrange
  const state = initialEditState('Harbour Cup', 'project name')
  const typed = editReducer(
    editReducer(state, { type: 'begin' }, REQUIRED_RULES),
    { type: 'change', draft: 'Other' },
    REQUIRED_RULES,
  )

  // Act
  const cancelled = editReducer(typed, { type: 'cancel' }, REQUIRED_RULES)
  const cancelWhileReading = editReducer(
    state,
    { type: 'cancel' },
    REQUIRED_RULES,
  )
  const commitWhileReading = editReducer(
    state,
    { type: 'commit' },
    REQUIRED_RULES,
  )

  // Assert
  expect(cancelled.phase).toBe('reading')
  expect(cancelled.draft).toBe('Harbour Cup')
  expect(cancelled.message).toBe(
    'Edit cancelled. The project name is unchanged.',
  )
  expect(cancelWhileReading).toBe(state)
  expect(commitWhileReading).toBe(state)
})

test('lets an optional value be saved empty, and a flash that ends while the row is not saved changes nothing', () => {
  // Arrange
  const noted = editReducer(
    editReducer(
      initialEditState('Bring oars', 'note'),
      { type: 'begin' },
      OPTIONAL_RULES,
    ),
    { type: 'change', draft: '' },
    OPTIONAL_RULES,
  )

  // Act
  const saving = editReducer(noted, { type: 'commit' }, OPTIONAL_RULES)
  const saved = editReducer(saving, { type: 'save-finished' }, OPTIONAL_RULES)
  const flashWhileSaving = editReducer(
    saving,
    { type: 'flash-ended' },
    OPTIONAL_RULES,
  )

  // Assert
  expect(saving.phase).toBe('saving')
  expect(saved.saved).toBe('')
  expect(flashWhileSaving).toBe(saving)
})
