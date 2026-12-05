import { expect, test } from 'vitest'

import {
  emptySignup,
  errorOf,
  initialSignupState,
  listProblems,
  sendSignup,
  signupReducer,
  TAKEN_SAMPLE,
  validateSignup,
  VALID_SAMPLE,
} from './signup-model.ts'

test('asks for a name of at least two letters and an email written like name@example.com', () => {
  // Arrange
  const names = ['', ' M ', 'Mira Okafor']
  const emails = ['', 'mira@', 'mira@example.com']

  // Act
  const nameErrors = names.map((name) => errorOf('name', name))
  const emailErrors = emails.map((email) => errorOf('email', email))

  // Assert
  expect(nameErrors).toEqual([
    'Enter your full name.',
    'Enter your full name.',
    null,
  ])
  expect(emailErrors).toEqual([
    'Enter your email address.',
    'Write the email like name@example.com.',
    null,
  ])
})

test('lets the crew code stay empty but wants 4 to 8 letters when it is written', () => {
  // Arrange
  const codes = ['', 'TER', 'TERN', 'KESTRELS', 'KESTRELSS', 'TE4N']

  // Act
  const results = codes.map((code) => errorOf('crewCode', code))

  // Assert
  expect(results).toEqual([
    null,
    'A crew code is 4 to 8 letters.',
    null,
    null,
    'A crew code is 4 to 8 letters.',
    'A crew code is 4 to 8 letters.',
  ])
})

test('wants the club rules ticked, and takes nothing but true for a tick', () => {
  // Arrange
  const values = [true, false, 'on']

  // Act
  const results = values.map((value) => errorOf('rules', value))

  // Assert
  expect(results).toEqual([
    null,
    'Tick the box to accept the club rules.',
    'Tick the box to accept the club rules.',
  ])
})

test('finds every wrong field of an empty form in the order the page shows them, and none in a valid signup', () => {
  // Arrange
  const empty = emptySignup()

  // Act
  const emptyErrors = validateSignup(empty)
  const validErrors = validateSignup(VALID_SAMPLE)

  // Assert
  expect(Object.keys(emptyErrors)).toEqual(['name', 'email', 'rules'])
  expect(validErrors).toEqual({})
})

test('lays what the server refused over the fields own errors in the order of the form', () => {
  // Arrange
  const clientErrors = { name: 'Enter your full name.' }
  const serverErrors = { crewCode: 'That crew code is already taken.' }

  // Act
  const problems = listProblems(clientErrors, serverErrors)

  // Assert
  expect(problems).toEqual([
    { field: 'name', message: 'Enter your full name.' },
    { field: 'crewCode', message: 'That crew code is already taken.' },
  ])
})

test('refuses a crew code the club has given out whatever its case, and takes any other signup', async () => {
  // Arrange
  const lowerCaseTaken = { ...TAKEN_SAMPLE, crewCode: 'orca' }

  // Act
  const refused = await sendSignup(TAKEN_SAMPLE, 0)
  const refusedInLowerCase = await sendSignup(lowerCaseTaken, 0)
  const accepted = await sendSignup(VALID_SAMPLE, 0)

  // Assert
  expect(refused).toEqual({
    isAccepted: false,
    errors: {
      crewCode: 'That crew code is already taken. Ask your coach for another.',
    },
  })
  expect(refusedInLowerCase.isAccepted).toBe(false)
  expect(accepted).toEqual({ isAccepted: true, memberNumber: 'HRC-1043' })
})

test('counts a press with problems, then shows the sending state, then the welcome', () => {
  // Arrange
  const first = initialSignupState()

  // Act
  const afterFailedPress = signupReducer(first, {
    type: 'attempt-failed',
    problemCount: 2,
  })
  const afterSendStarted = signupReducer(afterFailedPress, {
    type: 'send-started',
  })
  const afterAccepted = signupReducer(afterSendStarted, {
    type: 'send-accepted',
    memberNumber: 'HRC-1043',
    firstName: 'Mira',
  })

  // Assert
  expect(afterFailedPress.failedAttempts).toBe(1)
  expect(afterFailedPress.message).toBe(
    '2 problems found. Fix them and send again.',
  )
  expect(afterSendStarted.phase).toBe('sending')
  expect(afterSendStarted.message).toBe('Sending your signup…')
  expect(afterAccepted.phase).toBe('joined')
  expect(afterAccepted.message).toBe(
    'Welcome aboard, Mira. Your member number is HRC-1043.',
  )
})

test('keeps the server refusal until its field is edited, and an edit of another field leaves it', () => {
  // Arrange
  const refused = signupReducer(initialSignupState(), {
    type: 'send-refused',
    errors: { crewCode: 'That crew code is already taken.' },
  })

  // Act
  const afterOtherEdit = signupReducer(refused, {
    type: 'edited',
    field: 'name',
  })
  const afterOwnEdit = signupReducer(refused, {
    type: 'edited',
    field: 'crewCode',
  })

  // Assert
  expect(refused.phase).toBe('filling')
  expect(refused.message).toBe('The club refused the signup: 1 problem.')
  expect(afterOtherEdit.serverErrors).toEqual({
    crewCode: 'That crew code is already taken.',
  })
  expect(afterOwnEdit.serverErrors).toEqual({})
})

test('starting again clears the state, counts the restart and says the form is cleared', () => {
  // Arrange
  const joined = signupReducer(initialSignupState(), {
    type: 'send-accepted',
    memberNumber: 'HRC-1043',
    firstName: 'Mira',
  })

  // Act
  const again = signupReducer(joined, { type: 'start-again' })

  // Assert
  expect(again.phase).toBe('filling')
  expect(again.restarts).toBe(1)
  expect(again.memberNumber).toBeNull()
  expect(again.message).toBe('Form cleared.')
})
