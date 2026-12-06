// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { useWheelPresence } from './use-wheel-presence.ts'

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

/** What {@link Probe} reads. */
interface ProbeProps {
  /** Whether the wheel is open. */
  readonly isOpen: boolean
  /** Whether the person asked their system for less motion. */
  readonly isMotionReduced: boolean
}

/**
 * A component that prints what the hook says, so that a test reads it as a reader would read the wheel.
 *
 * @param props - The wheel's state.
 * @returns `mounted` or `gone`, then `out` or `in`.
 */
function Probe({ isOpen, isMotionReduced }: ProbeProps): string {
  const { isMounted, isOut } = useWheelPresence(isOpen, isMotionReduced)
  return `${isMounted ? 'mounted' : 'gone'} ${isOut ? 'out' : 'in'}`
}

/**
 * Draws the probe, or draws it again with a new state of the wheel, which keeps the hook's own state.
 *
 * @param isOpen - Whether the wheel is open.
 * @param isMotionReduced - Whether the person asked their system for less motion.
 */
async function drawProbe(
  isOpen: boolean,
  isMotionReduced: boolean,
): Promise<void> {
  await act(async () => {
    root.render(<Probe isMotionReduced={isMotionReduced} isOpen={isOpen} />)
  })
}

test('a wheel that closes keeps its menu in the page for as long as its items take to go back, and then takes it away', async () => {
  // Arrange
  await drawProbe(true, false)
  await act(async () => {
    await vi.advanceTimersByTimeAsync(50)
  })

  // Act
  await drawProbe(false, false)
  const justAfterClosing = container.textContent
  await act(async () => {
    await vi.advanceTimersByTimeAsync(199)
  })
  const justBeforeTheEnd = container.textContent
  await act(async () => {
    await vi.advanceTimersByTimeAsync(2)
  })

  // Assert
  expect(justAfterClosing).toBe('mounted in')
  expect(justBeforeTheEnd).toBe('mounted in')
  expect(container.textContent).toBe('gone in')
})

test('under reduced motion a wheel that closes takes its menu away in the same draw', async () => {
  // Arrange
  await drawProbe(true, true)

  // Act
  await drawProbe(false, true)

  // Assert
  expect(container.textContent).toBe('gone in')
})

test('a wheel that opens puts its items on the centre first and sends them out one frame later', async () => {
  // Arrange
  await drawProbe(false, false)

  // Act
  await drawProbe(true, false)
  const onArrival = container.textContent
  await act(async () => {
    await vi.advanceTimersByTimeAsync(40)
  })

  // Assert
  expect(onArrival).toBe('mounted in')
  expect(container.textContent).toBe('mounted out')
})

test('a wheel that opens again while its items are going back keeps its menu in the page', async () => {
  // Arrange
  await drawProbe(true, false)
  await drawProbe(false, false)
  await act(async () => {
    await vi.advanceTimersByTimeAsync(100)
  })

  // Act
  await drawProbe(true, false)
  await act(async () => {
    await vi.advanceTimersByTimeAsync(400)
  })

  // Assert
  expect(container.textContent).toBe('mounted out')
})
