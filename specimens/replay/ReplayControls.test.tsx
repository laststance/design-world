// @vitest-environment happy-dom
import { act, useReducer } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, test } from 'vitest'

import { initialReplayState, replayReducer } from './replay-model.ts'
import { ReplayControls } from './ReplayControls.tsx'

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
 * A page that holds the controls and prints the state they change, so that a test reads what a press did.
 *
 * @returns The controls and the state's words.
 */
function Page(): ReactElement {
  const [state, dispatch] = useReducer(
    replayReducer,
    undefined,
    initialReplayState,
  )
  return (
    <>
      <ReplayControls
        dispatch={dispatch}
        groupLabel="Cards"
        playLabel="Move"
        restLabel="At rest"
        state={state}
        status="Said."
      />
      <output>{`${state.phase} ${state.run} ${state.speed}`}</output>
    </>
  )
}

/**
 * Presses the control that has the words, as a mouse or a finger does.
 *
 * @param words - The control's words.
 * @throws When the page has no such control.
 */
function press(words: string): void {
  const control = Array.from(
    container.querySelectorAll<HTMLElement>('[role="radio"], button'),
  ).find((candidate) => candidate.textContent === words)
  // A control the page does not have is a mistake of the test
  if (control === undefined) {
    throw new Error(`The page has no control named ${words}.`)
  }
  act(() => {
    control.click()
  })
}

/**
 * Reads the state the page printed.
 *
 * @returns Its words, such as `moved 2 normal`.
 */
function printed(): string {
  return container.querySelector('output')?.textContent ?? ''
}

test('the page starts at rest and says what its status line says', async () => {
  // Arrange
  await act(async () => {
    root.render(<Page />)
  })

  // Act
  const status = container.querySelector('[role="status"]')?.textContent

  // Assert
  expect(printed()).toBe('rest 0 normal')
  expect(status).toBe('Said.')
})

test('choosing Move plays the motion once, and pressing Replay plays it a second time in one press', async () => {
  // Arrange
  await act(async () => {
    root.render(<Page />)
  })

  // Act
  press('Move')
  const afterMove = printed()
  press('Replay')

  // Assert
  expect(afterMove).toBe('moved 1 normal')
  expect(printed()).toBe('moved 2 normal')
})

test('Replay from rest plays the motion', async () => {
  // Arrange
  await act(async () => {
    root.render(<Page />)
  })

  // Act
  press('Replay')

  // Assert
  expect(printed()).toBe('moved 1 normal')
})

test('At rest puts the things back without playing, and Four times slower plays again at the slow speed while they are moved', async () => {
  // Arrange
  await act(async () => {
    root.render(<Page />)
  })
  press('Move')

  // Act
  press('Four times slower')
  const afterSpeed = printed()
  press('At rest')

  // Assert
  expect(afterSpeed).toBe('moved 2 slow')
  expect(printed()).toBe('rest 2 slow')
})
