import { expect, test } from 'vitest'

import {
  describeWord,
  initialRotationState,
  isRotating,
  joinWords,
  phaseOf,
  positionOf,
  rotationReducer,
  WORDS,
  wordAt,
  wordsOf,
} from './rotation-model.ts'
import type { RotationState } from './rotation-model.ts'

/** The state a reader who allows motion starts in. */
const START: RotationState = initialRotationState(false)

test('a reader who allows motion starts on the first word with the words rotating', () => {
  // Arrange
  const isReducedMotion = false

  // Act
  const state = initialRotationState(isReducedMotion)

  // Assert
  expect(state.index).toBe(0)
  expect(state.isPlaying).toBe(true)
  expect(phaseOf(state)).toBe('playing')
  expect(state.message).toBe('The word changes every 2.4 seconds.')
})

test('a reader who asked for less motion starts stopped on the first word and is told how to move it', () => {
  // Arrange
  const isReducedMotion = true

  // Act
  const state = initialRotationState(isReducedMotion)

  // Assert
  expect(state.index).toBe(0)
  expect(state.isPlaying).toBe(false)
  expect(phaseOf(state)).toBe('reduced-motion')
  expect(isRotating(state)).toBe(false)
  expect(state.message).toBe(
    'The system asks for less motion, so the first word waits. Use Next word and Previous word.',
  )
})

test('the list is five words, and one word when it is cut down', () => {
  // Arrange
  const cutDown: RotationState = { ...START, isSingle: true }

  // Act
  const all = wordsOf(START)
  const one = wordsOf(cutDown)

  // Assert
  expect(all).toEqual(['cleaners', 'florists', 'tutors', 'bakers', 'plumbers'])
  expect(one).toEqual(['cleaners'])
})

test('the phase is named Playing, Paused, Held by pointer, Held by focus, Single word or Reduced motion', () => {
  // Arrange
  const pointer: RotationState = { ...START, isPointerOn: true }
  const focus: RotationState = { ...START, isFocusInside: true }
  const paused: RotationState = { ...START, isPlaying: false }
  const single: RotationState = { ...START, isSingle: true }
  const reduced: RotationState = {
    ...START,
    isPlaying: false,
    isReducedMotion: true,
  }

  // Act
  const phases = [START, pointer, focus, paused, single, reduced].map(phaseOf)

  // Assert
  expect(phases).toEqual([
    'playing',
    'held-by-pointer',
    'held-by-focus',
    'paused',
    'single-word',
    'reduced-motion',
  ])
})

test('the keyboard hold is named before the pointer hold, and the reader pause before both', () => {
  // Arrange
  const both: RotationState = {
    ...START,
    isPointerOn: true,
    isFocusInside: true,
  }
  const pausedAndHeld: RotationState = { ...both, isPlaying: false }
  const singleAndHeld: RotationState = { ...both, isSingle: true }

  // Act
  const phases = [both, pausedAndHeld, singleAndHeld].map(phaseOf)

  // Assert
  expect(phases).toEqual(['held-by-focus', 'paused', 'single-word'])
})

test('the clock runs only while the words are playing: no hold, no pause, more than one word', () => {
  // Arrange
  const states: RotationState[] = [
    START,
    { ...START, isPointerOn: true },
    { ...START, isFocusInside: true },
    { ...START, isPlaying: false },
    { ...START, isSingle: true },
  ]

  // Act
  const running = states.map(isRotating)

  // Assert
  expect(running).toEqual([true, false, false, false, false])
})

test('a word is on show, just gone above, or waiting below, and the one before the current is the one that left', () => {
  // Arrange
  const current = 2

  // Act
  const positions = WORDS.map((_word, index) =>
    positionOf(index, current, WORDS.length),
  )

  // Assert
  expect(positions).toEqual([
    'waiting',
    'leaving',
    'current',
    'waiting',
    'waiting',
  ])
})

test('the first word is the one that left when the last one is on show, and a single word is always on show', () => {
  // Arrange
  const last = WORDS.length - 1

  // Act
  const first = positionOf(0, last, WORDS.length)
  const alone = positionOf(0, 0, 1)

  // Assert
  expect(first).toBe('waiting')
  expect(positionOf(last - 1, last, WORDS.length)).toBe('leaving')
  expect(alone).toBe('current')
})

test('a word is found by its index, and an index past the end gives an empty word', () => {
  // Arrange
  const pastTheEnd = 5

  // Act
  const third = wordAt(2)
  const none = wordAt(pastTheEnd)

  // Assert
  expect(third).toBe('tutors')
  expect(none).toBe('')
})

test('a word is described by its place in the list and its text', () => {
  // Arrange
  const index = 1

  // Act
  const sentence = describeWord(index, 5)

  // Assert
  expect(sentence).toBe('Word 2 of 5: florists.')
})

test('the words are written as one phrase for a screen reader, with an and before the last one', () => {
  // Arrange
  const three = ['cleaners', 'florists', 'tutors']

  // Act
  const phrase = joinWords(three)

  // Assert
  expect(phrase).toBe('cleaners, florists and tutors')
  expect(joinWords(['cleaners', 'florists'])).toBe('cleaners and florists')
  expect(joinWords(['cleaners'])).toBe('cleaners')
  expect(joinWords([])).toBe('')
})

