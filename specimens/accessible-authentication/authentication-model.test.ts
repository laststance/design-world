import { expect, test } from 'vitest'

import {
  authenticationReducer,
  currentCodeOf,
  initialAuthState,
  outcomeNoteOf,
  outcomeOfSubmit,
  pasteNoteOf,
  pasteNotesOf,
  phaseOf,
  sampleOf,
  toneOf,
} from './authentication-model.ts'
import type { AuthAction, AuthState } from './authentication-model.ts'

/**
 * Applies actions one after the other, as the specimen's reducer receives them.
 *
 * @param actions - The actions, in order.
 * @returns The state after the last action.
 */
function run(actions: readonly AuthAction[]): AuthState {
  return actions.reduce(authenticationReducer, initialAuthState())
}

test('every form starts empty, not signed in, with the first code on the device', () => {
  // Arrange
  const state = initialAuthState()

  // Act
  const phases = [
    phaseOf(state, 'blocked'),
    phaseOf(state, 'allowed'),
    phaseOf(state, 'code'),
  ]

  // Assert
  expect(phases).toEqual(['empty', 'empty', 'empty'])
  expect(currentCodeOf(state)).toBe('482913')
})

test('a field that has had no paste invites one', () => {
  // Arrange
  const result = undefined

  // Act
  const note = pasteNoteOf('allowed-password', result)

  // Assert
  expect(note).toBe(
    'No paste tried yet. Press Ctrl+V or Command+V in the field, or use the button.',
  )
})

test('the code field keeps the room of every sentence a sample paste can make it say', () => {
  // Arrange
  const sample = '482913'

  // Act
  const notes = pasteNotesOf('code-code', sample)

  // Assert
  expect(notes).toEqual([
    'No paste tried yet. Press Ctrl+V or Command+V in the field, or use the button.',
    'Paste accepted: The clipboard held no text, so nothing arrived. The whole code goes into one field, so a pasted code, or the one a phone offers, arrives in one piece.',
    'Paste accepted: 6 characters arrived in one piece. The whole code goes into one field, so a pasted code, or the one a phone offers, arrives in one piece.',
  ])
})

test('a field that blocks paste keeps the room of its one verdict beside the invitation', () => {
  // Arrange
  const sample = '16'

  // Act
  const notes = pasteNotesOf('blocked-puzzle', sample)

  // Assert
  expect(notes).toEqual([
    'No paste tried yet. Press Ctrl+V or Command+V in the field, or use the button.',
    'Paste blocked: this field cancels the paste too, so the answer has to be worked out and typed by hand.',
  ])
})

test('pasting into the blocked password field is blocked, nothing is inserted, and the reason says what it costs', () => {
  // Arrange
  const text = 'plum-harbor-4821'

  // Act
  const state = run([
    { type: 'paste', field: 'blocked-password', text, source: 'sample' },
  ])

  // Assert
  expect(state.pastes['blocked-password']).toEqual({
    verdict: 'blocked',
    characters: 16,
  })
  expect(state.values['blocked-password']).toBe('')
  expect(phaseOf(state, 'blocked')).toBe('paste-blocked')
  expect(
    pasteNoteOf('blocked-password', state.pastes['blocked-password']),
  ).toBe(
    'Paste blocked: this field cancels the paste, so a password copied from a safe place, or one a password manager hands over through the clipboard, cannot arrive. It has to be remembered and typed.',
  )
})

test('pasting a sample into the allowed password field is accepted and puts the whole password in', () => {
  // Arrange
  const text = 'plum-harbor-4821'

  // Act
  const state = run([
    { type: 'paste', field: 'allowed-password', text, source: 'sample' },
  ])

  // Assert
  expect(state.values['allowed-password']).toBe('plum-harbor-4821')
  expect(phaseOf(state, 'allowed')).toBe('paste-accepted')
  expect(
    pasteNoteOf('allowed-password', state.pastes['allowed-password']),
  ).toBe(
    'Paste accepted: 16 characters arrived in one piece. Nothing cancels the paste, so a password manager or a saved copy can supply the whole password in one piece.',
  )
})

