import { expect, test } from 'vitest'

import {
  activeCategoryOf,
  categoryReducer,
  entriesIn,
  highlightAfter,
  initialCategoryState,
  nameProblemOf,
  optionsOf,
} from './category-model.ts'
import type { CategoryAction, CategoryState } from './category-model.ts'

/**
 * Runs a list of actions over the starting state.
 *
 * @param actions - What the reader does, in order.
 * @returns The state after the last action.
 */
function after(...actions: readonly CategoryAction[]): CategoryState {
  return actions.reduce(categoryReducer, initialCategoryState())
}

test('a name that matches nothing is offered as a Create row after the matching categories', () => {
  // Arrange
  const categories = initialCategoryState().categories

  // Act
  const options = optionsOf(categories, 'Health')

  // Assert
  expect(options).toEqual([{ kind: 'create', name: 'Health' }])
})

test('the Create row is offered beside categories that match, so that a short name does not block a longer one', () => {
  // Arrange
  const categories = initialCategoryState().categories

  // Act
  const options = optionsOf(categories, 'Err')

  // Assert
  expect(options.map((option) => option.kind)).toEqual(['category', 'create'])
})

test('no Create row is offered for a name that exists, whatever its case, or for words that are empty or too long', () => {
  // Arrange
  const categories = initialCategoryState().categories

  // Act
  const existing = optionsOf(categories, 'studio')
  const empty = optionsOf(categories, '   ')
  const tooLong = optionsOf(categories, 'x'.repeat(31))

  // Assert
  expect(existing.map((option) => option.kind)).toEqual(['category'])
  expect(empty).toHaveLength(3)
  expect(tooLong).toEqual([])
})

test('a name is refused when it is empty, over 30 characters or another category’s, and the refusal says why', () => {
  // Arrange
  const categories = initialCategoryState().categories

  // Act
  const results = [
    nameProblemOf(categories, '  ', null),
    nameProblemOf(categories, 'x'.repeat(31), null),
    nameProblemOf(categories, 'GENERAL', null),
    nameProblemOf(categories, 'General', 'cat-1'),
    nameProblemOf(categories, 'Health', null),
  ]

  // Assert
  expect(results).toEqual([
    'Type a name first.',
    'A name has at most 30 characters.',
    'A category named “General” already exists.',
    null,
    null,
  ])
})

test('the arrow keys move the highlight and wrap round, and Home and End go to the ends', () => {
  // Arrange
  const count = 3

  // Act
  const results = [
    highlightAfter('ArrowDown', count, 2),
    highlightAfter('ArrowUp', count, 0),
    highlightAfter('Home', count, 2),
    highlightAfter('End', count, 0),
    highlightAfter('q', count, 0),
    highlightAfter('ArrowDown', 0, 0),
  ]

  // Assert
  expect(results).toEqual([0, 2, 0, 2, null, null])
})

test('creating a category adds it, makes it active and says so, and a refused name changes nothing', () => {
  // Arrange
  const created = after({ type: 'create', name: '  Health ' })

  // Act
  const refused = categoryReducer(created, { type: 'create', name: 'health' })

  // Assert
  expect(created.categories.map((category) => category.name)).toEqual([
    'General',
    'Studio',
    'Errands',
    'Health',
  ])
  expect(activeCategoryOf(created).name).toBe('Health')
  expect(created.message).toBe('Created “Health” and switched to it.')
  expect(refused.categories).toHaveLength(4)
  expect(refused.message).toBe('A category named “Health” already exists.')
})

test('renaming keeps the category’s entries, takes its new colour and refuses another category’s name', () => {
  // Arrange
  const renamed = after({
    type: 'edit',
    id: 'cat-2',
    name: 'Workshop',
    color: 'green',
  })

  // Act
  const refused = categoryReducer(renamed, {
    type: 'edit',
    id: 'cat-3',
    name: 'general',
    color: 'pink',
  })

  // Assert
  expect(renamed.categories[1]).toEqual({
    id: 'cat-2',
    name: 'Workshop',
    color: 'green',
    count: 3,
    isDefault: false,
  })
  expect(renamed.message).toBe('Saved Workshop.')
  expect(refused.categories[2]?.name).toBe('Errands')
})

test('deleting a category moves its entries to the default and makes the default active when the deleted one was', () => {
  // Arrange
  const state = after({ type: 'delete', id: 'cat-2' })

  // Act
  const general = state.categories.find((category) => category.isDefault)

  // Assert
  expect(state.categories).toHaveLength(2)
  expect(general?.count).toBe(10)
  expect(state.activeId).toBe('cat-1')
  expect(state.message).toBe('Studio removed. Its 3 entries moved to General.')
})

test('the default category cannot be deleted, and neither can one that is not there', () => {
  // Arrange
  const start = initialCategoryState()

  // Act
  const defaultKept = categoryReducer(start, { type: 'delete', id: 'cat-1' })
  const unknown = categoryReducer(start, { type: 'delete', id: 'cat-99' })

  // Assert
  expect(defaultKept.categories).toHaveLength(3)
  expect(defaultKept.message).toBe('The default category cannot be deleted.')
  expect(unknown.categories).toHaveLength(3)
})

test('choosing a category makes it active, and an entry goes to the active category', () => {
  // Arrange
  const state = after(
    { type: 'select', id: 'cat-3' },
    { type: 'addEntry' },
    { type: 'addEntry' },
  )

  // Act
  const errands = activeCategoryOf(state)

  // Assert
  expect(errands.name).toBe('Errands')
  expect(errands.count).toBe(2)
  expect(state.message).toBe('Added an entry to Errands.')
})

test('choosing a category that is not in the list changes nothing', () => {
  // Arrange
  const start = initialCategoryState()

  // Act
  const state = categoryReducer(start, { type: 'select', id: 'cat-99' })

  // Assert
  expect(state).toEqual(start)
})

test('Reset brings the sample categories back, and counts are written with their noun', () => {
  // Arrange
  const changed = after({ type: 'create', name: 'Health' })

  // Act
  const reset = categoryReducer(changed, { type: 'reset' })

  // Assert
  expect(reset.categories).toHaveLength(3)
  expect(reset.message).toBe('The sample categories are back.')
  expect([1, 3].map(entriesIn)).toEqual(['1 entry', '3 entries'])
})
