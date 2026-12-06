// @vitest-environment happy-dom
import { act, useState } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { useToastLifetime } from './use-toast-lifetime.ts'

// React's act() expects to know it runs in a test
Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
let container: HTMLElement

beforeEach(() => {
  vi.useFakeTimers()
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
 * A toast of five seconds that says whether it is still on screen, and whether the reader holds messages.
 *
 * @param props - Whether the reader asked for messages to be held.
 * @returns The toast's box and a word that says whether it is there.
 */
function Harness({ isHeld }: { readonly isHeld: boolean }): ReactElement {
  const [isShown, setIsShown] = useState(true)
  const { holdProps } = useToastLifetime({
    isShown,
    durationMs: 5000,
    isHeld,
    restartKey: 1,
    onExpire: () => {
      setIsShown(false)
    },
  })
  return (
    <div data-testid="box" {...holdProps} tabIndex={-1}>
      {isShown ? 'on screen' : 'gone'}
    </div>
  )
}

/**
 * Draws the harness.
 *
 * @param isHeld - Whether messages are held.
 */
async function draw(isHeld: boolean): Promise<void> {
  await act(async () => {
    root.render(<Harness isHeld={isHeld} />)
  })
}

/**
 * Lets some time pass.
 *
 * @param ms - How many milliseconds.
 */
async function pass(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

test('a toast leaves by itself once its five seconds are over', async () => {
  // Arrange
  await draw(false)

  // Act
  await pass(4900)
  const before = container.textContent
  await pass(200)

  // Assert
  expect(before).toBe('on screen')
  expect(container.textContent).toBe('gone')
})

test('a toast under the pointer waits, and goes on from where it stopped when the pointer leaves', async () => {
  // Arrange
  await draw(false)
  const box = container.querySelector('[data-testid="box"]')
  await pass(3000)

  // Act
  await act(async () => {
    box?.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }))
    box?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }))
  })
  await pass(60_000)
  const whileOver = container.textContent
  await act(async () => {
    box?.dispatchEvent(new PointerEvent('pointerout', { bubbles: true }))
    box?.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }))
  })
  await pass(1900)
  const afterLeaving = container.textContent
  await pass(200)

  // Assert
  expect(whileOver).toBe('on screen')
  expect(afterLeaving).toBe('on screen')
  expect(container.textContent).toBe('gone')
})

test('a toast the reader asked to hold has no timer and stays however long it waits', async () => {
  // Arrange
  await draw(true)

  // Act
  await pass(120_000)

  // Assert
  expect(container.textContent).toBe('on screen')
})
