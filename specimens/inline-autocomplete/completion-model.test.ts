import { expect, test } from 'vitest'

import {
  candidatesOf,
  changeEvent,
  completionReducer,
  initialCompletion,
  keyEvent,
  viewOf,
  windowStart,
  wordAtEnd,
  wordStartOffset,
} from './completion-model.ts'

test('the word being typed is whatever follows the last space, and nothing after a space', () => {
  // Arrange
  const midSentence = 'Bring the pl'
  const afterSpace = 'Bring the '

  // Act
  const midWord = wordAtEnd(midSentence)
  const nextWord = wordAtEnd(afterSpace)

  // Assert
  expect(midWord).toBe('pl')
  expect(nextWord).toBe('')
})

test('one letter lists every word that begins with it, in the made-up ranking, sixteen for a', () => {
  // Arrange
  const typedLetter = 'a'

  // Act
  const candidates = candidatesOf(typedLetter)

  // Assert
  expect(candidates).toHaveLength(16)
  expect(candidates.slice(0, 4)).toEqual(['a', 'and', 'are', 'also'])
})

test('a word that is already whole and has no longer word after it offers no list', () => {
  // Arrange
  const wholeWord = 'almost'

  // Act
  const candidates = candidatesOf(wholeWord)

  // Assert
  expect(candidates).toEqual([])
})

test('typing a letter guesses the best-ranked longer word and selects only its remainder', () => {
  // Arrange
  const start = initialCompletion('')

  // Act
  const view = viewOf(
    completionReducer(start, { type: 'insert', text: 'Bring the pl' }),
  )

  // Assert
  expect(view.value).toBe('Bring the plan')
  expect(view.selectionStart).toBe(12)
  expect(view.selectionEnd).toBe(14)
  expect(view.candidates).toEqual(['plan', 'please'])
})

test('the next letter typed over the selected remainder narrows the list and makes a new guess', () => {
  // Arrange
  const withGuess = initialCompletion('Bring the pl')

  // Act
  const view = viewOf(
    completionReducer(withGuess, { type: 'insert', text: 'Bring the ple' }),
  )

  // Assert
  expect(view.value).toBe('Bring the please')
  expect(view.candidates).toEqual(['please'])
  expect(view.selectionStart).toBe(13)
})

test('Down moves the highlight and the guess in the text follows it, and wraps from the last row to the first', () => {
  // Arrange
  const typed = initialCompletion('Bring the pl')

  // Act
  const once = completionReducer(typed, { type: 'move', step: 1 })
  const twice = completionReducer(once, { type: 'move', step: 1 })

  // Assert
  expect(viewOf(once).value).toBe('Bring the please')
  expect(viewOf(once).choice).toBe(1)
  expect(viewOf(twice).value).toBe('Bring the plan')
  expect(viewOf(twice).choice).toBe(0)
})

test('Up from a list with no highlighted row lands on the last row', () => {
  // Arrange
  const afterErase = completionReducer(initialCompletion('Bring the pl'), {
    type: 'erase',
    text: 'Bring the p',
  })

  // Act
  const view = viewOf(completionReducer(afterErase, { type: 'move', step: -1 }))

  // Assert
  expect(view.choice).toBe(2)
  expect(view.value).toBe('Bring the please')
})

test('erasing keeps the list open but makes no guess, so Backspace deletes what the reader sees', () => {
  // Arrange
  const typed = initialCompletion('Bring the pl')

  // Act
  const view = viewOf(
    completionReducer(typed, { type: 'erase', text: 'Bring the p' }),
  )

  // Assert
  expect(view.value).toBe('Bring the p')
  expect(view.choice).toBeNull()
  expect(view.candidates).toEqual(['plan', 'pick', 'please'])
})

test('accepting turns the guess into typed text, shuts the list and leaves nothing selected', () => {
  // Arrange
  const typed = initialCompletion('Bring the pl')

  // Act
  const view = viewOf(completionReducer(typed, { type: 'accept' }))

  // Assert
  expect(view.value).toBe('Bring the plan')
  expect(view.candidates).toEqual([])
  expect(view.selectionStart).toBe(14)
  expect(view.selectionEnd).toBe(14)
})

test('Escape drops the guess and shuts the list, leaving only what was typed', () => {
  // Arrange
  const typed = initialCompletion('Bring the pl')

  // Act
  const view = viewOf(completionReducer(typed, { type: 'drop' }))

  // Assert
  expect(view.value).toBe('Bring the pl')
  expect(view.candidates).toEqual([])
  expect(view.choice).toBeNull()
})

test('picking a row takes that word, not the guess', () => {
  // Arrange
  const typed = initialCompletion('Bring the pl')

  // Act
  const view = viewOf(completionReducer(typed, { type: 'pick', index: 1 }))

  // Assert
  expect(view.value).toBe('Bring the please')
  expect(view.candidates).toEqual([])
})

