import { expect, test } from 'vitest'

import {
  chipsOf,
  countLine,
  filterReducer,
  focusAfterRemoval,
  initialFilterState,
  isFilterOn,
  phaseOf,
  rowSlots,
  visibleItems,
} from './filters-model.ts'
import type { FilterAction, FilterState } from './filters-model.ts'

/**
 * Runs a list of actions through the reducer from the state the list starts in.
 *
 * @param actions - What happens, in order.
 * @returns The state after the last action.
 */
function run(actions: readonly FilterAction[]): FilterState {
  return actions.reduce(filterReducer, initialFilterState())
}

test('a list that has just started has no chip and shows all twelve items', () => {
  // Arrange
  const state = initialFilterState()

  // Act
  const chips = chipsOf(state.filters)
  const shown = visibleItems(state.filters)

  // Assert
  expect(chips).toEqual([])
  expect(shown).toHaveLength(12)
  expect(phaseOf(state)).toBe('none')
  expect(countLine(shown.length)).toBe('Showing 12 of 12 items')
})

test('ticking Oak in the rail makes one chip and keeps only the oak items', () => {
  // Arrange
  const state = run([{ type: 'toggle', facet: 'colour', value: 'Oak' }])

  // Act
  const chips = chipsOf(state.filters)
  const names = visibleItems(state.filters).map((item) => item.name)

  // Assert
  expect(chips.map((chip) => chip.label)).toEqual(['Colour: Oak'])
  expect(chips.map((chip) => chip.removeName)).toEqual(['Remove filter: Oak'])
  expect(names).toEqual([
    'Reading lamp',
    'Stool',
    'Dining chair',
    'Wall shelf',
    'Corner shelf',
  ])
  expect(phaseOf(state)).toBe('applied')
})

test('two values of one group widen the list, and a second group narrows it', () => {
  // Arrange
  const widened = run([
    { type: 'toggle', facet: 'category', value: 'Lamps' },
    { type: 'toggle', facet: 'category', value: 'Chairs' },
  ])
  const narrowed = run([
    { type: 'toggle', facet: 'category', value: 'Lamps' },
    { type: 'toggle', facet: 'category', value: 'Chairs' },
    { type: 'toggle', facet: 'colour', value: 'White' },
  ])

  // Act
  const widenedCount = visibleItems(widened.filters).length
  const narrowedNames = visibleItems(narrowed.filters).map((item) => item.name)

  // Assert
  expect(widenedCount).toBe(8)
  expect(narrowedNames).toEqual(['Floor lamp', 'Night lamp', 'Folding chair'])
})

test('chips keep the order of the groups and options, whatever order the filters were set in', () => {
  // Arrange
  const state = run([
    { type: 'toggle', facet: 'colour', value: 'White' },
    { type: 'toggle', facet: 'category', value: 'Shelves' },
    { type: 'toggle', facet: 'colour', value: 'Black' },
    { type: 'toggle', facet: 'category', value: 'Lamps' },
  ])

  // Act
  const ids = chipsOf(state.filters).map((chip) => chip.id)

  // Assert
  expect(ids).toEqual([
    'category:Lamps',
    'category:Shelves',
    'colour:Black',
    'colour:White',
  ])
})

test('removing a chip takes away exactly that filter and names the state One removed', () => {
  // Arrange
  const state = run([
    { type: 'toggle', facet: 'category', value: 'Lamps' },
    { type: 'toggle', facet: 'colour', value: 'White' },
    { type: 'remove', facet: 'colour', value: 'White' },
  ])

  // Act
  const on = isFilterOn(state.filters, 'category', 'Lamps')
  const off = isFilterOn(state.filters, 'colour', 'White')

  // Assert
  expect(on).toBe(true)
  expect(off).toBe(false)
  expect(phaseOf(state)).toBe('removed')
  expect(state.message).toBe('Removed the filter White.')
})

