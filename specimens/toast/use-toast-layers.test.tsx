// @vitest-environment happy-dom
import { act } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import type { UndoToast } from './undo-model.ts'
import { useToastLayers } from './use-toast-layers.ts'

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

/** The toast of the first move. */
const FIRST: UndoToast = { kind: 'moved', workspaceId: 'orchard', serial: 1 }

/** The toast that replaces it. */
const SECOND: UndoToast = {
  kind: 'restored',
  workspaceId: 'orchard',
  serial: 2,
}

/**
 * Draws what the hook hands back as one word for each toast: its serial and where it is in its life.
 *
 * @param props - The toast that is wanted and whether motion is reduced.
 * @returns The words.
 */
function Harness({
  toast,
  isMotionReduced,
}: {
  readonly toast: UndoToast | null
  readonly isMotionReduced: boolean
}): ReactElement {
  const layers = useToastLayers(toast, isMotionReduced)
  return (
    <p>
      {layers
        .map((layer) => `${String(layer.toast.serial)}:${layer.phase}`)
        .join(' ')}
    </p>
  )
}

/**
 * Draws the harness.
 *
 * @param toast - The toast that is wanted.
 * @param isMotionReduced - Whether motion is reduced.
 */
async function draw(
  toast: UndoToast | null,
  isMotionReduced = false,
): Promise<void> {
  await act(async () => {
    root.render(<Harness isMotionReduced={isMotionReduced} toast={toast} />)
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

test('a toast that is on the page when the specimen opens stands in its place with no entrance', async () => {
  // Arrange
  const first = FIRST

  // Act
  await draw(first)

  // Assert
  expect(container.textContent).toBe('1:shown')
})

test('a toast that arrives later comes in from out of its place and settles at the next frame', async () => {
  // Arrange
  await draw(null)

  // Act
  await draw(FIRST)
  const first = container.textContent
  await pass(20)

  // Assert
  expect(first).toBe('1:entering')
  expect(container.textContent).toBe('1:shown')
})

test('a toast that is closed stays on the page while it goes out, and is taken away when its 200ms are over', async () => {
  // Arrange
  await draw(FIRST)

  // Act
  await draw(null)
  const going = container.textContent
  await pass(150)
  const almostGone = container.textContent
  await pass(100)

  // Assert
  expect(going).toBe('1:leaving')
  expect(almostGone).toBe('1:leaving')
  expect(container.textContent).toBe('')
})

test('a toast that replaces another stands over the one that leaves, so that the two cross-fade', async () => {
  // Arrange
  await draw(FIRST)

  // Act
  await draw(SECOND)
  const crossing = container.textContent
  await pass(300)

  // Assert
  expect(crossing).toBe('1:leaving 2:entering')
  expect(container.textContent).toBe('2:shown')
})

test('a reader who asked for less motion gets each toast in place at once and the old one gone in the same frame', async () => {
  // Arrange
  await draw(FIRST, true)

  // Act
  await draw(SECOND, true)
  const replaced = container.textContent
  await draw(null, true)

  // Assert
  expect(replaced).toBe('2:shown')
  expect(container.textContent).toBe('')
})
