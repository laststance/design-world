import { expect, test } from 'vitest'

import {
  initialQuestionsState,
  positionLabel,
  problemWith,
  questionAt,
  questionCount,
  questionsReducer,
} from './questions-model.ts'
import type { QuestionsState } from './questions-model.ts'

/**
 * Makes a state on the given question with the answers typed so far, for a test that starts half way through.
 *
 * @param index - The question on screen.
 * @param answers - The answers typed so far.
 * @returns The state.
 */
function stateOn(
  index: number,
  answers: QuestionsState['answers'],
): QuestionsState {
  return { ...initialQuestionsState(), index, answers }
}

test('asks three questions, one on screen at a time, and the first is on screen at the start', () => {
  // Arrange
  const state = initialQuestionsState()

  // Act
  const total = questionCount()

  // Assert
  expect(total).toBe(3)
  expect(state.index).toBe(0)
  expect(questionAt(state.index).prompt).toBe('What should we call you?')
})

test('names the place of the reader in words that a screen reader can say', () => {
  // Arrange
  const index = 1

  // Act
  const label = positionLabel(index)

  // Assert
  expect(label).toBe('Question 2 of 3')
})

test('turns an empty answer to a required question away and lets an empty optional answer through', () => {
  // Arrange
  const required = questionAt(0)
  const optional = questionAt(2)

  // Act
  const requiredProblem = problemWith(required, '   ')
  const optionalProblem = problemWith(optional, '')

  // Assert
  expect(requiredProblem).toBe('Write an answer to go on.')
  expect(optionalProblem).toBeNull()
})

test('turns away an address with no domain and says what shape it needs', () => {
  // Arrange
  const emailQuestion = questionAt(1)

  // Act
  const withoutAt = problemWith(emailQuestion, 'mira.example.org')
  const withoutDot = problemWith(emailQuestion, 'mira@example')
  const fine = problemWith(emailQuestion, 'mira@example.org')

  // Assert
  expect(withoutAt).toBe(
    'That address needs an @ sign and a domain, such as you@example.org.',
  )
  expect(withoutDot).toBe(
    'That address needs an @ sign and a domain, such as you@example.org.',
  )
  expect(fine).toBeNull()
})

test('keeps a wrong answer on its question with the message, and does not ask for focus on another field', () => {
  // Arrange
  const state = stateOn(1, {
    name: 'Mira',
    email: 'mira.example.org',
    plan: '',
  })

  // Act
  const next = questionsReducer(state, { type: 'submit' })

  // Assert
  expect(next.index).toBe(1)
  expect(next.error).toBe(
    'That address needs an @ sign and a domain, such as you@example.org.',
  )
  expect(next.focusRequest).toBe(0)
})

test('moves to the next question on Enter with a right answer, asks for focus there and announces the question', () => {
  // Arrange
  const state = stateOn(0, { name: 'Mira', email: '', plan: '' })

  // Act
  const next = questionsReducer(state, { type: 'submit' })

  // Assert
  expect(next.index).toBe(1)
  expect(next.direction).toBe('forward')
  expect(next.focusRequest).toBe(1)
  expect(next.message).toBe(
    'Question 2 of 3. Where can we send your invitation?',
  )
})

test('sends the answers after the last question and finishes with the done message once the pretend server answers', () => {
  // Arrange
  const state = stateOn(2, {
    name: 'Mira',
    email: 'mira@example.org',
    plan: '',
  })

  // Act
  const sending = questionsReducer(state, { type: 'submit' })
  const done = questionsReducer(sending, { type: 'finish' })

  // Assert
  expect(sending.phase).toBe('sending')
  expect(done.phase).toBe('done')
  expect(done.message).toBe('Done. You are on the list.')
})

test('goes back with Previous without asking for a valid answer and keeps what was typed', () => {
  // Arrange
  const state = stateOn(1, { name: 'Mira', email: 'half-typed', plan: '' })

  // Act
  const back = questionsReducer(state, { type: 'previous' })

  // Assert
  expect(back.index).toBe(0)
  expect(back.direction).toBe('back')
  expect(back.answers.name).toBe('Mira')
  expect(back.answers.email).toBe('half-typed')
})

test('does nothing when Previous is pressed on the first question', () => {
  // Arrange
  const state = initialQuestionsState()

  // Act
  const next = questionsReducer(state, { type: 'previous' })

  // Assert
  expect(next).toBe(state)
})

test('writes a typed value into the answer of the question on screen and clears an old message', () => {
  // Arrange
  const state: QuestionsState = {
    ...stateOn(1, { name: 'Mira', email: '', plan: '' }),
    error: 'old message',
  }

  // Act
  const next = questionsReducer(state, { type: 'type', value: 'mira@' })

  // Assert
  expect(next.answers.email).toBe('mira@')
  expect(next.error).toBeNull()
})

test('takes no key while the answers are on their way, and starts again from the first question on restart', () => {
  // Arrange
  const sending: QuestionsState = {
    ...stateOn(2, { name: 'Mira', email: 'mira@example.org', plan: '' }),
    phase: 'sending',
  }

  // Act
  const ignored = questionsReducer(sending, { type: 'type', value: 'late' })
  const restarted = questionsReducer(sending, { type: 'restart' })

  // Assert
  expect(ignored).toBe(sending)
  expect(restarted.index).toBe(0)
  expect(restarted.answers.name).toBe('')
  expect(restarted.phase).toBe('asking')
})
