import { expect, test } from 'vitest'

import {
  chipReducer,
  dishesFor,
  FIRST_MESSAGE,
  initialChipState,
  MOST_INGREDIENTS,
  suggestionsFor,
} from './chip-model.ts'

test('with no filter selected every dish shows', () => {
  // Arrange
  const filters = [] as const

  // Act
  const names = dishesFor(filters).map((dish) => dish.name)

  // Assert
  expect(names).toEqual([
    'Lentil stew',
    'Chili noodles',
    'Herb omelette',
    'Pepper chicken',
    'Mushroom risotto',
    'Lemon fish',
  ])
})

test('two filters keep only the dishes that satisfy both', () => {
  // Arrange
  const filters = ['spicy', 'quick'] as const

  // Act
  const names = dishesFor(filters).map((dish) => dish.name)

  // Assert
  expect(names).toEqual(['Chili noodles'])
})

test('filters that no dish satisfies together leave the list empty', () => {
  // Arrange
  const filters = ['spicy', 'quick', 'gluten-free'] as const

  // Act
  const names = dishesFor(filters).map((dish) => dish.name)

  // Assert
  expect(names).toEqual([])
})

test('the specimen starts with no filter, two ingredients and the first message', () => {
  // Arrange
  const state = initialChipState()

  // Act
  const summary = [state.filters, state.ingredients, state.message]

  // Assert
  expect(summary).toEqual([[], ['Garlic', 'Lemon'], FIRST_MESSAGE])
})

test('pressing a filter chip turns it on and says how many dishes match, and pressing it again turns it off', () => {
  // Arrange
  const start = initialChipState()

  // Act
  const on = chipReducer(start, { type: 'toggle', id: 'spicy' })
  const off = chipReducer(on, { type: 'toggle', id: 'spicy' })

  // Assert
  expect(on.filters).toEqual(['spicy'])
  expect(on.message).toBe('Spicy is on. 2 dishes match.')
  expect(off.filters).toEqual([])
  expect(off.message).toBe('Spicy is off. 6 dishes match.')
})

test('the message says one dish matches or no dish matches in the right words', () => {
  // Arrange
  const spicy = chipReducer(initialChipState(), { type: 'toggle', id: 'spicy' })
  const spicyQuick = chipReducer(spicy, { type: 'toggle', id: 'quick' })

  // Act
  const none = chipReducer(spicyQuick, { type: 'toggle', id: 'gluten-free' })

  // Assert
  expect(spicyQuick.message).toBe('Under 30 min is on. 1 dish matches.')
  expect(none.message).toBe('Gluten-free is on. No dish matches.')
})

test('Clear filters turns every filter off and says all dishes match', () => {
  // Arrange
  const filtered = chipReducer(initialChipState(), {
    type: 'toggle',
    id: 'vegetarian',
  })

  // Act
  const after = chipReducer(filtered, { type: 'clear' })

  // Assert
  expect(after.filters).toEqual([])
  expect(after.message).toBe('Filters cleared. 6 dishes match.')
})

test('typing an ingredient adds a chip, trimmed, at the end of the field', () => {
  // Arrange
  const start = initialChipState()

  // Act
  const after = chipReducer(start, { type: 'add', text: '  Thyme ' })

  // Assert
  expect(after.ingredients).toEqual(['Garlic', 'Lemon', 'Thyme'])
  expect(after.message).toBe('Thyme added. 3 in the list.')
})

test('an empty text and an ingredient already in the field add nothing and say why', () => {
  // Arrange
  const start = initialChipState()

  // Act
  const empty = chipReducer(start, { type: 'add', text: '   ' })
  const repeated = chipReducer(start, { type: 'add', text: 'garlic' })

  // Assert
  expect(empty.ingredients).toEqual(['Garlic', 'Lemon'])
  expect(empty.message).toBe('Type an ingredient first.')
  expect(repeated.ingredients).toEqual(['Garlic', 'Lemon'])
  expect(repeated.message).toBe('garlic is already in the list.')
})

test('a full field takes no more chips and says how many it holds', () => {
  // Arrange
  let state = initialChipState()
  for (const name of ['Salt', 'Basil', 'Pepper', 'Mint']) {
    state = chipReducer(state, { type: 'add', text: name })
  }

  // Act
  const after = chipReducer(state, { type: 'add', text: 'Sage' })

  // Assert
  expect(state.ingredients).toHaveLength(MOST_INGREDIENTS)
  expect(after.ingredients).toHaveLength(MOST_INGREDIENTS)
  expect(after.message).toBe(
    'The list holds 6 ingredients. Remove one to add Sage.',
  )
})

test('removing a chip takes it out and says how many are left', () => {
  // Arrange
  const start = initialChipState()

  // Act
  const one = chipReducer(start, { type: 'remove', name: 'Garlic' })
  const none = chipReducer(one, { type: 'remove', name: 'Lemon' })

  // Assert
  expect(one.ingredients).toEqual(['Lemon'])
  expect(one.message).toBe('Garlic removed. 1 ingredient left.')
  expect(none.ingredients).toEqual([])
  expect(none.message).toBe('Lemon removed. No ingredients left.')
})

test('removing the last chip takes the newest one off, and does nothing to an empty field', () => {
  // Arrange
  const start = initialChipState()
  const empty = chipReducer(
    chipReducer(start, { type: 'remove', name: 'Garlic' }),
    { type: 'remove', name: 'Lemon' },
  )

  // Act
  const after = chipReducer(start, { type: 'remove-last' })
  const stillEmpty = chipReducer(empty, { type: 'remove-last' })

  // Assert
  expect(after.ingredients).toEqual(['Garlic'])
  expect(stillEmpty).toBe(empty)
})

test('suggestions leave out the ingredients that are in the field already', () => {
  // Arrange
  const ingredients = ['Garlic', 'basil']

  // Act
  const suggestions = suggestionsFor(ingredients)

  // Assert
  expect(suggestions).toEqual(['Salt', 'Pepper'])
})

test('the timer chip says it would start and runs nothing, and Share says why it is off for an empty list', () => {
  // Arrange
  const start = initialChipState()
  const empty = chipReducer(
    chipReducer(start, { type: 'remove', name: 'Garlic' }),
    { type: 'remove', name: 'Lemon' },
  )

  // Act
  const timer = chipReducer(start, { type: 'timer' })
  const shared = chipReducer(start, { type: 'share' })
  const sharedEmpty = chipReducer(empty, { type: 'share' })

  // Assert
  expect(timer.message).toBe(
    'A 10 minute timer would start now. Nothing runs here.',
  )
  expect(shared.message).toBe('The list of 2 would be shared. Nothing is sent.')
  expect(sharedEmpty.message).toBe(
    'Share is off until the list has an ingredient.',
  )
})
