// @vitest-environment happy-dom
import { expect, onTestFinished, test } from 'vitest'

import { scrollRegionsByKey } from './scroll-region-keys.ts'

/**
 * Mounts an element in `document.body` and reports metrics so happy-dom tests exercise sideways overflow.
 *
 * @param options - Role, `overflowX`, `clientWidth`, `scrollWidth`, and initial `scrollLeft`.
 * @returns The mounted element and a cleanup hook registered with `onTestFinished`.
 */
function mountRegion(options: {
  readonly role?: string
  readonly overflowX?: string
  readonly clientWidth?: number
  readonly scrollWidth?: number
  readonly scrollLeft?: number
}): HTMLElement {
  const element = document.createElement('div')
  // Assign role when requested so non-region elements can also be tested
  if (options.role !== undefined) {
    element.setAttribute('role', options.role)
  }
  element.tabIndex = 0
  element.style.overflowX = options.overflowX ?? 'auto'
  Object.defineProperty(element, 'clientWidth', {
    configurable: true,
    value: options.clientWidth ?? 300,
  })
  Object.defineProperty(element, 'scrollWidth', {
    configurable: true,
    value: options.scrollWidth ?? 700,
  })
  element.scrollLeft = options.scrollLeft ?? 0
  document.body.append(element)
  onTestFinished(() => {
    element.remove()
  })
  return element
}

test('moves scrollLeft on ArrowRight, ArrowLeft, Home, and End for a focused horizontal region', () => {
  // Arrange
  const disconnect = scrollRegionsByKey(window)
  onTestFinished(disconnect)
  const region = mountRegion({
    role: 'region',
    clientWidth: 300,
    scrollWidth: 700,
  })

  // Act
  const rightEvent = new KeyboardEvent('keydown', {
    key: 'ArrowRight',
    bubbles: true,
    cancelable: true,
  })
  region.dispatchEvent(rightEvent)
  const afterRight = region.scrollLeft

  const endEvent = new KeyboardEvent('keydown', {
    key: 'End',
    bubbles: true,
    cancelable: true,
  })
  region.dispatchEvent(endEvent)
  const afterEnd = region.scrollLeft

  const leftEvent = new KeyboardEvent('keydown', {
    key: 'ArrowLeft',
    bubbles: true,
    cancelable: true,
  })
  region.dispatchEvent(leftEvent)
  const afterLeft = region.scrollLeft

  const homeEvent = new KeyboardEvent('keydown', {
    key: 'Home',
    bubbles: true,
    cancelable: true,
  })
  region.dispatchEvent(homeEvent)
  const afterHome = region.scrollLeft

  // Assert
  expect(rightEvent.defaultPrevented).toBe(true)
  expect(afterRight).toBe(48)
  expect(endEvent.defaultPrevented).toBe(true)
  expect(afterEnd).toBe(400)
  expect(leftEvent.defaultPrevented).toBe(true)
  expect(afterLeft).toBe(352)
  expect(homeEvent.defaultPrevented).toBe(true)
  expect(afterHome).toBe(0)
})

test('ignores non-region elements, regions without overflow, modifier keys, and already handled events', () => {
  // Arrange
  const disconnect = scrollRegionsByKey(window)
  onTestFinished(disconnect)
  const plainDiv = mountRegion({ scrollLeft: 10 })
  const narrowRegion = mountRegion({
    role: 'region',
    clientWidth: 400,
    scrollWidth: 400,
    scrollLeft: 0,
  })
  const overflowRegion = mountRegion({ role: 'region', scrollLeft: 20 })

  // Act
  const plainEvent = new KeyboardEvent('keydown', {
    key: 'ArrowRight',
    bubbles: true,
    cancelable: true,
  })
  plainDiv.dispatchEvent(plainEvent)

  const narrowEvent = new KeyboardEvent('keydown', {
    key: 'ArrowRight',
    bubbles: true,
    cancelable: true,
  })
  narrowRegion.dispatchEvent(narrowEvent)

  const modifiedEvent = new KeyboardEvent('keydown', {
    key: 'ArrowRight',
    ctrlKey: true,
    bubbles: true,
    cancelable: true,
  })
  overflowRegion.dispatchEvent(modifiedEvent)

  const handledEvent = new KeyboardEvent('keydown', {
    key: 'ArrowRight',
    bubbles: true,
    cancelable: true,
  })
  handledEvent.preventDefault()
  overflowRegion.dispatchEvent(handledEvent)

  // Assert
  expect(plainEvent.defaultPrevented).toBe(false)
  expect(plainDiv.scrollLeft).toBe(10)
  expect(narrowEvent.defaultPrevented).toBe(false)
  expect(narrowRegion.scrollLeft).toBe(0)
  expect(modifiedEvent.defaultPrevented).toBe(false)
  expect(overflowRegion.scrollLeft).toBe(20)
})

test('stops handling keys once disconnected', () => {
  // Arrange
  const disconnect = scrollRegionsByKey(window)
  const region = mountRegion({ role: 'region', scrollLeft: 0 })

  // Act
  disconnect()
  const event = new KeyboardEvent('keydown', {
    key: 'ArrowRight',
    bubbles: true,
    cancelable: true,
  })
  region.dispatchEvent(event)

  // Assert
  expect(event.defaultPrevented).toBe(false)
  expect(region.scrollLeft).toBe(0)
})
