import { expect, test } from 'vitest'

import { chordOfEvent } from './chord.ts'

test('Alt with the F key is the letter f with the modifier, even when a Mac turns the character into a sign', () => {
  // Arrange
  const event = {
    code: 'KeyF',
    key: 'ƒ',
    altKey: true,
    ctrlKey: false,
    metaKey: false,
  }

  // Act
  const chord = chordOfEvent(event)

  // Assert
  expect(chord).toEqual({ letter: 'f', hasModifier: true })
})

test('a letter pressed alone is the letter without the modifier', () => {
  // Arrange
  const event = {
    code: 'KeyC',
    key: 'c',
    altKey: false,
    ctrlKey: false,
    metaKey: false,
  }

  // Act
  const chord = chordOfEvent(event)

  // Assert
  expect(chord).toEqual({ letter: 'c', hasModifier: false })
})

test('an upper case letter from Shift reads as the same lower case letter', () => {
  // Arrange
  const event = {
    code: '',
    key: 'P',
    altKey: false,
    ctrlKey: false,
    metaKey: false,
  }

  // Act
  const chord = chordOfEvent(event)

  // Assert
  expect(chord).toEqual({ letter: 'p', hasModifier: false })
})

test('Control with a letter is left to the browser and gives no chord', () => {
  // Arrange
  const event = {
    code: 'KeyS',
    key: 's',
    altKey: false,
    ctrlKey: true,
    metaKey: false,
  }

  // Act
  const chord = chordOfEvent(event)

  // Assert
  expect(chord).toBeNull()
})

test('Command with a letter is left to the system and gives no chord', () => {
  // Arrange
  const event = {
    code: 'KeyW',
    key: 'w',
    altKey: false,
    ctrlKey: false,
    metaKey: true,
  }

  // Act
  const chord = chordOfEvent(event)

  // Assert
  expect(chord).toBeNull()
})

test('a key that is not a letter gives no chord', () => {
  // Arrange
  const events = [
    { code: 'Digit4', key: '4', altKey: true, ctrlKey: false, metaKey: false },
    { code: 'Tab', key: 'Tab', altKey: false, ctrlKey: false, metaKey: false },
    {
      code: 'AltLeft',
      key: 'Alt',
      altKey: true,
      ctrlKey: false,
      metaKey: false,
    },
  ]

  // Act
  const chords = events.map(chordOfEvent)

  // Assert
  expect(chords).toEqual([null, null, null])
})
