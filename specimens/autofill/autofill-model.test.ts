import { expect, test } from 'vitest'

import {
  errorOf,
  formReducer,
  initialFormState,
  isFieldDisabled,
  isFormEmpty,
  menuKeyActionOf,
  phaseNameOf,
  phaseOf,
} from './autofill-model.ts'
import type { FormState } from './autofill-model.ts'

/**
 * Makes the state after the pretend browser filled the form.
 *
 * @returns A filled state.
 */
function filledState(): FormState {
  return formReducer(initialFormState(), { type: 'fill' })
}

test('a form nobody touched is empty and offers no menu', () => {
  // Arrange
  const state = initialFormState()

  // Act
  const phase = phaseOf(state)

  // Assert
  expect(phase).toBe('empty')
  expect(isFormEmpty(state)).toBe(true)
  expect(state.isSuggestionOpen).toBe(false)
})

test('focusing the empty first field offers the saved entry and names the state', () => {
  // Arrange
  const state = initialFormState()

  // Act
  const offered = formReducer(state, { type: 'offer' })

  // Assert
  expect(phaseOf(offered)).toBe('suggestion-offered')
  expect(offered.message).toBe(
    'The browser offers one saved entry under the Given name field. Tab to it, or press Escape to leave it.',
  )
})

test('a form that already holds a value is offered no saved entry', () => {
  // Arrange
  const typed = formReducer(initialFormState(), {
    type: 'input',
    id: 'email',
    value: 'a@b.test',
  })

  // Act
  const offered = formReducer(typed, { type: 'offer' })

  // Assert
  expect(offered).toBe(typed)
})

test('dismissing the menu closes it and a menu that is shut stays as it is', () => {
  // Arrange
  const open = formReducer(initialFormState(), { type: 'offer' })

  // Act
  const closed = formReducer(open, { type: 'dismiss' })
  const closedAgain = formReducer(closed, { type: 'dismiss' })

  // Assert
  expect(closed.isSuggestionOpen).toBe(false)
  expect(closedAgain).toBe(closed)
})

test('the fill puts the saved details in all seven fields and marks them autofilled', () => {
  // Arrange
  const state = initialFormState()

  // Act
  const after = formReducer(state, { type: 'fill' })

  // Assert
  expect(after.fields['given-name']).toEqual({
    value: 'Tamsin',
    origin: 'autofilled',
  })
  expect(after.fields['postal-code'].value).toBe('QX7 4TB')
  expect(after.fields['street-address'].value).toBe('14 Chertwhorl Row\nFlat 3')
  expect(phaseOf(after)).toBe('autofilled')
  expect(after.message).toBe(
    'Filled 7 fields from the saved details. The pale blue tint marks what the browser filled.',
  )
})

test('the fill closes the open menu', () => {
  // Arrange
  const open = formReducer(initialFormState(), { type: 'offer' })

  // Act
  const after = formReducer(open, { type: 'fill' })

  // Assert
  expect(after.isSuggestionOpen).toBe(false)
})

test('a disabled phone field stays empty through a fill and the message says so', () => {
  // Arrange
  const disabled = formReducer(initialFormState(), {
    type: 'phone-disabled',
    isDisabled: true,
  })

  // Act
  const after = formReducer(disabled, { type: 'fill' })

  // Assert
  expect(after.fields.tel).toEqual({ value: '', origin: 'none' })
  expect(after.message).toBe(
    'Filled 6 fields from the saved details. The pale blue tint marks what the browser filled. The Phone field is disabled, so the fill left it empty.',
  )
  expect(isFieldDisabled(after, 'tel')).toBe(true)
  expect(isFieldDisabled(after, 'email')).toBe(false)
})

test('disabling the phone field drops what it held and the state name says it is disabled', () => {
  // Arrange
  const state = filledState()

  // Act
  const after = formReducer(state, { type: 'phone-disabled', isDisabled: true })

  // Assert
  expect(after.fields.tel.value).toBe('')
  expect(phaseNameOf(after)).toBe('Autofilled, Phone disabled')
})

test('enabling the phone field again says so', () => {
  // Arrange
  const disabled = formReducer(initialFormState(), {
    type: 'phone-disabled',
    isDisabled: true,
  })

  // Act
  const after = formReducer(disabled, {
    type: 'phone-disabled',
    isDisabled: false,
  })

  // Assert
  expect(after.message).toBe('The Phone field is enabled again.')
  expect(phaseNameOf(after)).toBe('Empty')
})

test('changing a filled field ends its tint, marks it edited and says so once', () => {
  // Arrange
  const state = filledState()

  // Act
  const first = formReducer(state, {
    type: 'input',
    id: 'given-name',
    value: 'Tamsyn',
  })
  const second = formReducer(first, {
    type: 'input',
    id: 'given-name',
    value: 'Tamsynn',
  })

  // Assert
  expect(first.fields['given-name']).toEqual({
    value: 'Tamsyn',
    origin: 'edited',
  })
  expect(first.message).toBe(
    'You changed the Given name field the browser filled, so its tint is gone.',
  )
  expect(second.message).toBe(first.message)
  expect(phaseOf(second)).toBe('edited-after-fill')
})

