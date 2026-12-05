// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { planColumns } from './odometer-model.ts'
import { startRolls } from './roll-dom.ts'

/** What the fake `animate` was asked for. */
interface Started {
  readonly target: Element
  readonly keyframes: Keyframe[]
  readonly options: KeyframeAnimationOptions
}

let started: Started[] = []

beforeEach(() => {
  started = []
  // happy-dom has no Web Animations: the fake keeps what it was asked for and hands back a finished animation
  Object.defineProperty(Element.prototype, 'animate', {
    configurable: true,
    writable: true,
    value: function animate(
      this: Element,
      keyframes: Keyframe[],
      options: KeyframeAnimationOptions,
    ) {
      started.push({ target: this, keyframes, options })
      return { finished: Promise.resolve(), cancel: vi.fn() }
    },
  })
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    right: 40,
    bottom: 60,
    width: 40,
    height: 60,
    toJSON: () => ({}),
  })
})

afterEach(() => {
  document.body.replaceChildren()
  vi.restoreAllMocks()
  Reflect.deleteProperty(Element.prototype, 'animate')
})

/**
 * Builds the reels of a plan the way the specimen draws them: a column element for each place, each with a strip, except
 * the places named in `withoutStrip` and `withoutColumn`.
 *
 * @param places - The places to draw, from the left.
 * @param withoutStrip - Places whose column has no strip.
 * @returns The element that holds the columns.
 */
function reelsOf(
  places: readonly number[],
  withoutStrip: readonly number[] = [],
): HTMLElement {
  const reels = document.body.appendChild(document.createElement('span'))
  // One column for each place
  for (const place of places) {
    const column = reels.appendChild(document.createElement('span'))
    column.setAttribute('data-column', String(place))
    // A column without a strip has nothing to roll
    if (!withoutStrip.includes(place)) {
      column
        .appendChild(document.createElement('span'))
        .setAttribute('data-strip', '')
    }
  }
  return reels
}

test('a column whose digit changes rolls its strip from the start cell to the end cell, the ones first', () => {
  // Arrange
  const reels = reelsOf([3, 2, 1, 0])

  // Act
  const animations = startRolls(reels, planColumns(1248, 1249, true))

  // Assert
  expect(animations).toHaveLength(1)
  expect(started).toHaveLength(1)
  expect(started[0]?.keyframes).toEqual([
    { transform: 'translateY(-0em)' },
    { transform: 'translateY(-1.1em)' },
  ])
  expect(started[0]?.options).toMatchObject({
    duration: 600,
    delay: 0,
    fill: 'both',
  })
})

test('each column to the left waits a little longer than the one at its right', () => {
  // Arrange
  const reels = reelsOf([3, 2, 1, 0])

  // Act
  startRolls(reels, planColumns(1999, 2000, true))

  // Assert
  expect(started.map((entry) => entry.options.delay)).toEqual([90, 60, 30, 0])
})

test('a column that comes in opens its width from nothing to its own width while it rolls', () => {
  // Arrange
  const reels = reelsOf([3, 2, 1, 0])

  // Act
  startRolls(reels, planColumns(999, 1000, true))
  const widths = started
    .filter((entry) => entry.keyframes.some((frame) => 'width' in frame))
    .map((entry) => entry.keyframes)

  // Assert
  expect(widths).toEqual([[{ width: '0px' }, { width: '40px' }]])
})

test('a column that goes closes its width from its own width to nothing while it rolls', () => {
  // Arrange
  const reels = reelsOf([3, 2, 1, 0])

  // Act
  startRolls(reels, planColumns(1000, 999, true))
  const widths = started
    .filter((entry) => entry.keyframes.some((frame) => 'width' in frame))
    .map((entry) => entry.keyframes)

  // Assert
  expect(widths).toEqual([[{ width: '40px' }, { width: '0px' }]])
})

test('a column that is not on the page, or has no strip, starts nothing and does not fail', () => {
  // Arrange
  const reels = reelsOf([0], [0])

  // Act
  const animations = startRolls(reels, planColumns(8, 19, true))

  // Assert
  expect(animations).toEqual([])
  expect(started).toEqual([])
})
