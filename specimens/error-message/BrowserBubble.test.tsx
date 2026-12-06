// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import BrowserBubble from './BrowserBubble.tsx'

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
    root.render(<BrowserBubble />)
  })
}

/**
 * Finds the email box.
 *
 * @returns The box.
 * @throws When the specimen has none.
 */
function emailBox(): HTMLInputElement {
  const box = container.querySelector('input')
  // The specimen always has its box
  if (box === null) {
    throw new Error('The specimen has no email box.')
  }
  return box
}

/**
 * Finds a button by the words it shows.
 *
 * @param name - The words.
 * @returns The button.
 * @throws When no button shows them.
 */
function buttonNamed(name: string): HTMLButtonElement {
  const button = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent.trim() === name,
  )
  // A name the specimen does not have is a mistake of the test
  if (button === undefined) {
    throw new Error(`The specimen has no button named ${name}.`)
  }
  return button
}

/**
 * Makes the browser refuse the send, as it does when a wrong value is sent: its check fires `invalid` on the box.
 *
 * @param flags - What the browser's check finds.
 */
async function refuseSend(flags: {
  valueMissing: boolean
  typeMismatch: boolean
}): Promise<void> {
  const box = emailBox()
  Object.defineProperty(box, 'validity', {
    configurable: true,
    value: { ...flags },
  })
  await act(async () => {
    box.dispatchEvent(new Event('invalid', { cancelable: true }))
  })
}

test('is a real email box that the browser must accept before anything is sent', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const box = emailBox()

  // Assert
  expect(box.type).toBe('email')
  expect(box.required).toBe(true)
  expect(container.querySelector('form')?.noValidate).toBe(false)
})

test('says nothing under the box before a send is refused', async () => {
  // Arrange
  await drawSpecimen()

  // Act
  const line = container.querySelector('#email-problem')

  // Assert
  expect(line).toBeNull()
  expect(emailBox().getAttribute('aria-invalid')).toBeNull()
})

test("repeats the browser's finding in a line of the page, tied to the box, when a wrong address is refused", async () => {
  // Arrange
  await drawSpecimen()
  await act(async () => {
    buttonNamed('Type a wrong address').click()
  })

  // Act
  await refuseSend({ valueMissing: false, typeMismatch: true })

  // Assert
  expect(container.querySelector('#email-problem')?.textContent).toBe(
    'Include an @ in the address. "alder.brindle" has none.',
  )
  expect(emailBox().getAttribute('aria-describedby')).toBe('email-problem')
  expect(emailBox().getAttribute('aria-invalid')).toBe('true')
})

test('takes the line away and says the address is fixed once a good address is typed', async () => {
  // Arrange
  await drawSpecimen()
  await act(async () => {
    buttonNamed('Type a wrong address').click()
  })
  await refuseSend({ valueMissing: false, typeMismatch: true })

  // Act
  await act(async () => {
    buttonNamed('Type a good address').click()
  })

  // Assert
  expect(container.querySelector('#email-problem')).toBeNull()
  expect(container.textContent).toContain('Fixed: the address looks right.')
})
