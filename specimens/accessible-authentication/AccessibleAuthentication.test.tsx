// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import AccessibleAuthentication from './AccessibleAuthentication.tsx'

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
    root.render(<AccessibleAuthentication />)
  })
}

/**
 * Finds an element by its id.
 *
 * @param id - The element's id.
 * @returns The element.
 * @throws When the page has no such element.
 */
function elementById(id: string): HTMLElement {
  const found = container.querySelector<HTMLElement>(`[id="${id}"]`)
  // A page without the element is a mistake the test must show
  if (found === null) {
    throw new Error(`The page has no element with the id "${id}".`)
  }
  return found
}

/**
 * Finds the input of a field.
 *
 * @param id - The field's id.
 * @returns The input.
 */
function inputOf(id: string): HTMLInputElement {
  const element = elementById(id)
  // Every field's id belongs to an input
  if (!(element instanceof HTMLInputElement)) {
    throw new Error(`The element "${id}" is not an input.`)
  }
  return element
}

/**
 * Finds the button whose name is exactly the given text.
 *
 * @param name - The accessible name or the words of the button.
 * @returns The button.
 * @throws When the page has no such button.
 */
function buttonNamed(name: string): HTMLButtonElement {
  const found = Array.from(container.querySelectorAll('button')).find(
    (button) =>
      (button.getAttribute('aria-label') ?? button.textContent) === name,
  )
  // A page without the button is a mistake the test must show
  if (found === undefined) {
    throw new Error(`The page has no button named "${name}".`)
  }
  return found
}

/**
 * Types into an input the way a person does: the value changes and an input event follows.
 *
 * @param id - The field's id.
 * @param text - The text.
 */
function typeInto(id: string, text: string): void {
  const input = inputOf(id)
  act(() => {
    // React reads the value through the native setter, so the test sets it that way
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set
    setter?.call(input, text)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/**
 * Presses Ctrl+V in an input: a paste event that carries the text.
 *
 * @param id - The field's id.
 * @param text - What the clipboard holds.
 * @returns The event, so that the test can read `defaultPrevented`.
 */
function pasteInto(id: string, text: string): Event {
  const event = new Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', {
    value: { getData: () => text },
  })
  act(() => {
    inputOf(id).dispatchEvent(event)
  })
  return event
}

test('a Ctrl+V into the blocked password field is cancelled and the field says why', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const event = pasteInto('blocked-password', 'plum-harbor-4821')

  // Assert
  expect(event.defaultPrevented).toBe(true)
  expect(elementById('blocked-password-note').textContent).toBe(
    'Paste blocked: this field cancels the paste, so a password copied from a safe place, or one a password manager hands over through the clipboard, cannot arrive. It has to be remembered and typed.',
  )
  expect(
    container.querySelector('[data-form="blocked"] [data-form-phase]')
      ?.textContent,
  ).toBe('Paste blocked')
})

test('a Ctrl+V into the allowed password field is let through and the field says it was accepted', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const event = pasteInto('allowed-password', 'plum-harbor-4821')

  // Assert
  expect(event.defaultPrevented).toBe(false)
  expect(elementById('allowed-password-note').getAttribute('data-paste')).toBe(
    'accepted',
  )
  expect(elementById('allowed-password-note').textContent).toContain(
    'Paste accepted: 16 characters arrived in one piece.',
  )
})

test('Paste a sample into the allowed password field fills it, and into the blocked one leaves it empty', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  act(() => {
    buttonNamed('Paste a sample into the Password field (form A)').click()
  })
  act(() => {
    buttonNamed('Paste a sample into the Password field (form B)').click()
  })

  // Assert
  expect(inputOf('blocked-password').value).toBe('')
  expect(inputOf('allowed-password').value).toBe('plum-harbor-4821')
})

test('Show password turns the allowed password from dots into text and back', async () => {
  // Arrange
  await drawSpecimen()
  const toggle = buttonNamed('Show password')

  // Act
  act(() => {
    toggle.click()
  })
  const shownType = inputOf('allowed-password').type
  act(() => {
    toggle.click()
  })

  // Assert
  expect(shownType).toBe('text')
  expect(inputOf('allowed-password').type).toBe('password')
  expect(toggle.getAttribute('aria-pressed')).toBe('false')
})

test('each field carries the autocomplete token its form is about', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const tokens = [
    'blocked-password',
    'allowed-email',
    'allowed-password',
    'code-code',
  ].map((id) => inputOf(id).getAttribute('autocomplete'))

  // Assert
  expect(tokens).toEqual([
    'off',
    'username',
    'current-password',
    'one-time-code',
  ])
})

test('signing in to form B with both fields filled shows the signed-in panel and puts focus on it', async () => {
  // Arrange
  await drawSpecimen()
  typeInto('allowed-email', 'mina@example.test')
  typeInto('allowed-password', 'plum-harbor-4821')

  // Act
  act(() => {
    container
      .querySelector<HTMLFormElement>('[data-form="allowed"] form')
      ?.requestSubmit()
  })

  // Assert
  expect(document.activeElement?.getAttribute('data-signed-in')).toBe('allowed')
  expect(elementById('allowed-status').textContent).toBe(
    'Signed in. Nothing was sent anywhere.',
  )
})

test('a wrong code in form C says so and the right one signs in', async () => {
  // Arrange
  await drawSpecimen()
  typeInto('code-code', '111111')

  // Act
  act(() => {
    container
      .querySelector<HTMLFormElement>('[data-form="code"] form')
      ?.requestSubmit()
  })
  const wrongText = elementById('code-status').textContent
  typeInto('code-code', '482913')
  act(() => {
    container
      .querySelector<HTMLFormElement>('[data-form="code"] form')
      ?.requestSubmit()
  })

  // Assert
  expect(wrongText).toBe(
    'Wrong code: that code does not match the one on the device. Check it, or ask for a new one.',
  )
  expect(elementById('code-status').textContent).toBe(
    'Signed in. Nothing was sent anywhere.',
  )
})

test('Send a new code changes the code on the device and says the old one no longer works', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  act(() => {
    buttonNamed('Send a new code').click()
  })

  // Assert
  expect(container.querySelector('[data-device-code]')?.textContent).toBe(
    '715204',
  )
  expect(elementById('code-status').textContent).toBe(
    'Code resent: a new code is on Pocket Slate, and the old one no longer works.',
  )
})

test('Start again after signing in brings the form back and focuses its first field', async () => {
  // Arrange
  await drawSpecimen()
  typeInto('allowed-email', 'mina@example.test')
  typeInto('allowed-password', 'plum-harbor-4821')
  act(() => {
    container
      .querySelector<HTMLFormElement>('[data-form="allowed"] form')
      ?.requestSubmit()
  })

  // Act
  act(() => {
    buttonNamed('Start again (form B)').click()
  })

  // Assert
  expect(document.activeElement?.getAttribute('id')).toBe('allowed-email')
  expect(inputOf('allowed-email').value).toBe('')
})