test('unticking a value in the rail is the same as removing its chip', () => {
  // Arrange
  const state = run([
    { type: 'toggle', facet: 'colour', value: 'Oak' },
    { type: 'toggle', facet: 'colour', value: 'Oak' },
  ])

  // Act
  const chips = chipsOf(state.filters)

  // Assert
  expect(chips).toEqual([])
  expect(phaseOf(state)).toBe('none')
})

test('a remove press on a filter that is already off changes nothing', () => {
  // Arrange
  const before = initialFilterState()

  // Act
  const after = filterReducer(before, {
    type: 'remove',
    facet: 'colour',
    value: 'Oak',
  })

  // Assert
  expect(after).toBe(before)
})

test('two filters that no item has leave nothing and name the state No results', () => {
  // Arrange
  const state = run([
    { type: 'toggle', facet: 'category', value: 'Shelves' },
    { type: 'toggle', facet: 'colour', value: 'Black' },
  ])

  // Act
  const shown = visibleItems(state.filters)

  // Assert
  expect(shown).toEqual([])
  expect(phaseOf(state)).toBe('empty')
  expect(countLine(shown.length)).toBe('No results')
})

test('Clear all takes every filter away at once and says so', () => {
  // Arrange
  const state = run([
    { type: 'toggle', facet: 'category', value: 'Chairs' },
    { type: 'toggle', facet: 'colour', value: 'Oak' },
    { type: 'clear' },
  ])

  // Act
  const chips = chipsOf(state.filters)

  // Assert
  expect(chips).toEqual([])
  expect(state.message).toBe(
    'All filters were cleared, so all twelve items show.',
  )
  expect(phaseOf(state)).toBe('none')
})

test('the focus goes to the chip that took the removed one place, else the one before, else the count line', () => {
  // Arrange
  const chips = chipsOf(
    run([
      { type: 'toggle', facet: 'category', value: 'Lamps' },
      { type: 'toggle', facet: 'colour', value: 'Oak' },
      { type: 'toggle', facet: 'colour', value: 'White' },
    ]).filters,
  )

  // Act
  const afterFirst = focusAfterRemoval(chips, 'category:Lamps')
  const afterLast = focusAfterRemoval(chips, 'colour:White')
  const afterOnly = focusAfterRemoval(chips.slice(0, 1), 'category:Lamps')

  // Assert
  expect(afterFirst).toBe('colour:Oak')
  expect(afterLast).toBe('colour:Oak')
  expect(afterOnly).toBe('count')
})

test('the row puts a chip at the place of each filter in force, in the fixed order of the groups', () => {
  // Arrange
  const chips = chipsOf([
    { facet: 'colour', value: 'White' },
    { facet: 'category', value: 'Lamps' },
  ])

  // Act
  const slots = rowSlots(chips, {})

  // Assert
  expect(slots.map((slot) => slot.type)).toEqual(['chip', 'chip'])
  expect(
    slots.map((slot) => (slot.type === 'chip' ? slot.chip.id : slot.id)),
  ).toEqual(['category:Lamps', 'colour:White'])
})

test('a chip that a press removed leaves its room at its own place, between the chips that stay', () => {
  // Arrange
  const chips = chipsOf([
    { facet: 'category', value: 'Lamps' },
    { facet: 'colour', value: 'White' },
  ])
  const held = { 'colour:Oak': 73 }

  // Act
  const slots = rowSlots(chips, held)

  // Assert
  expect(slots).toEqual([
    { type: 'chip', chip: chips[0] },
    { type: 'room', id: 'colour:Oak', width: 73 },
    { type: 'chip', chip: chips[1] },
  ])
})

test('a room whose filter is in force again gives its place to the chip', () => {
  // Arrange
  const chips = chipsOf([{ facet: 'colour', value: 'Oak' }])
  const held = { 'colour:Oak': 73 }

  // Act
  const slots = rowSlots(chips, held)

  // Assert
  expect(slots.map((slot) => slot.type)).toEqual(['chip'])
})

test('a room that names no place of the row is left out', () => {
  // Arrange
  const held = { 'colour:Teal': 80 }

  // Act
  const slots = rowSlots([], held)

  // Assert
  expect(slots).toEqual([])
})
