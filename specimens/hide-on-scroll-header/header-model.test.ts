import { expect, test } from 'vitest'

import {
  headerReducer,
  initialHeaderState,
  isHeaderVisible,
  phaseOf,
  wantsShownAfter,
} from './header-model.ts'
import type { HeaderAction, HeaderState } from './header-model.ts'

/**
 * Runs a list of actions through the reducer from the first state.
 *
 * @param actions - What happens, in order.
 * @param isMotionReduced - Whether the person asked for less motion.
 * @returns The state after the last action.
 */
function run(
  actions: readonly HeaderAction[],
  isMotionReduced = false,
): HeaderState {
  return actions.reduce(headerReducer, initialHeaderState(isMotionReduced))
}

/**
 * Builds a scroll action on a page 2000 px long below its window.
 *
 * @param top - The offset the page reports.
 * @returns The action.
 */
function scroll(top: number): HeaderAction {
  return { type: 'scroll', top, maxTop: 2000 }
}

test('the header starts shown at the top of the page, named At the top', () => {
  // Arrange
  const state = initialHeaderState(false)

  // Act
  const phase = phaseOf(state)

  // Assert
  expect(phase).toBe('at-top')
  expect(isHeaderVisible(state)).toBe(true)
})

test('a small nudge at the top leaves the header where it is', () => {
  // Arrange
  const actions = [scroll(3)]

  // Act
  const state = run(actions)

  // Assert
  expect(phaseOf(state)).toBe('at-top')
  expect(state.isSliding).toBe(false)
})

test('scrolling down past the first screen starts the header sliding out, and the slide ends in Hidden', () => {
  // Arrange
  const down = run([scroll(40), scroll(200)])

  // Act
  const whileSliding = phaseOf(down)
  const afterSlide = phaseOf(headerReducer(down, { type: 'slid' }))

  // Assert
  expect(whileSliding).toBe('hiding')
  expect(afterSlide).toBe('hidden')
})

test('the first run of scrolling up brings the header back from far down the page', () => {
  // Arrange
  const hidden = headerReducer(run([scroll(400)]), { type: 'slid' })

  // Act
  const returning = headerReducer(hidden, scroll(380))
  const settled = headerReducer(returning, { type: 'slid' })

  // Assert
  expect(phaseOf(hidden)).toBe('hidden')
  expect(phaseOf(returning)).toBe('returning')
  expect(phaseOf(settled)).toBe('shown')
})

test('a bounce of a few pixels up does not bring the header back', () => {
  // Arrange
  const hidden = headerReducer(run([scroll(400)]), { type: 'slid' })

  // Act
  const bounced = headerReducer(hidden, scroll(395))

  // Assert
  expect(phaseOf(bounced)).toBe('hidden')
  expect(bounced.isSliding).toBe(false)
})

test('the run of scrolling up adds up over several small moves until it is long enough', () => {
  // Arrange
  const hidden = headerReducer(run([scroll(400)]), { type: 'slid' })

  // Act
  const afterFirst = headerReducer(hidden, scroll(396))
  const afterSecond = headerReducer(afterFirst, scroll(392))
  const afterThird = headerReducer(afterSecond, scroll(388))

  // Assert
  expect(phaseOf(afterSecond)).toBe('hidden')
  expect(phaseOf(afterThird)).toBe('returning')
})

test('turning round starts a new run, so that a long scroll up before does not count', () => {
  // Arrange
  const hidden = headerReducer(run([scroll(400)]), { type: 'slid' })
  const goingUp = headerReducer(hidden, scroll(396))

  // Act
  const turned = headerReducer(goingUp, scroll(398))
  const upAgain = headerReducer(turned, scroll(394))

  // Assert
  expect(turned.travelPx).toBe(2)
  expect(phaseOf(upAgain)).toBe('hidden')
})

test('a scroll that does not move the page changes nothing', () => {
  // Arrange
  const state = run([scroll(400)])

  // Act
  const same = headerReducer(state, scroll(400))

  // Assert
  expect(same).toBe(state)
})

