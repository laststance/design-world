// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test } from 'vitest'

import { isFootHeldByPinnedLayer } from './pinned-layer.ts'

/** The height of the frame's window in these tests: the 576px of a web variant's window. */
const WINDOW_HEIGHT_PX = 576

beforeEach(() => {
  // happy-dom lays nothing out: the window is as high as a web variant's
  Object.defineProperty(document.documentElement, 'clientHeight', {
    configurable: true,
    value: WINDOW_HEIGHT_PX,
  })
})

afterEach(() => {
  Reflect.deleteProperty(document.documentElement, 'clientHeight')
  document.body.replaceChildren()
})

/**
 * Gives an element the box a browser would lay it out in, from its top to its bottom in the window, across the window's
 * width.
 *
 * @param element - The element.
 * @param top - Its top, in the window's pixels.
 * @param bottom - Its bottom, in the window's pixels.
 */
function placeAt(element: Element, top: number, bottom: number): void {
  element.getBoundingClientRect = (): DOMRect =>
    new DOMRect(0, top, 1024, bottom - top)
}

/**
 * Builds a layer of the page with one button in it, both placed where the test says, and puts it in the page.
 *
 * @param style - The layer's own style: its position.
 * @param buttonBox - The button's top and bottom in the window.
 * @returns The layer and its button.
 */
function layerWithAButton(
  style: string,
  buttonBox: readonly [number, number],
): { readonly layer: HTMLElement; readonly button: HTMLButtonElement } {
  const layer = document.createElement('section')
  layer.setAttribute('style', style)
  placeAt(layer, buttonBox[0] - 16, buttonBox[1] + 16)
  const button = document.createElement('button')
  button.textContent = 'Manage cookies'
  placeAt(button, buttonBox[0], buttonBox[1])
  layer.append(button)
  document.body.append(layer)
  return { layer, button }
}

test('a notice docked at the page’s foot holds its button under the fade', () => {
  // Arrange
  layerWithAButton('position: sticky; bottom: 0px', [530, 574])

  // Act
  const isHeld = isFootHeldByPinnedLayer(document, window, 64)

  // Assert
  expect(isHeld).toBe(true)
})

test('a panel fixed to the window’s foot holds its last line under the fade', () => {
  // Arrange
  const panel = document.createElement('div')
  panel.setAttribute('style', 'position: fixed; bottom: 12px')
  placeAt(panel, 400, 564)
  const lastLine = document.createElement('p')
  lastLine.textContent = 'Change it here, then return to this page.'
  placeAt(lastLine, 520, 540)
  panel.append(lastLine)
  document.body.append(panel)

  // Act
  const isHeld = isFootHeldByPinnedLayer(document, window, 64)

  // Assert
  expect(isHeld).toBe(true)
})

test('a row deep inside a fixed sheet counts: the sheet pins every part inside it', () => {
  // Arrange
  const sheet = document.createElement('div')
  sheet.setAttribute('style', 'position: fixed; inset: 0px')
  placeAt(sheet, 0, 576)
  const body = document.createElement('div')
  placeAt(body, 200, 576)
  const row = document.createElement('div')
  const label = document.createElement('span')
  label.textContent = 'Parking'
  placeAt(label, 548, 568)
  row.append(label)
  body.append(row)
  sheet.append(body)
  document.body.append(sheet)

  // Act
  const isHeld = isFootHeldByPinnedLayer(document, window, 64)

  // Assert
  expect(isHeld).toBe(true)
})

test('the page’s own content in the band is what a reader scrolls to, and holds nothing', () => {
  // Arrange
  const paragraph = document.createElement('p')
  paragraph.textContent = 'The page goes on below.'
  placeAt(paragraph, 540, 600)
  document.body.append(paragraph)

  // Act
  const isHeld = isFootHeldByPinnedLayer(document, window, 64)

  // Assert
  expect(isHeld).toBe(false)
})

test('a heading that sticks by its top passes through the band as the page scrolls, and holds nothing', () => {
  // Arrange
  // A browser computes `auto` for a bottom that no rule sets; happy-dom computes nothing, so the test says it
  layerWithAButton('position: sticky; top: 0px; bottom: auto', [530, 574])

  // Act
  const isHeld = isFootHeldByPinnedLayer(document, window, 64)

  // Assert
  expect(isHeld).toBe(false)
})

test('a fixed layer with neither words nor a control in the band, such as a scrim, holds nothing', () => {
  // Arrange
  const scrim = document.createElement('div')
  scrim.setAttribute('style', 'position: fixed; inset: 0px')
  placeAt(scrim, 0, 576)
  document.body.append(scrim)

  // Act
  const isHeld = isFootHeldByPinnedLayer(document, window, 64)

  // Assert
  expect(isHeld).toBe(false)
})

test('a fixed layer whose parts all stand above the band, or that the page hides, holds nothing', () => {
  // Arrange
  layerWithAButton('position: fixed; top: 0px', [100, 144])
  const { button } = layerWithAButton(
    'position: fixed; bottom: 0px',
    [530, 574],
  )
  button.style.visibility = 'hidden'

  // Act
  const isHeld = isFootHeldByPinnedLayer(document, window, 64)

  // Assert
  expect(isHeld).toBe(false)
})

test('a card fixed to the window that scrolls inside itself holds nothing with the rows its scroll hides in the band, and holds a row it shows there', () => {
  // Arrange
  const card = document.createElement('div')
  card.setAttribute('style', 'position: fixed; overflow-y: auto')
  placeAt(card, 8, 216)
  const hiddenRow = document.createElement('button')
  hiddenRow.textContent = 'Reset position'
  placeAt(hiddenRow, 521, 569)
  card.append(hiddenRow)
  document.body.append(card)
  const tallCard = document.createElement('div')
  tallCard.setAttribute('style', 'position: fixed; overflow-y: auto')
  placeAt(tallCard, 300, 560)
  const shownRow = document.createElement('button')
  shownRow.textContent = 'Quit'
  placeAt(shownRow, 530, 578)

  // Act
  const withTheHiddenRow = isFootHeldByPinnedLayer(document, window, 64)
  tallCard.append(shownRow)
  document.body.append(tallCard)
  const withAShownRow = isFootHeldByPinnedLayer(document, window, 64)

  // Assert
  expect([withTheHiddenRow, withAShownRow]).toEqual([false, true])
})

test('the band is as high as the fade in the frame’s own pixels: a part 70px above the foot is under the fade of a frame drawn at 0.85', () => {
  // Arrange
  layerWithAButton('position: fixed; bottom: 0px', [470, 506])

  // Act
  const atItsOwnSize = isFootHeldByPinnedLayer(document, window, 64)
  const drawnAtAScaleOf085 = isFootHeldByPinnedLayer(
    document,
    window,
    64 / 0.85,
  )

  // Assert
  expect([atItsOwnSize, drawnAtAScaleOf085]).toEqual([false, true])
})
