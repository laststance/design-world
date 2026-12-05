import { expect, test } from 'vitest'

import {
  blockStateOf,
  blocksBelowLine,
  countsOf,
  initialRevealState,
  phaseOf,
  revealReducer,
  triggerLineOf,
} from './reveal-model.ts'
import type { RevealAction, RevealState } from './reveal-model.ts'

/** Four blocks, a to d, in page order. */
const IDS = ['a', 'b', 'c', 'd']

/**
 * Runs a list of actions through the reducer from the first state.
 *
 * @param actions - What happens, in order.
 * @param isMotionReduced - Whether the person asked for less motion.
 * @returns The state after the last action.
 */
function run(
  actions: readonly RevealAction[],
  isMotionReduced = false,
): RevealState {
  return actions.reduce(revealReducer, initialRevealState(IDS, isMotionReduced))
}

test('every block is shown at the start, so that a page whose script never runs loses nothing', () => {
  // Arrange
  const state = initialRevealState(IDS, false)

  // Act
  const counts = countsOf(state)

  // Assert
  expect(counts).toEqual({ waiting: 0, revealing: 0, revealed: 4 })
  expect(phaseOf(state)).toBe('revealed')
})

test('arming hides the blocks below the fold, and leaves those in view shown', () => {
  // Arrange
  const state = run([{ type: 'arm', waitingIds: ['c', 'd'] }])

  // Act
  const counts = countsOf(state)

  // Assert
  expect(counts).toEqual({ waiting: 2, revealing: 0, revealed: 2 })
  expect(phaseOf(state)).toBe('waiting')
  expect(state.message).toBe('Waiting: 2 blocks below the fold.')
})

test('arming one block says block in the singular', () => {
  // Arrange
  const state = run([{ type: 'arm', waitingIds: ['d'] }])

  // Act
  const message = state.message

  // Assert
  expect(message).toBe('Waiting: 1 block below the fold.')
})

test('arming with no block below the fold changes nothing', () => {
  // Arrange
  const before = initialRevealState(IDS, false)

  // Act
  const after = revealReducer(before, { type: 'arm', waitingIds: [] })

  // Assert
  expect(after).toBe(before)
})

test('arming with less motion asked for hides nothing', () => {
  // Arrange
  const state = run([{ type: 'arm', waitingIds: ['c', 'd'] }], true)

  // Act
  const counts = countsOf(state)

  // Assert
  expect(counts).toEqual({ waiting: 0, revealing: 0, revealed: 4 })
  expect(phaseOf(state)).toBe('reduced-motion')
})

test('blocks that come into view together fade up one after another, in page order', () => {
  // Arrange
  const armed = run([{ type: 'arm', waitingIds: ['b', 'c', 'd'] }])

  // Act
  const state = revealReducer(armed, { type: 'enter', ids: ['d', 'b', 'c'] })

  // Assert
  expect(state.blocks.b).toEqual({ status: 'revealing', delayMs: 0 })
  expect(state.blocks.c).toEqual({ status: 'revealing', delayMs: 90 })
  expect(state.blocks.d).toEqual({ status: 'revealing', delayMs: 180 })
  expect(phaseOf(state)).toBe('revealing')
  expect(state.message).toBe('Revealing 3 blocks.')
})

test('a long run of blocks that come in together never waits more than three steps', () => {
  // Arrange
  const ids = ['a', 'b', 'c', 'd', 'e', 'f']
  const armed = revealReducer(initialRevealState(ids, false), {
    type: 'arm',
    waitingIds: ids,
  })

  // Act
  const state = revealReducer(armed, { type: 'enter', ids })

  // Assert
  expect(state.blocks.d?.delayMs).toBe(270)
  expect(state.blocks.f?.delayMs).toBe(270)
})

test('a block that is not waiting does nothing when it comes into view again', () => {
  // Arrange
  const state = run([{ type: 'arm', waitingIds: ['c'] }])

  // Act
  const after = revealReducer(state, { type: 'enter', ids: ['a', 'b'] })

  // Assert
  expect(after).toBe(state)
})

test('with less motion asked for, a block that comes into view is shown at once', () => {
  // Arrange
  const waiting: RevealState = {
    ...initialRevealState(IDS, true),
    blocks: { c: { status: 'waiting', delayMs: 0 } },
  }

  // Act
  const after = revealReducer(waiting, { type: 'enter', ids: ['c'] })

  // Assert
  expect(after.blocks.c).toEqual({ status: 'revealed', delayMs: 0 })
  expect(after.message).toBe('Showing 1 block.')
})

test('the end of a fade turns a revealing block into a shown one', () => {
  // Arrange
  const revealing = run([
    { type: 'arm', waitingIds: ['c'] },
    { type: 'enter', ids: ['c'] },
  ])

  // Act
  const after = revealReducer(revealing, { type: 'settle', id: 'c' })

  // Assert
  expect(after.blocks.c).toEqual({ status: 'revealed', delayMs: 0 })
  expect(phaseOf(after)).toBe('revealed')
})

