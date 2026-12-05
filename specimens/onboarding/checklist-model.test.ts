import { expect, test } from 'vitest'

import {
  checklistReducer,
  countWordsOf,
  doneCountOf,
  initialChecklistState,
  isEmailShape,
  isItemDone,
  phaseOf,
} from './checklist-model.ts'
import type { ChecklistAction, ChecklistState } from './checklist-model.ts'

/**
 * Does a list of actions in order, as a reader would.
 *
 * @param actions - The actions.
 * @returns The state after all of them.
 */
function done(...actions: readonly ChecklistAction[]): ChecklistState {
  return actions.reduce(checklistReducer, initialChecklistState())
}

/** The four actions that finish the checklist. */
const ALL_FOUR: readonly ChecklistAction[] = [
  { type: 'rename', name: 'Allotment' },
  { type: 'add-note' },
  { type: 'invite', email: 'sam@example.org' },
  { type: 'reminder', isOn: true },
]

test('a new checklist has nothing done and is in the empty phase', () => {
  // Arrange
  const state = initialChecklistState()

  // Act
  const phase = phaseOf(state)

  // Assert
  expect(doneCountOf(state)).toBe(0)
  expect(phase).toBe('empty')
  expect(countWordsOf(state)).toBe('0 of 4 done')
})

test('saving a name other than the default ticks the name item and says the new count', () => {
  // Arrange
  const state = initialChecklistState()

  // Act
  const named = checklistReducer(state, {
    type: 'rename',
    name: '  Allotment  ',
  })

  // Assert
  expect(named.notebookName).toBe('Allotment')
  expect(isItemDone(named, 'name')).toBe(true)
  expect(named.message).toBe('Notebook named Allotment. 1 of 4 done.')
  expect(phaseOf(named)).toBe('in-progress')
})

test('saving a blank name is refused in words and the item stays to do', () => {
  // Arrange
  const state = initialChecklistState()

  // Act
  const refused = checklistReducer(state, { type: 'rename', name: '   ' })

  // Assert
  expect(refused.nameError).toBe(
    'Type a name first, so there is something to save.',
  )
  expect(isItemDone(refused, 'name')).toBe(false)
  expect(refused.message).toBe(
    'The name was not saved. Type a name first, so there is something to save.',
  )
})

test('a name longer than the limit is cut to the limit', () => {
  // Arrange
  const longName = 'a'.repeat(50)

  // Act
  const named = done({ type: 'rename', name: longName })

  // Assert
  expect(named.notebookName).toHaveLength(40)
})

test('a successful save clears the error a blank save left', () => {
  // Arrange
  const refused = done({ type: 'rename', name: '' })

  // Act
  const named = checklistReducer(refused, { type: 'rename', name: 'Allotment' })

  // Assert
  expect(named.nameError).toBeNull()
})

test('adding a note ticks the note item, and the fourth note is refused with the limit said', () => {
  // Arrange
  const three = done(
    { type: 'add-note' },
    { type: 'add-note' },
    { type: 'add-note' },
  )

  // Act
  const fourth = checklistReducer(three, { type: 'add-note' })

  // Assert
  expect(three.notes).toEqual(['Note 1', 'Note 2', 'Note 3'])
  expect(isItemDone(three, 'note')).toBe(true)
  expect(fourth.notes).toHaveLength(3)
  expect(fourth.message).toBe('The notebook holds 3 notes in this demo.')
})

test('an address with no dot after the at sign is refused and nothing is invited', () => {
  // Arrange
  const state = initialChecklistState()

  // Act
  const refused = checklistReducer(state, {
    type: 'invite',
    email: 'sam@example',
  })

  // Assert
  expect(refused.inviteError).toBe('Enter an address like name@example.org.')
  expect(refused.invited).toEqual([])
  expect(refused.message).toBe(
    'The invite was not sent. Enter an address like name@example.org.',
  )
})

test('a good address is invited, and the same address twice stays one invite', () => {
  // Arrange
  const invited = done({ type: 'invite', email: 'sam@example.org' })

  // Act
  const again = checklistReducer(invited, {
    type: 'invite',
    email: 'sam@example.org',
  })

  // Assert
  expect(invited.invited).toEqual(['sam@example.org'])
  expect(invited.message).toBe('Invite sent to sam@example.org. 1 of 4 done.')
  expect(again.invited).toEqual(['sam@example.org'])
  expect(again.message).toBe('sam@example.org was invited already.')
})

test('the shape check accepts an ordinary address and refuses a space or a missing part', () => {
  // Arrange
  const addresses = [
    'sam@example.org',
    'sam @example.org',
    '@example.org',
    'sam@.org',
    'sam',
  ]

  // Act
  const results = addresses.map(isEmailShape)

  // Assert
  expect(results).toEqual([true, false, false, false, false])
})

test('switching the reminder off takes its tick back and says the count', () => {
  // Arrange
  const on = done({ type: 'reminder', isOn: true })

  // Act
  const off = checklistReducer(on, { type: 'reminder', isOn: false })

  // Assert
  expect(isItemDone(on, 'reminder')).toBe(true)
  expect(isItemDone(off, 'reminder')).toBe(false)
  expect(off.message).toBe('Daily reminder off. 0 of 4 done.')
})

test('doing all four things puts the checklist in the all-set phase and says so', () => {
  // Arrange
  const state = done(...ALL_FOUR)

  // Act
  const phase = phaseOf(state)

  // Assert
  expect(doneCountOf(state)).toBe(4)
  expect(phase).toBe('all-set')
  expect(state.message).toBe(
    'Daily reminder on. All 4 items are done. You are all set.',
  )
})

test('setting the checklist aside keeps the count and asks for focus on the button that brings it back', () => {
  // Arrange
  const state = done({ type: 'add-note' }, { type: 'add-note' })

  // Act
  const aside = checklistReducer(state, { type: 'dismiss' })

  // Assert
  expect(phaseOf(aside)).toBe('dismissed')
  expect(doneCountOf(aside)).toBe(1)
  expect(aside.focusRequest).toBe(1)
  expect(aside.message).toBe(
    'Checklist set aside at 1 of 4 done. Choose Show checklist to bring it back.',
  )
})

test('work done while the checklist is set aside still counts when it comes back', () => {
  // Arrange
  const aside = done({ type: 'dismiss' }, { type: 'rename', name: 'Allotment' })

  // Act
  const back = checklistReducer(aside, { type: 'reopen' })

  // Assert
  expect(back.isDismissed).toBe(false)
  expect(doneCountOf(back)).toBe(1)
  expect(back.message).toBe('Checklist is back: 1 of 4 done.')
  expect(back.focusRequest).toBe(2)
})

test('reset returns every item to to do and keeps the focus counter running', () => {
  // Arrange
  const state = done(...ALL_FOUR, { type: 'dismiss' })

  // Act
  const reset = checklistReducer(state, { type: 'reset' })

  // Assert
  expect(doneCountOf(reset)).toBe(0)
  expect(reset.isDismissed).toBe(false)
  expect(reset.focusRequest).toBe(1)
  expect(reset.message).toBe(
    'The demo was reset. Setup checklist: 0 of 4 done.',
  )
})
