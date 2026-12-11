import { expect, test } from 'vitest'

import {
  everyParcelMessage,
  initialParcelState,
  moveBlockedReason,
  parcelReducer,
  parcelsIn,
  selectionLevelOf,
} from './parcel-model.ts'
import type { ParcelState } from './parcel-model.ts'

/**
 * Makes a state with the given parcels ticked.
 *
 * @param ids - The ids of the ticked parcels.
 * @returns The state.
 */
function tickedState(...ids: string[]): ParcelState {
  return { ...initialParcelState(), selectedIds: ids }
}

test('starts with six parcels and nothing ticked', () => {
  // Arrange
  const state = initialParcelState()

  // Act
  const facts = {
    parcels: state.parcels.length,
    ticked: state.selectedIds.length,
    level: selectionLevelOf(state),
  }

  // Assert
  expect(facts).toEqual({ parcels: 6, ticked: 0, level: 'none' })
})

test('the header check box is empty for none, mixed for some and full for all the rows', () => {
  // Arrange
  const none = tickedState()
  const some = tickedState('p2041', 'p2042')
  const all = tickedState('p2041', 'p2042', 'p2043', 'p2044', 'p2045', 'p2046')

  // Act
  const levels = [none, some, all].map(selectionLevelOf)

  // Assert
  expect(levels).toEqual(['none', 'some', 'all'])
})

test('a list with no parcels has nothing ticked, whatever the selection says', () => {
  // Arrange
  const state: ParcelState = { ...tickedState('p2041'), parcels: [] }

  // Act
  const level = selectionLevelOf(state)

  // Assert
  expect(level).toBe('none')
})

test('writes a count with the right noun', () => {
  // Arrange
  const counts = [0, 1, 3]

  // Act
  const words = counts.map(parcelsIn)

  // Assert
  expect(words).toEqual(['0 parcels', '1 parcel', '3 parcels'])
})

test('ticking a row selects it and says how many of the rows are selected, and ticking it again takes it away', () => {
  // Arrange
  const state = initialParcelState()

  // Act
  const ticked = parcelReducer(state, { type: 'toggle', id: 'p2041' })
  const unticked = parcelReducer(ticked, { type: 'toggle', id: 'p2041' })

  // Assert
  expect(ticked.selectedIds).toEqual(['p2041'])
  expect(ticked.message).toBe('1 of 6 parcels selected.')
  expect(unticked.selectedIds).toEqual([])
  expect(unticked.message).toBe('Selection cleared.')
})

test('unticking the last row puts away a delete that waited for its answer', () => {
  // Arrange
  const asking = parcelReducer(tickedState('p2041'), { type: 'askDelete' })

  // Act
  const unticked = parcelReducer(asking, { type: 'toggle', id: 'p2041' })

  // Assert
  expect(asking.isConfirmingDelete).toBe(true)
  expect(unticked.isConfirmingDelete).toBe(false)
})

test('the header check box ticks every row, and ticks none when every row is ticked', () => {
  // Arrange
  const state = initialParcelState()

  // Act
  const all = parcelReducer(state, { type: 'toggleAll' })
  const none = parcelReducer(all, { type: 'toggleAll' })
  const fromSome = parcelReducer(tickedState('p2041'), { type: 'toggleAll' })

  // Assert
  expect(all.selectedIds).toHaveLength(6)
  expect(all.message).toBe('6 of 6 parcels selected.')
  expect(none.selectedIds).toEqual([])
  expect(fromSome.selectedIds).toHaveLength(6)
})

test('Clear unticks every row and says so', () => {
  // Arrange
  const state = tickedState('p2041', 'p2042')

  // Act
  const cleared = parcelReducer(state, { type: 'clear' })

  // Assert
  expect(cleared.selectedIds).toEqual([])
  expect(cleared.message).toBe('Selection cleared.')
})

