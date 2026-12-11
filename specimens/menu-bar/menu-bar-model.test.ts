import { expect, test } from 'vitest'

import {
  everyMessage,
  initialMenuBarState,
  isTextSize,
  labelOfTextSize,
  menuBarReducer,
  textClassOf,
} from './menu-bar-model.ts'

test('the window starts with the ruler hidden, medium text and the first message', () => {
  // Arrange
  const expected = {
    showRuler: false,
    textSize: 'medium',
    message: 'Nothing chosen yet.',
  }

  // Act
  const state = initialMenuBarState()

  // Assert
  expect(state).toEqual(expected)
})

test('choosing an item that acts says the menu closed and changes no setting', () => {
  // Arrange
  const state = initialMenuBarState()

  // Act
  const next = menuBarReducer(state, { type: 'choose', label: 'Save' })

  // Assert
  expect(next).toEqual({
    showRuler: false,
    textSize: 'medium',
    message: 'Chose Save. The menu closed.',
  })
})

test('ticking the ruler shows it and says the menu stayed open', () => {
  // Arrange
  const state = initialMenuBarState()

  // Act
  const next = menuBarReducer(state, { type: 'ruler', checked: true })

  // Assert
  expect(next.showRuler).toBe(true)
  expect(next.message).toBe('The ruler is shown. The menu stayed open.')
})

test('unticking the ruler hides it again', () => {
  // Arrange
  const state = menuBarReducer(initialMenuBarState(), {
    type: 'ruler',
    checked: true,
  })

  // Act
  const next = menuBarReducer(state, { type: 'ruler', checked: false })

  // Assert
  expect(next.showRuler).toBe(false)
  expect(next.message).toBe('The ruler is hidden. The menu stayed open.')
})

test('choosing a text size changes the size and says the menu stayed open', () => {
  // Arrange
  const state = initialMenuBarState()

  // Act
  const next = menuBarReducer(state, { type: 'size', textSize: 'large' })

  // Assert
  expect(next.textSize).toBe('large')
  expect(next.message).toBe('The text is large. The menu stayed open.')
})

test('only small, medium and large are text sizes', () => {
  // Arrange
  const candidates = ['small', 'medium', 'large', 'huge', 3, undefined]

  // Act
  const results = candidates.map(isTextSize)

  // Assert
  expect(results).toEqual([true, true, true, false, false, false])
})

test('each text size has its words and its Tailwind class', () => {
  // Arrange
  const sizes = ['small', 'medium', 'large'] as const

  // Act
  const labels = sizes.map(labelOfTextSize)
  const classes = sizes.map(textClassOf)

  // Assert
  expect(labels).toEqual(['Small', 'Medium', 'Large'])
  expect(classes).toEqual(['text-sm', 'text-base', 'text-xl'])
})

test('the status line keeps the room of every sentence a choice can write, the first one first', () => {
  // Arrange
  const expected = [
    'Nothing chosen yet.',
    'Chose New note. The menu closed.',
    'Chose Save. The menu closed.',
    'Chose Close note. The menu closed.',
    'Chose Undo. The menu closed.',
    'Chose Redo. The menu closed.',
    'Chose Cut. The menu closed.',
    'Chose Copy. The menu closed.',
    'Chose Paste. The menu closed.',
    'The ruler is shown. The menu stayed open.',
    'The ruler is hidden. The menu stayed open.',
    'The text is small. The menu stayed open.',
    'The text is medium. The menu stayed open.',
    'The text is large. The menu stayed open.',
  ]

  // Act
  const sentences = everyMessage()

  // Assert
  expect(sentences).toEqual(expected)
})
