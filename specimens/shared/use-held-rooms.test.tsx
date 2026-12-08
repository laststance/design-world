// @vitest-environment happy-dom
import { act } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { useHeldRooms } from './use-held-rooms.ts'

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
 * A box with a list and a button that holds one room, which says how many rooms it holds.
 *
 * @returns The box.
 */
function Harness(): ReactElement {
  const { rooms, holdRoom, clearRooms, boxProps } = useHeldRooms()
  return (
    <div data-testid="box" {...boxProps}>
      <button
        onClick={() => {
          holdRoom({ id: 'a', listId: 'reading', index: 0, heightPx: 56 })
        }}
        type="button"
      >
        Remove
      </button>
      <button
        onClick={() => {
          clearRooms()
        }}
        type="button"
      >
        Clear
      </button>
      <p>{`${String(rooms.length)} rooms`}</p>
    </div>
  )
}

/**
 * Presses the button with a pointer of a kind, and lets the pointer stay on the box.
 *
 * @param pointerType - `mouse` or `touch`.
 */
async function pressWith(pointerType: 'mouse' | 'touch'): Promise<void> {
  const box = container.querySelector('[data-testid="box"]')
  await act(async () => {
    box?.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, pointerType }),
    )
    container.querySelector('button')?.click()
  })
}

/**
 * Takes the pointer off the box: React tells of a leaving by the `pointerout` that goes to nothing.
 *
 * @param pointerType - `mouse` or `touch`.
 */
async function leaveWith(pointerType: 'mouse' | 'touch'): Promise<void> {
  const box = container.querySelector('[data-testid="box"]')
  await act(async () => {
    box?.dispatchEvent(
      new PointerEvent('pointerout', {
        bubbles: true,
        pointerType,
        relatedTarget: null,
      }),
    )
  })
}

test('a room that a mouse press holds stays while the pointer is on the box and goes when it leaves', async () => {
  // Arrange
  await act(async () => {
    root.render(<Harness />)
  })

  // Act
  await pressWith('mouse')
  await act(async () => {
    await vi.advanceTimersByTimeAsync(5000)
  })
  const whileOver = container.querySelector('p')?.textContent
  await leaveWith('mouse')

  // Assert
  expect(whileOver).toBe('1 rooms')
  expect(container.querySelector('p')?.textContent).toBe('0 rooms')
})

test('a room that a finger holds goes 1.5 seconds after the press, since a finger never leaves the box', async () => {
  // Arrange
  await act(async () => {
    root.render(<Harness />)
  })

  // Act
  await pressWith('touch')
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1400)
  })
  const before = container.querySelector('p')?.textContent
  await act(async () => {
    await vi.advanceTimersByTimeAsync(200)
  })

  // Assert
  expect(before).toBe('1 rooms')
  expect(container.querySelector('p')?.textContent).toBe('0 rooms')
})

test("a finger's lift does not let the room go before its 1.5 seconds are over", async () => {
  // Arrange
  await act(async () => {
    root.render(<Harness />)
  })
  await pressWith('touch')

  // Act
  await leaveWith('touch')

  // Assert
  expect(container.querySelector('p')?.textContent).toBe('1 rooms')
})

test('clearing rooms drops every held room at once', async () => {
  // Arrange
  await act(async () => {
    root.render(<Harness />)
  })
  await pressWith('mouse')

  // Act
  await act(async () => {
    const buttons = container.querySelectorAll('button')
    buttons[1]?.click()
  })

  // Assert
  expect(container.querySelector('p')?.textContent).toBe('0 rooms')
})