test('the clock advances to the next word and wraps from the last to the first', () => {
  // Arrange
  const onLast: RotationState = { ...START, index: 4 }

  // Act
  const next = rotationReducer(START, { type: 'advance' })
  const wrapped = rotationReducer(onLast, { type: 'advance' })

  // Assert
  expect(next.index).toBe(1)
  expect(wrapped.index).toBe(0)
})

test('a stale clock tick changes nothing while the words are held or paused', () => {
  // Arrange
  const held: RotationState = { ...START, isPointerOn: true }
  const paused: RotationState = { ...START, isPlaying: false }

  // Act
  const afterHeld = rotationReducer(held, { type: 'advance' })
  const afterPaused = rotationReducer(paused, { type: 'advance' })

  // Assert
  expect(afterHeld).toBe(held)
  expect(afterPaused).toBe(paused)
})

test('Next word and Previous word step by hand, wrap round, and say which word is on show', () => {
  // Arrange
  const onFirst = START

  // Act
  const forward = rotationReducer(onFirst, { type: 'step', direction: 1 })
  const backward = rotationReducer(onFirst, { type: 'step', direction: -1 })

  // Assert
  expect(forward.index).toBe(1)
  expect(forward.message).toBe('Word 2 of 5: florists.')
  expect(backward.index).toBe(4)
  expect(backward.message).toBe('Word 5 of 5: plumbers.')
})

test('stepping does nothing when the list is one word', () => {
  // Arrange
  const single: RotationState = { ...START, isSingle: true }

  // Act
  const after = rotationReducer(single, { type: 'step', direction: 1 })

  // Assert
  expect(after).toBe(single)
})

test('Pause stops the words and says on which word, and Play starts them again', () => {
  // Arrange
  const onTutors: RotationState = { ...START, index: 2 }

  // Act
  const paused = rotationReducer(onTutors, { type: 'toggle-play' })
  const playing = rotationReducer(paused, { type: 'toggle-play' })

  // Assert
  expect(paused.isPlaying).toBe(false)
  expect(paused.message).toBe('Paused on tutors.')
  expect(playing.isPlaying).toBe(true)
  expect(playing.message).toBe('Playing. The word changes every 2.4 seconds.')
})

test('Play ends a hold of the keyboard focus, so that the words move while the focus stays on the button', () => {
  // Arrange
  const pausedWithFocus: RotationState = {
    ...START,
    isPlaying: false,
    isFocusInside: true,
  }

  // Act
  const after = rotationReducer(pausedWithFocus, { type: 'toggle-play' })

  // Assert
  expect(after.isFocusInside).toBe(false)
  expect(phaseOf(after)).toBe('playing')
})

test('Pause and Play do nothing when the list is one word', () => {
  // Arrange
  const single: RotationState = { ...START, isSingle: true }

  // Act
  const after = rotationReducer(single, { type: 'toggle-play' })

  // Assert
  expect(after).toBe(single)
})

test('the pointer arriving and leaving the headline holds and frees the words, and a repeat changes nothing', () => {
  // Arrange
  const on = rotationReducer(START, { type: 'pointer', isOn: true })

  // Act
  const repeated = rotationReducer(on, { type: 'pointer', isOn: true })
  const off = rotationReducer(on, { type: 'pointer', isOn: false })

  // Assert
  expect(phaseOf(on)).toBe('held-by-pointer')
  expect(repeated).toBe(on)
  expect(phaseOf(off)).toBe('playing')
})

test('the focus entering and leaving the block holds and frees the words, and a repeat changes nothing', () => {
  // Arrange
  const inside = rotationReducer(START, { type: 'focus', isInside: true })

  // Act
  const repeated = rotationReducer(inside, { type: 'focus', isInside: true })
  const outside = rotationReducer(inside, { type: 'focus', isInside: false })

  // Assert
  expect(phaseOf(inside)).toBe('held-by-focus')
  expect(repeated).toBe(inside)
  expect(phaseOf(outside)).toBe('playing')
})

test('cutting the list to one word returns to the first word and says nothing rotates, and restoring says five words', () => {
  // Arrange
  const onTutors: RotationState = { ...START, index: 2 }

  // Act
  const single = rotationReducer(onTutors, { type: 'single', isOn: true })
  const repeated = rotationReducer(single, { type: 'single', isOn: true })
  const restored = rotationReducer(single, { type: 'single', isOn: false })

  // Assert
  expect(single.index).toBe(0)
  expect(single.message).toBe('One word only: cleaners. Nothing rotates.')
  expect(repeated).toBe(single)
  expect(restored.message).toBe('Five words again.')
  expect(wordsOf(restored)).toHaveLength(5)
})

test('the system asking for less motion mid-session stops the words, and turning it off leaves the reader choice alone', () => {
  // Arrange
  const repeatedOff = rotationReducer(START, {
    type: 'reduced-motion',
    isOn: false,
  })

  // Act
  const reduced = rotationReducer(START, { type: 'reduced-motion', isOn: true })
  const restored = rotationReducer(reduced, {
    type: 'reduced-motion',
    isOn: false,
  })

  // Assert
  expect(repeatedOff).toBe(START)
  expect(reduced.isPlaying).toBe(false)
  expect(phaseOf(reduced)).toBe('reduced-motion')
  expect(restored.isPlaying).toBe(false)
  expect(phaseOf(restored)).toBe('paused')
})
