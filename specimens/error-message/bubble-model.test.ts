import { expect, test } from 'vitest'

import {
  bubbleReducer,
  initialBubbleState,
  problemWords,
  reservedProblemWords,
  spokenWords,
} from './bubble-model.ts'

/** What the browser's check finds in a value that is not empty and has the wrong shape. */
const WRONG_SHAPE = { valueMissing: false, typeMismatch: true }

/** What the browser's check finds in a value it accepts. */
const NOTHING_WRONG = { valueMissing: false, typeMismatch: false }

test('asks for an address when the box is empty, whatever else the browser found', () => {
  // Arrange
  const flags = { valueMissing: true, typeMismatch: false }

  // Act
  const words = problemWords('', flags)

  // Assert
  expect(words).toBe('Enter your email address.')
})

test('names the missing @ and quotes what the reader typed, as the browser does in its own words', () => {
  // Arrange
  const value = 'alder.brindle'

  // Act
  const words = problemWords(value, WRONG_SHAPE)

  // Assert
  expect(words).toBe('Include an @ in the address. "alder.brindle" has none.')
})

test('says which side of the @ is missing, and gives the general shape for any other wrong value', () => {
  // Arrange
  const values = ['alder@', '@example.com', 'alder@@example.com']

  // Act
  const words = values.map((value) => problemWords(value, WRONG_SHAPE))

  // Assert
  expect(words).toEqual([
    'Add the part after the @.',
    'Add the part before the @.',
    'Enter an address like name@example.com.',
  ])
})

test('says nothing for an address the browser accepts', () => {
  // Arrange
  const value = 'alder@example.com'

  // Act
  const words = problemWords(value, NOTHING_WRONG)

  // Assert
  expect(words).toBe('')
})

test("starts the page's line when the browser refuses the send, and follows the typing after it", () => {
  // Arrange
  const refused = bubbleReducer(initialBubbleState(), {
    type: 'rejected',
    value: 'alder.brindle',
    flags: WRONG_SHAPE,
  })

  // Act
  const typedOn = bubbleReducer(refused, {
    type: 'changed',
    value: 'alder@',
    flags: WRONG_SHAPE,
  })

  // Assert
  expect(refused.phase).toBe('rejected')
  expect(refused.problem).toBe(
    'Include an @ in the address. "alder.brindle" has none.',
  )
  expect(typedOn.phase).toBe('rejected')
  expect(typedOn.problem).toBe('Add the part after the @.')
})

test('says the value is fixed once a refused value becomes valid, and starts over at the next key', () => {
  // Arrange
  const refused = bubbleReducer(initialBubbleState(), {
    type: 'rejected',
    value: 'alder.brindle',
    flags: WRONG_SHAPE,
  })

  // Act
  const fixed = bubbleReducer(refused, {
    type: 'changed',
    value: 'alder@example.com',
    flags: NOTHING_WRONG,
  })
  const typedAgain = bubbleReducer(fixed, {
    type: 'changed',
    value: 'alder@example.co',
    flags: NOTHING_WRONG,
  })

  // Assert
  expect(fixed.phase).toBe('fixed')
  expect(fixed.problem).toBe('')
  expect(typedAgain.phase).toBe('fresh')
})

test('says nothing while the reader types before any send was refused', () => {
  // Arrange
  const start = initialBubbleState()

  // Act
  const typed = bubbleReducer(start, {
    type: 'changed',
    value: 'alder',
    flags: WRONG_SHAPE,
  })

  // Assert
  expect(typed.phase).toBe('fresh')
  expect(typed.problem).toBe('')
})

test('ends the form when the browser accepts the send', () => {
  // Arrange
  const start = bubbleReducer(initialBubbleState(), {
    type: 'changed',
    value: 'alder@example.com',
    flags: NOTHING_WRONG,
  })

  // Act
  const sent = bubbleReducer(start, { type: 'sent' })

  // Assert
  expect(sent.phase).toBe('done')
  expect(spokenWords(sent.phase)).toBe('Signed in. Nothing leaves this page.')
})

test('speaks only where the form is fixed or sent, since the browser announces its own bubble', () => {
  // Arrange
  const phases = ['fresh', 'rejected', 'fixed', 'done'] as const

  // Act
  const spoken = phases.map((phase) => spokenWords(phase))

  // Assert
  expect(spoken).toEqual([
    '',
    '',
    'The address looks right.',
    'Signed in. Nothing leaves this page.',
  ])
})

test('the room of the page line is kept for the five sentences it can say about an address', () => {
  // Arrange
  const typed = 'alder.brindle'

  // Act
  const sentences = reservedProblemWords(typed)

  // Assert
  expect(sentences).toEqual([
    'Enter your email address.',
    'Include an @ in the address. "alder.brindle" has none.',
    'Add the part after the @.',
    'Add the part before the @.',
    'Enter an address like name@example.com.',
  ])
})