test('a real paste into an accepted field records the verdict and leaves the insertion to the browser', () => {
  // Arrange
  const text = 'mina@example.test'

  // Act
  const state = run([
    { type: 'paste', field: 'allowed-email', text, source: 'clipboard' },
  ])

  // Assert
  expect(state.values['allowed-email']).toBe('')
  expect(state.pastes['allowed-email']).toEqual({
    verdict: 'accepted',
    characters: 17,
  })
})

test('an accepted paste of an empty clipboard says nothing arrived', () => {
  // Arrange
  const state = run([
    { type: 'paste', field: 'code-code', text: '', source: 'clipboard' },
  ])

  // Act
  const note = pasteNoteOf('code-code', state.pastes['code-code'])

  // Assert
  expect(note).toBe(
    'Paste accepted: The clipboard held no text, so nothing arrived. The whole code goes into one field, so a pasted code, or the one a phone offers, arrives in one piece.',
  )
})

test('the sample for the code field is the code the device shows now', () => {
  // Arrange
  const resent = run([{ type: 'resend' }])

  // Act
  const sample = sampleOf('code-code', resent)

  // Assert
  expect(sample).toBe('715204')
})

test('typing in a field keeps the value and moves the form from empty to filled', () => {
  // Arrange
  const typed = run([
    { type: 'type', field: 'allowed-email', value: 'mina@example.test' },
  ])

  // Act
  const phase = phaseOf(typed, 'allowed')

  // Assert
  expect(typed.values['allowed-email']).toBe('mina@example.test')
  expect(phase).toBe('filled')
})

test('signing in with a field empty says the form is incomplete and marks no one as signed in', () => {
  // Arrange
  const state = run([
    { type: 'type', field: 'allowed-email', value: 'mina@example.test' },
  ])

  // Act
  const next = authenticationReducer(state, { type: 'submit', form: 'allowed' })

  // Assert
  expect(next.outcomes.allowed).toBe('incomplete')
  expect(phaseOf(next, 'allowed')).toBe('incomplete')
  expect(outcomeNoteOf('incomplete', 'allowed')).toBe(
    'Fill in every field before signing in.',
  )
})

test('form B signs in once both fields hold something', () => {
  // Arrange
  const state = run([
    { type: 'type', field: 'allowed-email', value: 'mina@example.test' },
    { type: 'type', field: 'allowed-password', value: 'plum-harbor-4821' },
  ])

  // Act
  const outcome = outcomeOfSubmit(state, 'allowed')

  // Assert
  expect(outcome).toBe('signed-in')
})

test('form A with a wrong puzzle answer is not signed in and says the puzzle was not solved', () => {
  // Arrange
  const state = run([
    { type: 'type', field: 'blocked-email', value: 'mina@example.test' },
    { type: 'type', field: 'blocked-password', value: 'plum-harbor-4821' },
    { type: 'type', field: 'blocked-puzzle', value: '14' },
    { type: 'submit', form: 'blocked' },
  ])

  // Act
  const phase = phaseOf(state, 'blocked')

  // Assert
  expect(state.outcomes.blocked).toBe('wrong-puzzle')
  expect(phase).toBe('puzzle-not-solved')
  expect(outcomeNoteOf('wrong-puzzle', 'blocked')).toBe(
    'Puzzle not solved: that answer is not right. This form has no other way in.',
  )
})

test('form A with the right puzzle answer, typed by hand, signs in', () => {
  // Arrange
  const state = run([
    { type: 'type', field: 'blocked-email', value: 'mina@example.test' },
    { type: 'type', field: 'blocked-password', value: 'plum-harbor-4821' },
    { type: 'type', field: 'blocked-puzzle', value: '16' },
  ])

  // Act
  const outcome = outcomeOfSubmit(state, 'blocked')

  // Assert
  expect(outcome).toBe('signed-in')
})

test('form C with a code that does not match the device is a wrong code and keeps what was typed', () => {
  // Arrange
  const state = run([
    { type: 'type', field: 'code-code', value: '111111' },
    { type: 'submit', form: 'code' },
  ])

  // Act
  const phase = phaseOf(state, 'code')

  // Assert
  expect(phase).toBe('wrong-code')
  expect(state.values['code-code']).toBe('111111')
  expect(outcomeNoteOf('wrong-code', 'code')).toBe(
    'Wrong code: that code does not match the one on the device. Check it, or ask for a new one.',
  )
})

