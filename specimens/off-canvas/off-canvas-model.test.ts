import { expect, test } from 'vitest'

import {
  sentencesOfLayout,
  initialOffCanvasState,
  isPageBehindInert,
  isPanelHidden,
  offCanvasReducer,
  stateKeyOf,
  wrapTabIndex,
} from './off-canvas-model.ts'
import type { OffCanvasAction, OffCanvasState } from './off-canvas-model.ts'

/**
 * Runs a list of actions through the reducer from a closed panel.
 *
 * @param actions - What happens, in order.
 * @param isMotionReduced - Whether the person asked for less motion.
 * @returns The state after the last action.
 */
function run(
  actions: readonly OffCanvasAction[],
  isMotionReduced = false,
): OffCanvasState {
  return actions.reduce(
    offCanvasReducer,
    initialOffCanvasState(false, isMotionReduced),
  )
}

test('a request to open slides the panel in and asks for focus to move into it', () => {
  // Arrange
  const actions: OffCanvasAction[] = [{ type: 'open' }]

  // Act
  const state = run(actions)

  // Assert
  expect(state.phase).toBe('opening')
  expect(state.focusRequest).toBe('panel')
})

test('a panel that has finished sliding in is open', () => {
  // Arrange
  const actions: OffCanvasAction[] = [{ type: 'open' }, { type: 'settled' }]

  // Act
  const state = run(actions)

  // Assert
  expect(state.phase).toBe('open')
})

test('a request to close slides the panel out and asks for focus to go back to the menu button', () => {
  // Arrange
  const actions: OffCanvasAction[] = [
    { type: 'open' },
    { type: 'settled' },
    { type: 'close' },
  ]

  // Act
  const state = run(actions)

  // Assert
  expect(state.phase).toBe('closing')
  expect(state.focusRequest).toBe('trigger')
})

test('a panel that has finished sliding out is closed, and remembers that focus went back', () => {
  // Arrange
  const actions: OffCanvasAction[] = [
    { type: 'open' },
    { type: 'settled' },
    { type: 'close' },
    { type: 'settled' },
  ]

  // Act
  const state = run(actions)

  // Assert
  expect(state.phase).toBe('closed')
  expect(state.didFocusReturn).toBe(true)
})

test('with less motion the panel opens and closes at once, with no sliding phase', () => {
  // Arrange
  const reduced = true

  // Act
  const opened = run([{ type: 'open' }], reduced)
  const closed = run([{ type: 'open' }, { type: 'close' }], reduced)

  // Assert
  expect(opened.phase).toBe('open')
  expect(closed.phase).toBe('closed')
})

test('a request to open an open panel, or to close a closed one, changes nothing', () => {
  // Arrange
  const alreadyOpen = run([{ type: 'open' }, { type: 'settled' }])
  const alreadyClosed = run([])

  // Act
  const openedAgain = offCanvasReducer(alreadyOpen, { type: 'open' })
  const closedAgain = offCanvasReducer(alreadyClosed, { type: 'close' })

  // Assert
  expect(openedAgain).toBe(alreadyOpen)
  expect(closedAgain).toBe(alreadyClosed)
})

test('a panel can be reopened while it slides out, and its late settle does nothing harmful', () => {
  // Arrange
  const actions: OffCanvasAction[] = [
    { type: 'open' },
    { type: 'settled' },
    { type: 'close' },
    { type: 'open' },
  ]

  // Act
  const state = run(actions)

  // Assert
  expect(state.phase).toBe('opening')
  expect(state.didFocusReturn).toBe(false)
})

test('only a closed panel is hidden from the keyboard and the screen reader, and the page is out of reach while the panel is opening or open', () => {
  // Arrange
  const phases = ['closed', 'opening', 'open', 'closing'] as const

  // Act
  const hidden = phases.map(isPanelHidden)
  const inert = phases.map(isPageBehindInert)

  // Assert
  expect(hidden).toEqual([true, false, false, false])
  expect(inert).toEqual([false, true, true, false])
})

test('the page names the wide layout inline, a returned focus after a close, and else the phase', () => {
  // Arrange
  const fresh = initialOffCanvasState(false, false)
  const closedByReader = run([
    { type: 'open' },
    { type: 'settled' },
    { type: 'close' },
    { type: 'settled' },
  ])
  const open = run([{ type: 'open' }, { type: 'settled' }])

  // Act
  const names = [
    stateKeyOf(fresh, 'desktop'),
    stateKeyOf(fresh, 'phone'),
    stateKeyOf(closedByReader, 'phone'),
    stateKeyOf(open, 'phone'),
  ]

  // Assert
  expect(names).toEqual(['inline', 'closed', 'focusReturned', 'open'])
})

test('Tab wraps round the panel at its last control, and Shift and Tab at its first', () => {
  // Arrange
  const controlCount = 4

  // Act
  const forwardFromLast = wrapTabIndex(3, controlCount, false)
  const backwardFromFirst = wrapTabIndex(0, controlCount, true)
  const backwardFromOutside = wrapTabIndex(-1, controlCount, true)
  const forwardFromMiddle = wrapTabIndex(1, controlCount, false)
  const emptyPanel = wrapTabIndex(-1, 0, false)

  // Assert
  expect(forwardFromLast).toBe(0)
  expect(backwardFromFirst).toBe(3)
  expect(backwardFromOutside).toBe(3)
  expect(forwardFromMiddle).toBeNull()
  expect(emptyPanel).toBeNull()
})

test("the phone's status line keeps the room of the five sentences it can say, and the wide layout of its one", () => {
  // Arrange
  const layouts = ['phone', 'desktop'] as const

  // Act
  const [phone, desktop] = layouts.map((layout) => sentencesOfLayout(layout))

  // Assert
  expect(phone).toHaveLength(5)
  expect(phone).toContain(
    'The menu sits off the left edge. It is hidden from the keyboard and from the screen reader, not only from sight.',
  )
  expect(phone).toContain(
    'The panel is closed and focus is back on the menu button, where the reader left off.',
  )
  expect(desktop).toEqual([
    'The same menu stands beside the content. There is no menu button, no scrim and no trap, so Tab goes straight through.',
  ])
})
