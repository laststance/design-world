import { expect, test } from 'vitest'

import {
  STYLES,
  initialPicker,
  labelOf,
  pickerReducer,
  styleOf,
  swatchesOf,
} from './style-model.ts'

test('the picker offers nine styles, and two of them share the name Chalk and Harbour but differ in palette', () => {
  // Arrange
  const labels = STYLES.map((style) => labelOf(style))

  // Act
  const chalk = labels.filter((label) => label.startsWith('Chalk'))
  const harbour = labels.filter((label) => label.startsWith('Harbour'))

  // Assert
  expect(STYLES).toHaveLength(9)
  expect(chalk).toEqual(['Chalk, Plain', 'Chalk, Rose'])
  expect(harbour).toEqual(['Harbour, Day', 'Harbour, Dusk'])
})

test('every style has a name that its words alone tell from the next, so that a card is never named twice the same', () => {
  // Arrange
  const labels = STYLES.map((style) => labelOf(style))

  // Act
  const distinct = new Set(labels)

  // Assert
  expect(distinct.size).toBe(9)
})

test('a style shows six swatches in the order ground, text, quiet text, accent, soft panels, lines', () => {
  // Arrange
  const style = styleOf('harbour-dusk')

  // Act
  const swatches = swatchesOf(style)

  // Assert
  expect(swatches).toEqual([
    '#0f1a22',
    '#e6f0f5',
    '#86a0ae',
    '#4fb4e2',
    '#1b2c38',
    '#2b4050',
  ])
})

test('an id that no style has falls back to the first style, so the page always wears one', () => {
  // Arrange
  const id = 'no-such-style'

  // Act
  const style = styleOf(id)

  // Assert
  expect(style.id).toBe('chalk-plain')
})

test('choosing a card changes only the draft, and Use this style makes it the page style and shuts the dialog', () => {
  // Arrange
  const open = initialPicker(true)

  // Act
  const picked = pickerReducer(open, { type: 'pick', id: 'marsh-sage' })
  const applied = pickerReducer(picked, { type: 'apply' })

  // Assert
  expect(picked.appliedId).toBe('harbour-day')
  expect(picked.draftId).toBe('marsh-sage')
  expect(applied).toEqual({
    appliedId: 'marsh-sage',
    draftId: 'marsh-sage',
    isOpen: false,
  })
})

test('Cancel forgets the choice, and the next opening shows the style in force chosen', () => {
  // Arrange
  const picked = pickerReducer(initialPicker(true), {
    type: 'pick',
    id: 'embers-night',
  })

  // Act
  const cancelled = pickerReducer(picked, { type: 'cancel' })
  const reopened = pickerReducer(cancelled, { type: 'open' })

  // Assert
  expect(cancelled.draftId).toBe('harbour-day')
  expect(cancelled.isOpen).toBe(false)
  expect(reopened).toEqual({
    appliedId: 'harbour-day',
    draftId: 'harbour-day',
    isOpen: true,
  })
})