test('form C with the code on the device signs in', () => {
  // Arrange
  const state = run([
    { type: 'type', field: 'code-code', value: '482913' },
    { type: 'submit', form: 'code' },
  ])

  // Act
  const phase = phaseOf(state, 'code')

  // Assert
  expect(phase).toBe('signed-in')
})

test('sending a new code shows the next code, empties the field and makes the old code wrong', () => {
  // Arrange
  const typed = run([{ type: 'type', field: 'code-code', value: '482913' }])

  // Act
  const resent = authenticationReducer(typed, { type: 'resend' })
  const retried = authenticationReducer(
    authenticationReducer(resent, {
      type: 'type',
      field: 'code-code',
      value: '482913',
    }),
    { type: 'submit', form: 'code' },
  )

  // Assert
  expect(currentCodeOf(resent)).toBe('715204')
  expect(resent.values['code-code']).toBe('')
  expect(phaseOf(resent, 'code')).toBe('code-resent')
  expect(outcomeNoteOf('code-resent', 'code')).toBe(
    'Code resent: a new code is on Pocket Slate, and the old one no longer works.',
  )
  expect(retried.outcomes.code).toBe('wrong-code')
})

test('after the codes run out the device starts again from the first', () => {
  // Arrange
  const state = run([
    { type: 'resend' },
    { type: 'resend' },
    { type: 'resend' },
    { type: 'resend' },
  ])

  // Act
  const code = currentCodeOf(state)

  // Assert
  expect(code).toBe('482913')
  expect(state.codesSent).toBe(5)
})

test('Show password flips the password between dots and text', () => {
  // Arrange
  const state = initialAuthState()

  // Act
  const shown = authenticationReducer(state, { type: 'toggle-password' })
  const hidden = authenticationReducer(shown, { type: 'toggle-password' })

  // Assert
  expect(shown.isPasswordShown).toBe(true)
  expect(hidden.isPasswordShown).toBe(false)
})

test('Start again empties one form and leaves the other forms as they were', () => {
  // Arrange
  const state = run([
    { type: 'type', field: 'allowed-email', value: 'mina@example.test' },
    { type: 'type', field: 'allowed-password', value: 'plum-harbor-4821' },
    { type: 'submit', form: 'allowed' },
    { type: 'type', field: 'code-code', value: '482913' },
    { type: 'toggle-password' },
  ])

  // Act
  const next = authenticationReducer(state, { type: 'reset', form: 'allowed' })

  // Assert
  expect(next.values['allowed-email']).toBe('')
  expect(next.outcomes.allowed).toBe('idle')
  expect(next.isPasswordShown).toBe(false)
  expect(next.values['code-code']).toBe('482913')
})

test('Start again on the code form brings the first code back', () => {
  // Arrange
  const state = run([{ type: 'resend' }])

  // Act
  const next = authenticationReducer(state, { type: 'reset', form: 'code' })

  // Assert
  expect(currentCodeOf(next)).toBe('482913')
  expect(next.outcomes.code).toBe('idle')
})

test('each outcome is drawn in the tone its words carry', () => {
  // Arrange
  const outcomes = [
    'idle',
    'incomplete',
    'wrong-puzzle',
    'wrong-code',
    'code-resent',
    'signed-in',
  ] as const

  // Act
  const tones = outcomes.map(toneOf)

  // Assert
  expect(tones).toEqual(['neutral', 'bad', 'bad', 'bad', 'info', 'good'])
})

test('pasting a single character into an allowed field says 1 character in the singular', () => {
  // Arrange
  const state = run([
    {
      type: 'paste',
      field: 'allowed-password',
      text: 'a',
      source: 'clipboard',
    },
  ])

  // Act
  const note = pasteNoteOf('allowed-password', state.pastes['allowed-password'])

  // Assert
  expect(note).toContain('Paste accepted: 1 character arrived in one piece.')
})
