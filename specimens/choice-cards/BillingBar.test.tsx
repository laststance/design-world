// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import BillingBar from './BillingBar.tsx'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(async () => {
  vi.useFakeTimers()
  container = document.body.appendChild(document.createElement('div'))
  root = createRoot(container)
  await act(async () => {
    root.render(<BillingBar />)
  })
})

afterEach(() => {
  act(() => {
    root.unmount()
  })
  document.body.replaceChildren()
  vi.useRealTimers()
})

/**
 * Finds the pay button.
 *
 * @returns The button.
 * @throws When the page has none.
 */
function payButton(): HTMLElement {
  const found = container.querySelector<HTMLElement>(
    'button[data-specimen-start]',
  )
  // A page without the button is a mistake the test must show
  if (found === null) {
    throw new Error('The page has no pay button.')
  }
  return found
}

/**
 * Lists the two cards with whether each is chosen.
 *
 * @returns One entry for each card: its words and its state.
 */
function cards(): { words: string; isChosen: boolean }[] {
  return Array.from(container.querySelectorAll('[role="radio"]')).map(
    (card) => ({
      words: card.textContent,
      isChosen: card.getAttribute('aria-checked') === 'true',
    }),
  )
}

test('opens with the yearly card chosen and a saving badge, the amount of the year on the pay button, and the terms under it', () => {
  // Arrange
  const all = cards()

  // Act
  const pay = payButton().textContent

  // Assert
  expect(all).toEqual([
    {
      words: 'YearlySave 26%$84 / year$7 a month, billed yearly',
      isChosen: true,
    },
    {
      words: 'Monthly$9.50 / month$114 a year, billed monthly',
      isChosen: false,
    },
  ])
  expect(pay).toBe('Upgrade and pay $84')
  expect(container.textContent).toContain('Renews each year until you cancel.')
})

test('choosing the monthly card moves the choice and changes the amount on the button and the renewal word', async () => {
  // Arrange
  const monthly = container.querySelectorAll<HTMLElement>('[role="radio"]')[1]

  // Act
  await act(async () => {
    monthly?.click()
  })

  // Assert
  expect(cards().map((card) => card.isChosen)).toEqual([false, true])
  expect(payButton().textContent).toBe('Upgrade and pay $9.50')
  expect(container.textContent).toContain('Renews each month until you cancel.')
})

test('pressing pay shows Processing and busy, and the stand-in payment ends with Upgraded and a line that says nothing was charged', async () => {
  // Arrange
  const pay = payButton()

  // Act
  await act(async () => {
    pay.click()
  })
  const whileRunning = {
    words: payButton().textContent,
    isBusy: payButton().getAttribute('aria-busy'),
  }
  await act(async () => {
    vi.advanceTimersByTime(1500)
  })

  // Assert
  expect(whileRunning).toEqual({ words: 'Processing', isBusy: 'true' })
  expect(payButton().textContent).toBe('Upgraded')
  expect(container.querySelector('[role="status"]')?.textContent).toBe(
    'You are on Orchard Plus, yearly. A specimen charges nothing.',
  )
})
