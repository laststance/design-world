// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import ContactForm from './ContactForm.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
})

/**
 * Draws the specimen and waits until it is on the page.
 *
 * @returns Nothing: the specimen is in `container`.
 */
async function drawSpecimen(): Promise<void> {
  await act(async () => {
    root.render(<ContactForm />)
  })
}

/**
 * Finds a field's control by its id.
 *
 * @param id - The field's `autocomplete` token, which is also its id.
 * @returns The input, text area or select.
 * @throws When the specimen has no such field.
 */
function control(
  id: string,
): HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement {
  const found = container.querySelector<
    HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
  >(`#field-${id}`)
  // A field the specimen does not have is a mistake the test must show
  if (found === null) {
    throw new Error(`The specimen has no field ${id}.`)
  }
  return found
}

/**
 * Finds a button by the words on it.
 *
 * @param words - The start of the button's text.
 * @returns The button.
 * @throws When no button starts with the words.
 */
function buttonStarting(words: string): HTMLButtonElement {
  const found = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent.startsWith(words),
  )
  // A button the specimen does not have is a mistake the test must show
  if (found === undefined) {
    throw new Error(`The specimen has no button that starts with ${words}.`)
  }
  return found
}

/**
 * Presses a button, as a click does.
 *
 * @param button - The button.
 */
function press(button: HTMLElement): void {
  act(() => {
    button.click()
  })
}

/**
 * Types a value into a control, as a person does: the control holds it and fires an input event.
 *
 * @param element - The control.
 * @param value - What it holds after the typing.
 */
function typeInto(
  element: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement,
  value: string,
): void {
  const prototype = Object.getPrototypeOf(element) as object
  const setter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set
  act(() => {
    setter?.call(element, value)
    element.dispatchEvent(
      new Event(element instanceof HTMLSelectElement ? 'change' : 'input', {
        bubbles: true,
      }),
    )
  })
}

/**
 * Puts the focus on a control, as the Tab key does.
 *
 * @param element - The control.
 */
function focusOn(element: HTMLElement): void {
  act(() => {
    element.focus()
  })
}

/**
 * Reads the sentence the live region says.
 *
 * @returns The text of the status.
 */
function statusText(): string {
  return container.querySelector('[role="status"]')?.textContent ?? ''
}

/**
 * Reads the name of the state the specimen is in.
 *
 * @returns The text of the state line.
 */
function phaseText(): string {
  return container.querySelector('[data-autofill-phase]')?.textContent ?? ''
}

test('every field carries the autocomplete token that is written under its label', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const tokens = Array.from(
    container.querySelectorAll('[data-field]'),
    (row) => ({
      written: row.querySelector('[data-token]')?.textContent,
      carried: row
        .querySelector('input, select, textarea')
        ?.getAttribute('autocomplete'),
    }),
  )

  // Assert
  expect(tokens).toEqual([
    { written: 'autocomplete="given-name"', carried: 'given-name' },
    { written: 'autocomplete="family-name"', carried: 'family-name' },
    { written: 'autocomplete="email"', carried: 'email' },
    { written: 'autocomplete="tel"', carried: 'tel' },
    { written: 'autocomplete="street-address"', carried: 'street-address' },
    { written: 'autocomplete="postal-code"', carried: 'postal-code' },
    { written: 'autocomplete="country-name"', carried: 'country-name' },
  ])
})

test('focusing the empty Given name field offers the saved entry under it', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  focusOn(control('given-name'))

  // Assert
  expect(container.querySelector('[data-suggestion]')).not.toBeNull()
  expect(phaseText()).toBe('Suggestion offered')
})

test('picking the saved entry fills every field, tints them and keeps the focus in the Given name field', async () => {
  // Arrange
  await drawSpecimen()
  focusOn(control('given-name'))
  const entry = container.querySelector<HTMLButtonElement>(
    '[data-suggestion] button',
  )

  // Act
  press(entry as HTMLButtonElement)

  // Assert
  expect(control('given-name').value).toBe('Tamsin')
  expect(control('postal-code').value).toBe('QX7 4TB')
  expect(control('country-name').value).toBe('Aldermere')
  expect(control('email').hasAttribute('data-autofilled')).toBe(true)
  expect(container.querySelector('[data-suggestion]')).toBeNull()
  expect(document.activeElement).toBe(control('given-name'))
  expect(phaseText()).toBe('Autofilled')
})

test('Escape closes the menu and it does not open again until the focus comes back', async () => {
  // Arrange
  await drawSpecimen()
  focusOn(control('given-name'))

  // Act
  act(() => {
    control('given-name').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
  })

  // Assert
  expect(container.querySelector('[data-suggestion]')).toBeNull()
  expect(phaseText()).toBe('Empty')
})

test('the Down Arrow in a shut Given name field opens the menu', async () => {
  // Arrange
  await drawSpecimen()
  focusOn(control('given-name'))
  act(() => {
    control('given-name').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
  })

  // Act
  act(() => {
    control('given-name').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
    )
  })

  // Assert
  expect(container.querySelector('[data-suggestion]')).not.toBeNull()
})