test('the end of a fade of a block that is no longer revealing changes nothing', () => {
  // Arrange
  const state = run([{ type: 'arm', waitingIds: ['c'] }])

  // Act
  const after = revealReducer(state, { type: 'settle', id: 'c' })

  // Assert
  expect(after).toBe(state)
})

test('with reveal once on, a block that leaves the view stays shown', () => {
  // Arrange
  const state = run([])

  // Act
  const after = revealReducer(state, { type: 'leave', ids: ['a', 'b'] })

  // Assert
  expect(after).toBe(state)
})

test('with reveal every time, a block that leaves the view waits again and fades up the next time', () => {
  // Arrange
  const everyTime = run([{ type: 'once', isOnce: false }])

  // Act
  const hidden = revealReducer(everyTime, { type: 'leave', ids: ['a'] })
  const back = revealReducer(hidden, { type: 'enter', ids: ['a'] })

  // Assert
  expect(hidden.blocks.a).toEqual({ status: 'waiting', delayMs: 0 })
  expect(hidden.message).toBe('Hid 1 block again.')
  expect(back.blocks.a).toEqual({ status: 'revealing', delayMs: 0 })
})

test('with reveal every time, a block that is already waiting is not hidden again', () => {
  // Arrange
  const state = run([
    { type: 'once', isOnce: false },
    { type: 'arm', waitingIds: ['d'] },
  ])

  // Act
  const after = revealReducer(state, { type: 'leave', ids: ['d'] })

  // Assert
  expect(after).toBe(state)
})

test('with reveal every time and less motion asked for, no block hides when it leaves', () => {
  // Arrange
  const state = run([{ type: 'once', isOnce: false }], true)

  // Act
  const after = revealReducer(state, { type: 'leave', ids: ['a'] })

  // Assert
  expect(after).toBe(state)
})

test('the switch says in words which way it is set', () => {
  // Arrange
  const state = run([])

  // Act
  const everyTime = revealReducer(state, { type: 'once', isOnce: false })
  const once = revealReducer(everyTime, { type: 'once', isOnce: true })

  // Assert
  expect(everyTime.message).toBe(
    'Reveal every time: a block hides when it leaves and fades up when it comes back.',
  )
  expect(once.message).toBe(
    'Reveal once: a block stays shown after it has come in.',
  )
})

test('replay makes every block wait again and counts the replay', () => {
  // Arrange
  const state = run([])

  // Act
  const after = revealReducer(state, { type: 'replay' })

  // Assert
  expect(countsOf(after)).toEqual({ waiting: 4, revealing: 0, revealed: 0 })
  expect(after.replayCount).toBe(1)
  expect(after.message).toBe(
    'Replay: every block waits again, and the first ones fade up from the top.',
  )
})

test('replay with less motion asked for changes no block and says so', () => {
  // Arrange
  const state = run([], true)

  // Act
  const after = revealReducer(state, { type: 'replay' })

  // Assert
  expect(countsOf(after)).toEqual({ waiting: 0, revealing: 0, revealed: 4 })
  expect(after.replayCount).toBe(1)
  expect(after.message).toBe(
    'Replay changes nothing with less motion: every block stays shown.',
  )
})

test('asking for less motion shows every waiting block at once, and asking for motion again leaves them', () => {
  // Arrange
  const waiting = run([{ type: 'arm', waitingIds: ['c', 'd'] }])

  // Act
  const reduced = revealReducer(waiting, { type: 'motion', isReduced: true })
  const motionBack = revealReducer(reduced, {
    type: 'motion',
    isReduced: false,
  })

  // Assert
  expect(countsOf(reduced)).toEqual({ waiting: 0, revealing: 0, revealed: 4 })
  expect(phaseOf(reduced)).toBe('reduced-motion')
  expect(reduced.message).toBe('Less motion: every block is shown at once.')
  expect(phaseOf(motionBack)).toBe('revealed')
})

test('the trigger line stands a little above the bottom of the container', () => {
  // Arrange
  const container = { top: 100, bottom: 500 }

  // Act
  const line = triggerLineOf(container)

  // Assert
  expect(line).toBe(452)
})

test('the blocks whose top edge is below the line are the ones picked', () => {
  // Arrange
  const tops = [
    { id: 'a', top: 20 },
    { id: 'b', top: 452 },
    { id: 'c', top: 453 },
    { id: 'd', top: 900 },
  ]

  // Act
  const ids = blocksBelowLine(tops, 452)

  // Assert
  expect(ids).toEqual(['c', 'd'])
})

test('a block the state does not know is shown, as every block is before the script runs', () => {
  // Arrange
  const state = initialRevealState(IDS, false)

  // Act
  const known = blockStateOf(state, 'a')
  const unknown = blockStateOf(state, 'zzz')

  // Assert
  expect(known).toEqual({ status: 'revealed', delayMs: 0 })
  expect(unknown).toEqual({ status: 'revealed', delayMs: 0 })
})
