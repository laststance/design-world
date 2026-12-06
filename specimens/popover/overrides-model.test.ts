import { expect, test } from 'vitest'

import {
  canShare,
  countSentence,
  hasChanges,
  initialOverrides,
  overrideOf,
  overridesReducer,
  visibleFlags,
} from './overrides-model.ts'

test('opens with every flag listed, nothing overridden, Apply and Share both without anything to do', () => {
  // Arrange
  const state = initialOverrides()

  // Act
  const names = visibleFlags(state).map((flag) => flag.name)

  // Assert
  expect(names).toEqual([
    'new-sidebar',
    'faster-search',
    'compact-rows',
    'export-csv',
  ])
  expect(hasChanges(state)).toBe(false)
  expect(canShare(state)).toBe(false)
})

test('typing filters the rows live, whatever the case, and the count sentence follows', () => {
  // Arrange
  const state = initialOverrides()

  // Act
  const typed = overridesReducer(state, { type: 'search', query: 'SEARCH' })

  // Assert
  expect(visibleFlags(typed).map((flag) => flag.name)).toEqual([
    'faster-search',
  ])
  expect(countSentence(typed)).toBe('1 of 4 flags on main.')
})

test('the filter keeps the drafts, or the recently created flags, or the overridden ones', () => {
  // Arrange
  const withOne = overridesReducer(initialOverrides(), {
    type: 'toggle',
    name: 'compact-rows',
  })

  // Act
  const drafts = visibleFlags(
    overridesReducer(withOne, { type: 'filter', filter: 'draft' }),
  ).map((flag) => flag.name)
  const recent = visibleFlags(
    overridesReducer(withOne, { type: 'filter', filter: 'recent' }),
  ).map((flag) => flag.name)
  const overridden = visibleFlags(
    overridesReducer(withOne, { type: 'filter', filter: 'overridden' }),
  ).map((flag) => flag.name)

  // Assert
  expect(drafts).toEqual(['new-sidebar', 'export-csv'])
  expect(recent).toEqual(['faster-search'])
  expect(overridden).toEqual(['compact-rows'])
})

test('choosing an override turns the dashed button solid and enables Apply, and a second press takes it back', () => {
  // Arrange
  const state = initialOverrides()

  // Act
  const chosen = overridesReducer(state, {
    type: 'toggle',
    name: 'new-sidebar',
  })
  const taken = overridesReducer(chosen, {
    type: 'toggle',
    name: 'new-sidebar',
  })

  // Assert
  expect(overrideOf(chosen, 'new-sidebar')).toBe('pending')
  expect(hasChanges(chosen)).toBe(true)
  expect(overrideOf(taken, 'new-sidebar')).toBe('none')
  expect(hasChanges(taken)).toBe(false)
})

test('Apply makes the chosen overrides real, disables itself again and enables Share, saying how many and how', () => {
  // Arrange
  const chosen = overridesReducer(initialOverrides(), {
    type: 'toggle',
    name: 'new-sidebar',
  })

  // Act
  const applied = overridesReducer(chosen, { type: 'apply', mode: 'reload' })

  // Assert
  expect(overrideOf(applied, 'new-sidebar')).toBe('applied')
  expect(hasChanges(applied)).toBe(false)
  expect(canShare(applied)).toBe(true)
  expect(applied.note).toBe(
    'Applied 1 override on main, and the page reloaded.',
  )
})

test('Apply with nothing chosen says so in words and changes nothing else', () => {
  // Arrange
  const state = initialOverrides()

  // Act
  const after = overridesReducer(state, { type: 'apply', mode: 'tab' })

  // Assert
  expect(after.note).toBe(
    'Nothing to apply yet. Set an override on a flag first.',
  )
  expect(canShare(after)).toBe(false)
})

test('Share says so in words while nothing is applied, and names the scope once something is', () => {
  // Arrange
  const empty = initialOverrides()
  const applied = overridesReducer(
    overridesReducer(empty, { type: 'toggle', name: 'export-csv' }),
    { type: 'apply', mode: 'tab' },
  )

  // Act
  const before = overridesReducer(empty, { type: 'share' })
  const after = overridesReducer(applied, { type: 'share' })

  // Assert
  expect(before.note).toBe('Nothing to share yet. Apply an override first.')
  expect(after.note).toBe(
    'A link to the overrides on main is ready. A specimen copies nothing.',
  )
})

test('each scope keeps its own overrides, so switching the scope shows none of the other scope', () => {
  // Arrange
  const chosenOnMain = overridesReducer(initialOverrides(), {
    type: 'toggle',
    name: 'new-sidebar',
  })

  // Act
  const onStaging = overridesReducer(chosenOnMain, {
    type: 'scope',
    scope: 'staging',
  })
  const backOnMain = overridesReducer(onStaging, {
    type: 'scope',
    scope: 'main',
  })

  // Assert
  expect(overrideOf(onStaging, 'new-sidebar')).toBe('none')
  expect(overrideOf(backOnMain, 'new-sidebar')).toBe('pending')
})

test('the eye button pauses the applied overrides and a second press turns them on again', () => {
  // Arrange
  const state = initialOverrides()

  // Act
  const paused = overridesReducer(state, { type: 'pause' })
  const resumed = overridesReducer(paused, { type: 'pause' })

  // Assert
  expect(paused.isPaused).toBe(true)
  expect(paused.note).toBe(
    'Overrides are paused. The product shows its own values.',
  )
  expect(resumed.isPaused).toBe(false)
  expect(resumed.note).toBe('Overrides are on again.')
})
