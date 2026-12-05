import { expect, test } from 'vitest'

import {
  clickActionOf,
  countInScope,
  filterContextOf,
  initialPackState,
  isEscalationOffered,
  isScopeOff,
  keyIntentOf,
  listKeyPlanOf,
  lockedInSelection,
  packReducer,
  packsIn,
  remainingPacks,
  selectionLevelOf,
  visiblePacks,
} from './pack-model.ts'
import type { PackAction, PackState } from './pack-model.ts'

/**
 * Runs a list of actions over the starting state.
 *
 * @param actions - What the reader does, in order.
 * @returns The state after the last action.
 */
function after(...actions: readonly PackAction[]): PackState {
  return actions.reduce(packReducer, initialPackState())
}

test('ticking a pack twice leaves it unticked and says how many are selected after each press', () => {
  // Arrange
  const firstPress: PackAction = { type: 'toggle', id: 'pack-1' }

  // Act
  const ticked = after(firstPress)
  const unticked = after(firstPress, firstPress)

  // Assert
  expect(ticked.selectedIds).toEqual(['pack-1'])
  expect(ticked.message).toBe('1 pack selected.')
  expect(unticked.selectedIds).toEqual([])
  expect(unticked.message).toBe('Selection cleared.')
})

test('a Shift-press ticks every shown pack between the anchor and the pressed pack and keeps what was ticked before', () => {
  // Arrange
  const tickFirst: PackAction = { type: 'toggle', id: 'pack-2' }

  // Act
  const state = after({ type: 'toggle', id: 'pack-10' }, tickFirst, {
    type: 'range',
    id: 'pack-5',
  })

  // Assert
  expect(state.selectedIds).toEqual([
    'pack-10',
    'pack-2',
    'pack-3',
    'pack-4',
    'pack-5',
  ])
})

test('the master box ticks every shown pack while none or some are ticked, and none while all are', () => {
  // Arrange
  const tickAll: PackAction = { type: 'toggleAll' }

  // Act
  const some = after({ type: 'toggle', id: 'pack-1' })
  const all = packReducer(some, tickAll)
  const none = packReducer(all, tickAll)

  // Assert
  expect(selectionLevelOf(some)).toBe('some')
  expect(all.selectedIds).toHaveLength(24)
  expect(selectionLevelOf(all)).toBe('all')
  expect(none.selectedIds).toEqual([])
  expect(selectionLevelOf(none)).toBe('none')
})

test('a search narrows the shown packs by their names and the shelf narrows them to one source', () => {
  // Arrange
  const searched = after({ type: 'query', query: 'oak' })
  const onShelf = after({ type: 'source', source: 'alder' })

  // Act
  const searchedNames = visiblePacks(searched).map((pack) => pack.name)

  // Assert
  expect(searchedNames).toEqual(['Oak timeline'])
  expect(visiblePacks(onShelf)).toHaveLength(8)
})

test('ticking every shown pack of a search offers to tick the hidden packs too, and taking the offer ticks all 24 and clears the search', () => {
  // Arrange
  const searched = after({ type: 'query', query: 're' }, { type: 'toggleAll' })

  // Act
  const offered = isEscalationOffered(searched)
  const widened = packReducer(searched, {
    type: 'scope',
    scope: { kind: 'everything' },
  })

  // Assert
  expect(offered).toBe(true)
  expect(visiblePacks(searched).length).toBeLessThan(24)
  expect(widened.selectedIds).toHaveLength(24)
  expect(widened.query).toBe('')
  expect(isEscalationOffered(widened)).toBe(false)
})

test('no offer stands while the list is not narrowed or a shown pack is not ticked', () => {
  // Arrange
  const everythingTicked = after({ type: 'toggleAll' })
  const searchedNothingTicked = after({ type: 'query', query: 'oak' })

  // Act
  const withoutFilter = isEscalationOffered(everythingTicked)
  const withoutTicks = isEscalationOffered(searchedNothingTicked)

  // Assert
  expect(withoutFilter).toBe(false)
  expect(withoutTicks).toBe(false)
})

test('a scope by state ticks the packs of that state, with the filter cleared so that each has a row', () => {
  // Arrange
  const narrowed = after({ type: 'query', query: 'zzz' })

  // Act
  const state = packReducer(narrowed, {
    type: 'scope',
    scope: { kind: 'link', link: 'broken' },
  })

  // Assert
  expect(state.selectedIds).toEqual(['pack-7', 'pack-14', 'pack-22'])
  expect(state.query).toBe('')
  expect(
    countInScope(initialPackState(), { kind: 'link', link: 'unlinked' }),
  ).toBe(3)
  expect(
    countInScope(initialPackState(), { kind: 'source', source: 'cedar' }),
  ).toBe(8)
})

