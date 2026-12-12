// @vitest-environment happy-dom
import { act } from 'react'
import type { ReactElement } from 'react'
import { createPortal } from 'react-dom'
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
  vi.restoreAllMocks()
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
      <span data-testid="inside">A row's words</span>
      {createPortal(
        <span data-testid="pop-up">An item of a row's pop-up</span>,
        document.body,
      )}
    </div>
  )
}

/**
 * Taps a spot with a finger: the press begins there and ends with its click. The box hears each through React, the
 * document after it.
 *
 * @param target - What the finger lands on.
 */
async function tapOn(target: Element | null): Promise<void> {
  await act(async () => {
    target?.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }),
    )
    target?.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
  })
}

/**
 * Presses the button with a pointer of a kind, and lets the pointer stay on the box.
 *
 * @param pointerType - `mouse`, `touch` or `pen`.
 */
async function pressWith(
  pointerType: 'mouse' | 'touch' | 'pen',
): Promise<void> {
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
 * @param pointerType - `mouse`, `touch` or `pen`.
 */
async function leaveWith(
  pointerType: 'mouse' | 'touch' | 'pen',
): Promise<void> {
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

test('a room that a finger holds stays however long the finger waits, and goes at its next press outside the box', async () => {
  // Arrange
  await act(async () => {
    root.render(<Harness />)
  })
  await pressWith('touch')

  // Act
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10_000)
  })
  const afterWaiting = container.querySelector('p')?.textContent
  await tapOn(document.body)

  // Assert
  expect(afterWaiting).toBe('1 rooms')
  expect(container.querySelector('p')?.textContent).toBe('0 rooms')
})

test("a finger's press inside the box, or in a pop-up that a row of the box opened, keeps the rooms", async () => {
  // Arrange
  await act(async () => {
    root.render(<Harness />)
  })
  await pressWith('touch')

  // Act
  await tapOn(container.querySelector('[data-testid="inside"]'))
  await tapOn(document.querySelector('[data-testid="pop-up"]'))

  // Assert
  expect(container.querySelector('p')?.textContent).toBe('1 rooms')
})

test("the leave of a mouse that WebKit sends when the page scrolls under a finger's press keeps the finger's rooms", async () => {
  // Arrange
  await act(async () => {
    root.render(<Harness />)
  })
  await pressWith('touch')

  // Act
  await leaveWith('mouse')

  // Assert
  expect(container.querySelector('p')?.textContent).toBe('1 rooms')
})

test('the box keeps the height it had for the press when its rooms go, and clearing gives the height back', async () => {
  // Arrange
  await act(async () => {
    root.render(<Harness />)
  })
  const box = container.querySelector<HTMLElement>('[data-testid="box"]')
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 320, 96),
  )
  await pressWith('touch')

  // Act
  await tapOn(document.body)
  const heldHeight = box?.style.minHeight
  await act(async () => {
    container.querySelectorAll('button')[1]?.click()
  })

  // Assert
  expect(container.querySelector('p')?.textContent).toBe('0 rooms')
  expect(heldHeight).toBe('96px')
  expect(box?.style.minHeight).toBe('')
})

test("a pen's lift, which is its leave, does not let the room go", async () => {
  // Arrange
  await act(async () => {
    root.render(<Harness />)
  })
  await pressWith('pen')

  // Act
  await leaveWith('pen')

  // Assert
  expect(container.querySelector('p')?.textContent).toBe('1 rooms')
})

test("a key's click after a press outside that ended in no click, such as a scroll, keeps the finger's rooms", async () => {
  // Arrange
  await act(async () => {
    root.render(<Harness />)
  })
  await pressWith('touch')

  // Act
  await act(async () => {
    document.body.dispatchEvent(
      new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }),
    )
    document.body.dispatchEvent(
      new MouseEvent('click', { bubbles: true, detail: 0 }),
    )
  })

  // Assert
  expect(container.querySelector('p')?.textContent).toBe('1 rooms')
})

test("a finger's lift does not let the room go", async () => {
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