test('typing into an empty field is typed by hand, not autofilled', () => {
  // Arrange
  const state = initialFormState()

  // Act
  const after = formReducer(state, {
    type: 'input',
    id: 'family-name',
    value: 'Orl',
  })

  // Assert
  expect(after.fields['family-name']).toEqual({ value: 'Orl', origin: 'typed' })
  expect(phaseOf(after)).toBe('typed')
})

test('emptying a filled field leaves it with no origin', () => {
  // Arrange
  const state = filledState()

  // Act
  const after = formReducer(state, { type: 'input', id: 'email', value: '' })

  // Assert
  expect(after.fields.email).toEqual({ value: '', origin: 'none' })
})

test('saving an empty form names the six required fields and shows the error state', () => {
  // Arrange
  const state = initialFormState()

  // Act
  const after = formReducer(state, { type: 'submit' })

  // Assert
  expect(phaseOf(after)).toBe('error')
  expect(Object.keys(after.errors)).toEqual([
    'given-name',
    'family-name',
    'email',
    'street-address',
    'postal-code',
    'country-name',
  ])
  expect(after.message).toBe(
    'Not saved. 6 fields need attention: Given name, Family name, Email address, Street address, Postal code, Country.',
  )
})

test('an error goes as soon as the field holds a right value and stays while it does not', () => {
  // Arrange
  const refused = formReducer(initialFormState(), { type: 'submit' })

  // Act
  const stillWrong = formReducer(refused, {
    type: 'input',
    id: 'email',
    value: 'tamsin',
  })
  const right = formReducer(stillWrong, {
    type: 'input',
    id: 'email',
    value: 'tamsin@mail.test',
  })

  // Assert
  expect(stillWrong.errors.email).toBe(
    'Write the email address with an @ and a dot, such as name@mail.test.',
  )
  expect(right.errors.email).toBeUndefined()
  expect(right.errors['given-name']).toBe('Enter your given name.')
})

test('saving a filled form goes through and says nothing was sent', () => {
  // Arrange
  const state = filledState()

  // Act
  const after = formReducer(state, { type: 'submit' })

  // Assert
  expect(phaseOf(after)).toBe('saved')
  expect(after.message).toBe('Saved. Nothing was sent: this is a pretend form.')
})

test('a change after a save takes the saved state away', () => {
  // Arrange
  const saved = formReducer(filledState(), { type: 'submit' })

  // Act
  const after = formReducer(saved, {
    type: 'input',
    id: 'postal-code',
    value: 'QX7 4TC',
  })

  // Assert
  expect(after.isSaved).toBe(false)
  expect(phaseOf(after)).toBe('edited-after-fill')
})

test('a disabled phone field is not checked when the form is saved', () => {
  // Arrange
  const state = formReducer(filledState(), {
    type: 'phone-disabled',
    isDisabled: true,
  })

  // Act
  const after = formReducer(state, { type: 'submit' })

  // Assert
  expect(after.errors).toEqual({})
  expect(phaseOf(after)).toBe('saved')
})

test('clearing empties every field, drops the errors and keeps the phone field disabled', () => {
  // Arrange
  const state = formReducer(
    formReducer(filledState(), { type: 'phone-disabled', isDisabled: true }),
    { type: 'submit' },
  )

  // Act
  const after = formReducer(state, { type: 'clear' })

  // Assert
  expect(isFormEmpty(after)).toBe(true)
  expect(after.errors).toEqual({})
  expect(after.isPhoneDisabled).toBe(true)
  expect(after.message).toBe('Cleared every field.')
})

test('a phone number needs five digits when it is given and may be left out', () => {
  // Arrange
  const empty = ''
  const short = '12 34'
  const enough = '555 0142'

  // Act
  const results = [empty, short, enough].map((value) => errorOf('tel', value))

  // Assert
  expect(results).toEqual([
    null,
    'Write the phone number with at least 5 digits.',
    null,
  ])
})

test('each required field says its own name when it is empty', () => {
  // Arrange
  const ids = ['given-name', 'postal-code', 'country-name'] as const

  // Act
  const sentences = ids.map((id) => errorOf(id, '  '))

  // Assert
  expect(sentences).toEqual([
    'Enter your given name.',
    'Enter your postal code.',
    'Choose your country.',
  ])
})

test('keys around the menu: Escape shuts it and the Down Arrow opens it or moves into it', () => {
  // Arrange
  const cases = [
    { key: 'Escape', isOpen: true, isOnField: false, isEmpty: false },
    { key: 'Escape', isOpen: false, isOnField: true, isEmpty: true },
    { key: 'ArrowDown', isOpen: false, isOnField: true, isEmpty: true },
    { key: 'ArrowDown', isOpen: false, isOnField: true, isEmpty: false },
    { key: 'ArrowDown', isOpen: true, isOnField: true, isEmpty: true },
    { key: 'ArrowDown', isOpen: true, isOnField: false, isEmpty: true },
    { key: 'a', isOpen: true, isOnField: true, isEmpty: true },
  ]

  // Act
  const actions = cases.map((one) =>
    menuKeyActionOf(one.key, one.isOpen, one.isOnField, one.isEmpty),
  )

  // Assert
  expect(actions).toEqual([
    'dismiss',
    null,
    'offer',
    null,
    'enter-menu',
    null,
    null,
  ])
})
