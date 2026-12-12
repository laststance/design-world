// @vitest-environment happy-dom
import { afterEach, expect, onTestFinished, test } from 'vitest'

import {
  isFootTaken,
  isPageHeld,
  watchEntryLinkRoom,
} from './entry-link-room.ts'

afterEach(() => {
  document.body.replaceChildren()
  document.body.removeAttribute('style')
  document.documentElement.removeAttribute('style')
})

/**
 * Puts the band with its pill at the page's end, as the specimen host renders it.
 *
 * @returns The band.
 */
function bandInThePage(): HTMLElement {
  const band = document.createElement('nav')
  const pill = document.createElement('a')
  pill.href = '/atlas/components/drawer?variant=drawer--push'
  pill.textContent = '← Drawer'
  band.append(pill)
  document.body.append(band)
  return band
}

/**
 * Has the browser answer every point with the elements given, topmost first: happy-dom lays nothing out.
 *
 * @param elements - What stands at every point of the window.
 */
function everyPointHolds(elements: readonly Element[]): void {
  Reflect.set(document, 'elementsFromPoint', () => [...elements])
  onTestFinished(() => {
    Reflect.deleteProperty(document, 'elementsFromPoint')
  })
}

// protects=a specimen whose dialog locks the page keeps the pill out of reach, as the layer wins (#886);
// fails_when=a lock on <body> or on <html> goes unseen; no_claim=which element Base UI locks, which the browser decides
// (Base UI writes `overflowY` and `overflowX` on it, as these tests do)
test('says the page is held while its scroll is locked on the body, and on the root when the root scrolls on its own', () => {
  // Arrange
  const free = isPageHeld(window)

  // Act
  document.body.style.overflowY = 'hidden'
  const heldByBody = isPageHeld(window)
  document.body.removeAttribute('style')
  document.documentElement.style.overflowY = 'clip'
  const heldByRoot = isPageHeld(window)

  // Assert
  expect([free, heldByBody, heldByRoot]).toEqual([false, true, true])
})

// protects=the pill never stands under a bar fixed to the window's foot (#886); fails_when=a fixed layer, or an element
// inside one, at the pill's place goes unseen, or the band itself counts as a layer; no_claim=where the browser draws
test('says the foot is taken by an element fixed to the window, or one inside it, and never by the band itself', () => {
  // Arrange
  const band = bandInThePage()
  const bar = document.createElement('div')
  bar.style.position = 'fixed'
  const button = document.createElement('button')
  bar.append(button)
  const words = document.createElement('p')
  document.body.append(bar, words)

  // Act
  everyPointHolds([button, bar, document.body])
  const underAButtonOfABar = isFootTaken(window, band, 120)
  everyPointHolds([band.firstElementChild ?? band, band, document.body])
  const underThePillAlone = isFootTaken(window, band, 120)
  everyPointHolds([words, document.body])
  const underWordsInTheFlow = isFootTaken(window, band, 120)

  // Assert
  expect([underAButtonOfABar, underThePillAlone, underWordsInTheFlow]).toEqual([
    true,
    false,
    false,
  ])
})

// protects=the band leaves while a dialog holds the page and comes back once it has gone, so that the layer wins and
// the pill returns (#886); fails_when=the band stays while the page is locked, or never comes back
test('takes the band out of the page while a layer locks it, and puts it back once the lock is gone', async () => {
  // Arrange
  const band = bandInThePage()
  everyPointHolds([document.body])
  const stop = watchEntryLinkRoom(window, band)
  onTestFinished(stop)
  const atFirst = band.hidden

  // Act
  document.body.style.overflowY = 'hidden'
  await Promise.resolve()
  const whileHeld = band.hidden
  document.body.removeAttribute('style')
  await Promise.resolve()
  const onceLet = band.hidden

  // Assert
  expect([atFirst, whileHeld, onceLet]).toEqual([false, true, false])
})