test('a word with no candidate shows the typed text alone and no list', () => {
  // Arrange
  const typed = initialCompletion('')

  // Act
  const view = viewOf(completionReducer(typed, { type: 'insert', text: 'zq' }))

  // Assert
  expect(view.value).toBe('zq')
  expect(view.candidates).toEqual([])
  expect(view.choice).toBeNull()
})

test('an edit away from the end of the text shuts the list without a guess', () => {
  // Arrange
  const typed = initialCompletion('Bring the pl')

  // Act
  const view = viewOf(
    completionReducer(typed, { type: 'edit-inside', text: 'Bring he pl' }),
  )

  // Assert
  expect(view.value).toBe('Bring he pl')
  expect(view.candidates).toEqual([])
})

test('a long list shows a window of eight rows that keeps the highlighted row in sight and stops at both ends', () => {
  // Arrange
  const total = 16

  // Act
  const atTop = windowStart(total, 1)
  const inMiddle = windowStart(total, 10)
  const atEnd = windowStart(total, 15)
  const withoutChoice = windowStart(total, null)

  // Assert
  expect(atTop).toBe(0)
  expect(inMiddle).toBe(7)
  expect(atEnd).toBe(8)
  expect(withoutChoice).toBe(0)
})

test('Down on a list that Escape shut opens it again at the first row', () => {
  // Arrange
  const dropped = completionReducer(initialCompletion('Bring the pl'), {
    type: 'drop',
  })

  // Act
  const view = viewOf(completionReducer(dropped, { type: 'move', step: 1 }))

  // Assert
  expect(view.candidates).toEqual(['plan', 'please'])
  expect(view.choice).toBe(0)
  expect(view.value).toBe('Bring the plan')
})

test('the list hangs under the start of the word being typed, counted in letters of the field', () => {
  // Arrange
  const typedLength = 18
  const wordLength = 1

  // Act
  const offset = wordStartOffset(typedLength, wordLength)

  // Assert
  expect(offset).toBe(166)
})

test('a letter typed at the end is an insert, an erase is an erase and an edit inside the line shuts the list', () => {
  // Arrange
  const text = 'Bring the pl'

  // Act
  const typedAtEnd = changeEvent('insertText', text, true)
  const erased = changeEvent('deleteContentBackward', text, true)
  const editedInside = changeEvent('insertText', text, false)

  // Assert
  expect(typedAtEnd).toEqual({ type: 'insert', text: 'Bring the pl' })
  expect(erased).toEqual({ type: 'erase', text: 'Bring the pl' })
  expect(editedInside).toEqual({ type: 'edit-inside', text: 'Bring the pl' })
})

test('Enter, Right and End take the guess, and Escape is the field only while a list is open', () => {
  // Arrange
  const withList = viewOf(initialCompletion('Bring the pl'))
  const withoutList = viewOf(initialCompletion('Bring the '))

  // Act
  const enter = keyEvent('Enter', withList)
  const right = keyEvent('ArrowRight', withList)
  const escapeWithList = keyEvent('Escape', withList)
  const escapeWithoutList = keyEvent('Escape', withoutList)
  const enterWithoutGuess = keyEvent('Enter', withoutList)

  // Assert
  expect(enter).toEqual({ type: 'accept' })
  expect(right).toEqual({ type: 'accept' })
  expect(escapeWithList).toEqual({ type: 'drop' })
  expect(escapeWithoutList).toBeNull()
  expect(enterWithoutGuess).toBeNull()
})

test('never offers a candidate or writes a guess past the field character limit, and marks the view at the limit when full', () => {
  // Arrange
  const start = initialCompletion('Bring the cards, and ', 30)

  // Act
  const afterW = viewOf(
    completionReducer(start, {
      type: 'insert',
      text: 'Bring the cards, and w',
    }),
  )
  const nearLimit = viewOf(
    completionReducer(start, {
      type: 'insert',
      text: 'Bring the cards, and when to',
    }),
  )
  const atLimit = viewOf(
    completionReducer(start, {
      type: 'insert',
      text: 'Bring the cards, and when to g',
    }),
  )

  // Assert
  expect(afterW.value).toBe('Bring the cards, and we')
  expect(afterW.value.length).toBeLessThanOrEqual(30)
  expect(afterW.candidates).toEqual(['we', 'with', 'when', 'will', 'write'])
  expect(afterW.isAtLimit).toBe(false)
  expect(nearLimit.value).toBe('Bring the cards, and when to')
  expect(nearLimit.candidates).toEqual([])
  expect(atLimit.value).toBe('Bring the cards, and when to g')
  expect(atLimit.value.length).toBe(30)
  expect(atLimit.candidates).toEqual([])
  expect(atLimit.isAtLimit).toBe(true)
})