test('a scope that holds no pack, and None while nothing is ticked, are off in the menu', () => {
  // Arrange
  const nothingTicked = initialPackState()
  const withoutLinked = after({ type: 'scope', scope: { kind: 'everything' } })

  // Act
  const noneIsOff = isScopeOff(nothingTicked, { kind: 'none' })
  const noneIsOn = isScopeOff(withoutLinked, { kind: 'none' })
  const brokenIsOn = isScopeOff(nothingTicked, { kind: 'link', link: 'broken' })

  // Assert
  expect(noneIsOff).toBe(true)
  expect(noneIsOn).toBe(false)
  expect(brokenIsOn).toBe(false)
})

test('Delete takes out the ticked packs that are not locked, leaves the locked ones and says so', () => {
  // Arrange
  const asked = after(
    { type: 'toggle', id: 'pack-1' },
    { type: 'toggle', id: 'pack-9' },
    { type: 'askDelete' },
  )

  // Act
  const deleted = packReducer(asked, { type: 'confirmDelete' })

  // Assert
  expect(asked.isConfirmingDelete).toBe(true)
  expect(lockedInSelection(asked)).toBe(1)
  expect(deleted.message).toBe('Deleted 1 pack. 1 pack locked, left alone.')
  expect(remainingPacks(deleted)).toHaveLength(23)
  expect(deleted.selectedIds).toEqual([])
  expect(deleted.isConfirmingDelete).toBe(false)
})

test('asking to delete with nothing ticked asks nothing, and cancelling puts the question away', () => {
  // Arrange
  const nothingTicked = after({ type: 'askDelete' })
  const asked = after({ type: 'toggle', id: 'pack-3' }, { type: 'askDelete' })

  // Act
  const cancelled = packReducer(asked, { type: 'cancelDelete' })

  // Assert
  expect(nothingTicked.isConfirmingDelete).toBe(false)
  expect(cancelled.isConfirmingDelete).toBe(false)
  expect(cancelled.selectedIds).toEqual(['pack-3'])
  expect(cancelled.message).toBe('Delete cancelled.')
})

test('unticking the last pack while a delete is asked puts the question away', () => {
  // Arrange
  const asked = after({ type: 'toggle', id: 'pack-3' }, { type: 'askDelete' })

  // Act
  const state = packReducer(asked, { type: 'toggle', id: 'pack-3' })

  // Assert
  expect(state.isConfirmingDelete).toBe(false)
})

test('Copy to the studio shelf clears the selection and says how many packs went', () => {
  // Arrange
  const ticked = after(
    { type: 'toggle', id: 'pack-1' },
    { type: 'toggle', id: 'pack-2' },
  )

  // Act
  const state = packReducer(ticked, { type: 'copy' })

  // Assert
  expect(state.selectedIds).toEqual([])
  expect(state.message).toBe('Copied 2 packs to the Studio shelf.')
})

test('the Name header sorts the list from Z to A and back, and Reset brings the sample list back', () => {
  // Arrange
  const sorted = after({ type: 'sort' })

  // Act
  const firstName = visiblePacks(sorted)[0]?.name
  const back = packReducer(sorted, { type: 'sort' })
  const reset = packReducer(
    after({ type: 'toggle', id: 'pack-1' }, { type: 'only', id: 'pack-2' }),
    { type: 'reset' },
  )

  // Assert
  expect(firstName).toBe('Yarrow letters')
  expect(visiblePacks(back)[0]?.name).toBe('Aster ledger')
  expect(reset.selectedIds).toEqual([])
  expect(reset.message).toBe('The sample list is back.')
})

test('a plain click selects one pack alone, replacing what was selected', () => {
  // Arrange
  const ticked = after(
    { type: 'toggle', id: 'pack-1' },
    { type: 'toggle', id: 'pack-2' },
  )

  // Act
  const state = packReducer(ticked, { type: 'only', id: 'pack-5' })

  // Assert
  expect(state.selectedIds).toEqual(['pack-5'])
  expect(state.anchorId).toBe('pack-5')
})

test('the toolbar chip names the search and the shelf that a count belongs to, and nothing while neither narrows the list', () => {
  // Arrange
  const both = after(
    { type: 'query', query: 'oak' },
    { type: 'source', source: 'alder' },
  )

  // Act
  const context = filterContextOf(both)

  // Assert
  expect(context).toBe('“oak” on Alder shelf')
  expect(filterContextOf(initialPackState())).toBeNull()
  expect(filterContextOf(after({ type: 'source', source: 'birch' }))).toBe(
    'Birch shelf',
  )
})

