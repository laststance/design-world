// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import WalletFirstModal from './WalletFirstModal.tsx'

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
  vi.useRealTimers()
})

/**
 * Draws the specimen in a state and waits until it is on the page.
 *
 * @param initialState - The state the specimen starts in.
 */
async function drawSpecimen(initialState: 'open' | 'closed'): Promise<void> {
  await act(async () => {
    root.render(<WalletFirstModal initialState={initialState} />)
  })
}

/**
 * Finds the open sheet.
 *
 * @returns The sheet, or `null` while it is closed.
 */
function sheet(): HTMLElement | null {
  return document.querySelector('[role="dialog"]')
}

/**
 * Finds a button of the sheet by its accessible name or its words.
 *
 * @param name - Words the button's name or text starts with.
 * @returns The button.
 * @throws When the sheet has none.
 */
function sheetButton(name: string): HTMLElement {
  const found = Array.from(
    sheet()?.querySelectorAll<HTMLElement>('button') ?? [],
  ).find((candidate) =>
    (candidate.getAttribute('aria-label') ?? candidate.textContent).startsWith(
      name,
    ),
  )
  // A button the sheet lacks is a mistake of the test
  if (found === undefined) {
    throw new Error(`The sheet has no button that starts with ${name}.`)
  }
  return found
}

/**
 * Presses an element with the mouse or a finger.
 *
 * @param target - The element.
 */
async function press(target: HTMLElement): Promise<void> {
  await act(async () => {
    target.click()
  })
}

/**
 * Writes into the email field of the sheet, as a person typing does.
 *
 * @param email - What the field holds afterwards.
 */
async function typeEmail(email: string): Promise<void> {
  const field = sheet()?.querySelector('input[type="email"]')
  // The field is part of the sheet
  if (!(field instanceof HTMLInputElement)) {
    throw new Error('The sheet has no email field.')
  }
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )?.set?.call(field, email)
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/**
 * Reads the sentence that says where the payment is.
 *
 * @returns Its words.
 */
function status(): string {
  return sheet()?.querySelector('[data-checkout-status]')?.textContent ?? ''
}

test('the sheet starts open with the sum written under its title, before any button', async () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  await drawSpecimen('open')

  // Assert
  expect(sheet()?.textContent).toContain('Support Chertwhorl Works')
  expect(sheet()?.textContent).toContain('You will be charged £5.00.')
})

test('the wallet button is the first control after the close button, above the email field, and names the saved card', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  const controls = Array.from(
    sheet()?.querySelectorAll<HTMLElement>('button, input') ?? [],
  )
  const names = controls
    .slice(0, 4)
    .map(
      (control) =>
        control.getAttribute('aria-label') ??
        (control.textContent || control.tagName),
    )

  // Assert
  expect(names).toEqual([
    'Close',
    'Quillmere WalletCard0000, pay £5.00',
    'See more',
    'INPUT',
  ])
})

test('See more opens the other wallets that work here and says so again when it folds', async () => {
  // Arrange
  await drawSpecimen('open')
  const more = sheetButton('See more')

  // Act
  await press(more)
  const whileOpen = {
    expanded: more.getAttribute('aria-expanded'),
    hasOtherWallet: sheet()?.textContent.includes('Ploverpip Pay') ?? false,
  }
  await press(more)

  // Assert
  expect(whileOpen).toEqual({ expanded: 'true', hasOtherWallet: true })
  expect(sheet()?.textContent).not.toContain('Ploverpip Pay')
})

test('Pay with an empty email shows the fault, ties it to the field and pays nothing', async () => {
  // Arrange
  await drawSpecimen('open')

  // Act
  await press(sheetButton('Pay £5.00'))

  // Assert
  const field = sheet()?.querySelector('input[type="email"]')
  expect(field?.getAttribute('aria-invalid')).toBe('true')
  expect(sheet()?.textContent).toContain('Enter your email address.')
  expect(status()).toBe('')
  expect(document.activeElement).toBe(field)
})

test('Pay with an address says the payment is on its way, then ends in the thank-you with the receipt', async () => {
  // Arrange
  vi.useFakeTimers()
  await drawSpecimen('open')
  await typeEmail('ines@example.com')

  // Act
  await press(sheetButton('Pay £5.00'))
  const onItsWay = status()
  await act(async () => {
    vi.advanceTimersByTime(1200)
  })

  // Assert
  expect(onItsWay).toBe('Paying £5.00 with Saved card ending 0000.')
  expect(sheet()?.textContent).toContain('Thank you')
  expect(sheet()?.textContent).toContain(
    '£5.00 paid with Saved card ending 0000.',
  )
})

test('a wallet button pays at once with no email, and a second press while it is on its way changes nothing', async () => {
  // Arrange
  vi.useFakeTimers()
  await drawSpecimen('open')
  const wallet = sheetButton('Quillmere Wallet')

  // Act
  await press(wallet)
  await press(wallet)

  // Assert
  expect(status()).toBe('Paying £5.00 with Quillmere Wallet.')
  expect(wallet.getAttribute('aria-busy')).toBe('true')
})

test('closing the sheet leaves the support page with its button, and opening it again starts from the first state', async () => {
  // Arrange
  await drawSpecimen('open')
  await typeEmail('ines')
  await press(sheetButton('Pay £5.00'))

  // Act
  await press(sheetButton('Close'))
  const afterClose = sheet()
  const opener = Array.from(container.querySelectorAll('button')).find(
    (candidate) => candidate.textContent.startsWith('Support'),
  )
  // A page without the button is a mistake of the test
  if (opener === undefined) {
    throw new Error('The page has no Support button.')
  }
  await press(opener)

  // Assert
  const field = sheet()?.querySelector('input[type="email"]')
  expect(afterClose).toBeNull()
  expect(field?.getAttribute('aria-invalid')).toBe('false')
  expect(field instanceof HTMLInputElement ? field.value : null).toBe('')
})