test('an offset past the end of the page is held at the end, so a rubber band does not bring the header back', () => {
  // Arrange
  const atEnd = headerReducer(
    headerReducer(run([scroll(1990)]), { type: 'slid' }),
    { type: 'scroll', top: 2500, maxTop: 2000 },
  )

  // Act
  const bounced = headerReducer(atEnd, {
    type: 'scroll',
    top: 2300,
    maxTop: 2000,
  })

  // Assert
  expect(atEnd.scrollTop).toBe(2000)
  expect(bounced.scrollTop).toBe(2000)
  expect(phaseOf(bounced)).toBe('hidden')
})

test('a negative offset, as a rubber band at the top gives, is held at the top', () => {
  // Arrange
  const scrolled = run([scroll(400)])

  // Act
  const state = headerReducer(scrolled, {
    type: 'scroll',
    top: -30,
    maxTop: 2000,
  })

  // Assert
  expect(state.scrollTop).toBe(0)
  expect(phaseOf(state)).toBe('returning')
})

test('a page with no room to scroll never hides the header', () => {
  // Arrange
  const action: HeaderAction = { type: 'scroll', top: 50, maxTop: -10 }

  // Act
  const state = run([action])

  // Assert
  expect(state.scrollTop).toBe(0)
  expect(phaseOf(state)).toBe('at-top')
})

test('focus inside the header keeps it on screen after a scroll down, named Pinned by focus', () => {
  // Arrange
  const state = run([{ type: 'focus', isInside: true }, scroll(400)])

  // Act
  const phase = phaseOf(state)

  // Assert
  expect(phase).toBe('pinned-by-focus')
  expect(isHeaderVisible(state)).toBe(true)
  expect(state.wantsShown).toBe(false)
})

test('focus that enters a hidden header slides it back in, and leaving slides it out again', () => {
  // Arrange
  const hidden = headerReducer(run([scroll(400)]), { type: 'slid' })

  // Act
  const entered = headerReducer(hidden, { type: 'focus', isInside: true })
  const left = headerReducer(headerReducer(entered, { type: 'slid' }), {
    type: 'focus',
    isInside: false,
  })

  // Assert
  expect(phaseOf(entered)).toBe('pinned-by-focus')
  expect(entered.isSliding).toBe(true)
  expect(phaseOf(left)).toBe('hiding')
})

test('an open menu keeps the header on screen and outranks focus, named Pinned by a menu', () => {
  // Arrange
  const state = run([
    { type: 'focus', isInside: true },
    { type: 'menu', isOpen: true },
    scroll(600),
  ])

  // Act
  const phase = phaseOf(state)

  // Assert
  expect(phase).toBe('pinned-by-menu')
  expect(isHeaderVisible(state)).toBe(true)
})

test('closing the menu with focus still inside keeps the header pinned by focus', () => {
  // Arrange
  const open = run([
    { type: 'focus', isInside: true },
    { type: 'menu', isOpen: true },
    scroll(600),
  ])

  // Act
  const closed = headerReducer(open, { type: 'menu', isOpen: false })

  // Assert
  expect(phaseOf(closed)).toBe('pinned-by-focus')
})

test('with less motion asked for, the header goes and comes back at once and is never sliding', () => {
  // Arrange
  const down = run([scroll(400)], true)

  // Act
  const up = headerReducer(down, scroll(380))

  // Assert
  expect(phaseOf(down)).toBe('hidden')
  expect(down.isSliding).toBe(false)
  expect(phaseOf(up)).toBe('shown')
  expect(up.isSliding).toBe(false)
})

test('asking for less motion in the middle of a slide ends the slide', () => {
  // Arrange
  const sliding = run([scroll(400)])

  // Act
  const reduced = headerReducer(sliding, { type: 'motion', isReduced: true })

  // Assert
  expect(phaseOf(sliding)).toBe('hiding')
  expect(phaseOf(reduced)).toBe('hidden')
})

test('the top of the page wants the header whatever the scroll did before', () => {
  // Arrange
  const wanted = wantsShownAfter(false, 'up', 1, 2)

  // Act
  const notWanted = wantsShownAfter(true, 'down', 500, 300)

  // Assert
  expect(wanted).toBe(true)
  expect(notWanted).toBe(false)
})

test('a run down inside the first screen leaves the header wanted', () => {
  // Arrange
  const inside = wantsShownAfter(true, 'down', 50, 60)

  // Act
  const past = wantsShownAfter(true, 'down', 50, 80)

  // Assert
  expect(inside).toBe(true)
  expect(past).toBe(false)
})