test('the inspector reads Shift as a range, Ctrl or Command as one more pack, and the Tap adds switch as the same', () => {
  // Arrange
  const plain = { shift: false, command: false }

  // Act
  const range = clickActionOf('pack-3', { shift: true, command: false }, false)
  const add = clickActionOf('pack-3', { shift: false, command: true }, false)
  const tap = clickActionOf('pack-3', plain, true)
  const alone = clickActionOf('pack-3', plain, false)

  // Assert
  expect(range).toEqual({ type: 'range', id: 'pack-3' })
  expect(add).toEqual({ type: 'toggle', id: 'pack-3' })
  expect(tap).toEqual({ type: 'toggle', id: 'pack-3' })
  expect(alone).toEqual({ type: 'only', id: 'pack-3' })
})

test('the arrows move the focus among shown packs and stop at the ends, Shift takes the selection along, Space ticks and Escape clears', () => {
  // Arrange
  const ids = ['a', 'b', 'c']
  const plain = { shift: false, command: false }

  // Act
  const down = keyIntentOf('ArrowDown', plain, ids, 'a')
  const extend = keyIntentOf(
    'ArrowUp',
    { shift: true, command: false },
    ids,
    'c',
  )
  const stopsAtEnd = keyIntentOf('ArrowDown', plain, ids, 'c')
  const space = keyIntentOf(' ', plain, ids, 'b')
  const escape = keyIntentOf('Escape', plain, ids, null)

  // Assert
  expect(down).toEqual({ kind: 'move', toId: 'b', extend: false })
  expect(extend).toEqual({ kind: 'move', toId: 'b', extend: true })
  expect(stopsAtEnd).toEqual({ kind: 'move', toId: 'c', extend: false })
  expect(space).toEqual({ kind: 'toggle' })
  expect(escape).toEqual({ kind: 'clear' })
})

test('Ctrl or Command with A selects all, and keys the list does not take, or an arrow with no focused pack, mean nothing', () => {
  // Arrange
  const plain = { shift: false, command: false }

  // Act
  const all = keyIntentOf('a', { shift: false, command: true }, [], null)
  const noFocus = keyIntentOf('ArrowDown', plain, ['a', 'b'], null)
  const spaceWithNoFocus = keyIntentOf(' ', plain, ['a'], null)
  const other = keyIntentOf('q', plain, ['a'], 'a')

  // Assert
  expect(all).toEqual({ kind: 'all' })
  expect(noFocus).toBeNull()
  expect(spaceWithNoFocus).toBeNull()
  expect(other).toBeNull()
})

test('a Shift-arrow on the inspector sets the anchor when there is none, ticks the range and moves the focus, and Space ticks the pack the focus is on', () => {
  // Arrange
  const ids = ['a', 'b', 'c']
  const shift = { shift: true, command: false }
  const plain = { shift: false, command: false }

  // Act
  const withoutAnchor = listKeyPlanOf('ArrowDown', shift, ids, 'a', null)
  const withAnchor = listKeyPlanOf('ArrowDown', shift, ids, 'a', 'a')
  const justMoves = listKeyPlanOf('ArrowDown', plain, ids, 'a', null)
  const space = listKeyPlanOf(' ', plain, ids, 'b', 'a')

  // Assert
  expect(withoutAnchor).toEqual({
    actions: [
      { type: 'only', id: 'a' },
      { type: 'range', id: 'b' },
    ],
    focusId: 'b',
  })
  expect(withAnchor).toEqual({
    actions: [{ type: 'range', id: 'b' }],
    focusId: 'b',
  })
  expect(justMoves).toEqual({ actions: [], focusId: 'b' })
  expect(space).toEqual({
    actions: [{ type: 'toggle', id: 'b' }],
    focusId: null,
  })
})

test('the inspector list leaves Escape, Ctrl with A, other keys and a list with no focused pack to the section', () => {
  // Arrange
  const plain = { shift: false, command: false }

  // Act
  const escape = listKeyPlanOf('Escape', plain, ['a'], 'a', null)
  const all = listKeyPlanOf(
    'a',
    { shift: false, command: true },
    ['a'],
    'a',
    null,
  )
  const noFocus = listKeyPlanOf('ArrowDown', plain, ['a', 'b'], null, null)

  // Assert
  expect(escape).toBeNull()
  expect(all).toBeNull()
  expect(noFocus).toBeNull()
})

test('a count is written with its noun', () => {
  // Arrange
  const counts = [1, 3]

  // Act
  const words = counts.map(packsIn)

  // Assert
  expect(words).toEqual(['1 pack', '3 packs'])
})