test('the Down Arrow with the menu open moves the focus into the saved entry and the menu stays', async () => {
  // Arrange
  await drawSpecimen()
  focusOn(control('given-name'))

  // Act
  act(() => {
    control('given-name').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
    )
  })

  // Assert
  expect(document.activeElement?.textContent).toContain('Tamsin Orlefeld')
  expect(container.querySelector('[data-suggestion]')).not.toBeNull()
})

test('Escape on the saved entry closes the menu and puts the focus back in the Given name field without opening it again', async () => {
  // Arrange
  await drawSpecimen()
  focusOn(control('given-name'))
  const entry = container.querySelector<HTMLButtonElement>(
    '[data-suggestion] button',
  )
  focusOn(entry as HTMLButtonElement)

  // Act
  act(() => {
    entry?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    )
  })

  // Assert
  expect(container.querySelector('[data-suggestion]')).toBeNull()
  expect(document.activeElement).toBe(control('given-name'))
  expect(phaseText()).toBe('Empty')
})

test('a press outside the Given name field closes the menu', async () => {
  // Arrange
  await drawSpecimen()
  focusOn(control('given-name'))

  // Act
  act(() => {
    document.body.dispatchEvent(
      new Event('pointerdown', { bubbles: true, cancelable: true }),
    )
  })

  // Assert
  expect(container.querySelector('[data-suggestion]')).toBeNull()
})

test('a press on the Given name field leaves the menu open', async () => {
  // Arrange
  await drawSpecimen()
  focusOn(control('given-name'))

  // Act
  act(() => {
    control('given-name').dispatchEvent(
      new Event('pointerdown', { bubbles: true, cancelable: true }),
    )
  })

  // Assert
  expect(container.querySelector('[data-suggestion]')).not.toBeNull()
})

test('moving the focus to another field closes the menu', async () => {
  // Arrange
  await drawSpecimen()
  focusOn(control('given-name'))

  // Act
  act(() => {
    control('given-name').dispatchEvent(
      new FocusEvent('focusout', {
        bubbles: true,
        relatedTarget: control('family-name'),
      }),
    )
  })

  // Assert
  expect(container.querySelector('[data-suggestion]')).toBeNull()
})

test('the Fill button fills the form with the pale blue tint and says how many fields it filled', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press(buttonStarting('Fill from saved details'))

  // Assert
  expect(control('email').value).toBe('tamsin.orlefeld@mail.test')
  expect(container.querySelectorAll('form [data-autofilled]')).toHaveLength(7)
  expect(statusText()).toBe(
    'Filled 7 fields from the saved details. The pale blue tint marks what the browser filled.',
  )
  expect(container.textContent).toContain('Filled by the browser')
})

test('changing a filled field takes its tint away and says it was edited', async () => {
  // Arrange
  await drawSpecimen()
  press(buttonStarting('Fill from saved details'))

  // Act
  typeInto(control('given-name'), 'Tamsyn')

  // Assert
  expect(control('given-name').hasAttribute('data-autofilled')).toBe(false)
  expect(control('email').hasAttribute('data-autofilled')).toBe(true)
  expect(container.textContent).toContain('Edited after the browser filled it')
  expect(phaseText()).toBe('Edited after fill')
})

test('Clear all empties every field and drops the tint', async () => {
  // Arrange
  await drawSpecimen()
  press(buttonStarting('Fill from saved details'))

  // Act
  press(buttonStarting('Clear all'))

  // Assert
  expect(control('given-name').value).toBe('')
  expect(container.querySelectorAll('form [data-autofilled]')).toHaveLength(0)
  expect(phaseText()).toBe('Empty')
})

test('Save on an empty form shows an error under each required field and marks it invalid', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press(buttonStarting('Save details'))

  // Assert
  expect(phaseText()).toBe('Error')
  expect(control('email').getAttribute('aria-invalid')).toBe('true')
  expect(container.querySelector('#field-email-error')?.textContent).toBe(
    'Error: Enter your email address.',
  )
  expect(control('email').getAttribute('aria-describedby')).toBe(
    'field-email-error',
  )
  expect(control('tel').hasAttribute('aria-invalid')).toBe(false)
})

test('the phone toggle disables the Phone field and a fill leaves it empty', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  press(buttonStarting('Disable the phone field'))
  press(buttonStarting('Fill from saved details'))

  // Assert
  expect(control('tel').hasAttribute('disabled')).toBe(true)
  expect(control('tel').value).toBe('')
  expect(
    buttonStarting('Disable the phone field').getAttribute('aria-pressed'),
  ).toBe('true')
  expect(phaseText()).toBe('Autofilled, Phone disabled')
})

test('Save on a filled form says it saved and sent nothing', async () => {
  // Arrange
  await drawSpecimen()
  press(buttonStarting('Fill from saved details'))

  // Act
  press(buttonStarting('Save details'))

  // Assert
  expect(phaseText()).toBe('Saved')
  expect(statusText()).toBe('Saved. Nothing was sent: this is a pretend form.')
})