test('Archive gives the ticked parcels the status Archived, unticks them and says how many', () => {
  // Arrange
  const state = tickedState('p2041', 'p2042')

  // Act
  const archived = parcelReducer(state, { type: 'archive' })

  // Assert
  expect(archived.parcels.map((parcel) => parcel.status)).toEqual([
    'Archived',
    'Archived',
    'Held',
    'Shipped',
    'Packed',
    'Held',
  ])
  expect(archived.selectedIds).toEqual([])
  expect(archived.message).toBe('Archived 2 parcels.')
})

test('Move is off while a held parcel is ticked, and says why', () => {
  // Arrange
  const state = tickedState('p2041', 'p2043')

  // Act
  const reason = moveBlockedReason(state)
  const refused = parcelReducer(state, { type: 'move' })

  // Assert
  expect(reason).toBe('Held parcels cannot move.')
  expect(refused.selectedIds).toEqual(['p2041', 'p2043'])
  expect(refused.message).toBe('Move is off. Held parcels cannot move.')
})

test('Move gives parcels that are not held the status Moved and unticks them', () => {
  // Arrange
  const state = tickedState('p2041')

  // Act
  const reason = moveBlockedReason(state)
  const moved = parcelReducer(state, { type: 'move' })

  // Assert
  expect(reason).toBeNull()
  expect(moved.parcels[0]?.status).toBe('Moved')
  expect(moved.selectedIds).toEqual([])
  expect(moved.message).toBe('Moved 1 parcel to shelf B.')
})

test('Delete asks a second question, Cancel puts it away, and the answer takes the parcels out of the list', () => {
  // Arrange
  const state = tickedState('p2041', 'p2042')

  // Act
  const asking = parcelReducer(state, { type: 'askDelete' })
  const cancelled = parcelReducer(asking, { type: 'cancelDelete' })
  const deleted = parcelReducer(asking, { type: 'confirmDelete' })

  // Assert
  expect(asking.isConfirmingDelete).toBe(true)
  expect(asking.message).toBe('Delete 2 parcels? Confirm or cancel.')
  expect(cancelled.isConfirmingDelete).toBe(false)
  expect(cancelled.selectedIds).toEqual(['p2041', 'p2042'])
  expect(deleted.parcels).toHaveLength(4)
  expect(deleted.selectedIds).toEqual([])
  expect(deleted.message).toBe('Deleted 2 parcels.')
})

test('asking to delete with nothing ticked asks nothing', () => {
  // Arrange
  const state = initialParcelState()

  // Act
  const asking = parcelReducer(state, { type: 'askDelete' })

  // Assert
  expect(asking.isConfirmingDelete).toBe(false)
})

test('a row action says which parcel it opened, and the sample list comes back with Reset', () => {
  // Arrange
  const deleted = parcelReducer(tickedState('p2041'), {
    type: 'confirmDelete',
  })

  // Act
  const opened = parcelReducer(deleted, { type: 'details', id: 'p2042' })
  const reset = parcelReducer(deleted, { type: 'reset' })
  const unknown = parcelReducer(deleted, { type: 'details', id: 'nowhere' })

  // Assert
  expect(opened.message).toBe('Opened the details of Parcel 2042.')
  expect(reset.parcels).toHaveLength(6)
  expect(reset.message).toBe('The sample list is back.')
  expect(unknown.message).toBe('Opened the details of the parcel.')
})

test('the message line keeps the room of each sentence it can say, at the widest count and for every parcel', () => {
  // Arrange
  const asked = [
    '6 of 6 parcels selected.',
    'Selection cleared.',
    'Archived 6 parcels.',
    'Move is off. Held parcels cannot move.',
    'Delete 6 parcels? Confirm or cancel.',
    'Delete cancelled.',
    'Deleted 6 parcels.',
    'The sample list is back.',
    'Opened the details of Parcel 2041.',
  ]

  // Act
  const sentences = everyParcelMessage()

  // Assert
  expect(sentences).toEqual(expect.arrayContaining(asked))
  expect(sentences.filter((sentence) => sentence.startsWith('Moved '))).toEqual(
    ['Moved 4 parcels to shelf B.'],
  )
  expect(new Set(sentences).size).toBe(sentences.length)
})
