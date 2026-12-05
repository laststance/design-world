// @vitest-environment happy-dom
import { afterEach, expect, test } from 'vitest'

import { placeCaretAtTextOffset, textOffsetOfCaret } from './caret-position.ts'

afterEach(() => {
  document.body.replaceChildren()
  document.getSelection()?.removeAllRanges()
})

/**
 * Puts a region with some markup on the page, so that a selection can stand in it.
 *
 * @param markup - The region's inner markup, parsed in a document of its own.
 * @returns The region.
 */
function regionOf(markup: string): HTMLElement {
  const region = document.body.appendChild(document.createElement('div'))
  region.replaceChildren(
    ...new DOMParser().parseFromString(markup, 'text/html').body.childNodes,
  )
  return region
}

test('the caret is measured in characters from the start of the region, across blocks and marks', () => {
  // Arrange
  const region = regionOf('<p>One <b>two</b></p><p>Three</p>')
  const three = region.querySelector('p:last-child')?.firstChild
  // The second paragraph holds a text node
  if (three === undefined || three === null) {
    throw new Error('The region has no second paragraph.')
  }
  document.getSelection()?.collapse(three, 2)

  // Act
  const offset = textOffsetOfCaret(region)

  // Assert
  expect(offset).toBe(9)
})

test('a stretch of selected text, a selection outside the region and no selection at all have no place to keep', () => {
  // Arrange
  const region = regionOf('<p>One</p>')
  const outside = document.body.appendChild(document.createElement('p'))
  outside.textContent = 'Elsewhere'

  // Act
  const none = textOffsetOfCaret(region)
  document.getSelection()?.selectAllChildren(region)
  const stretch = textOffsetOfCaret(region)
  document.getSelection()?.collapse(outside.firstChild, 3)
  const elsewhere = textOffsetOfCaret(region)

  // Assert
  expect([none, stretch, elsewhere]).toEqual([null, null, null])
})

test('the caret is put back in the text node that holds the character, after the text moved into new blocks', () => {
  // Arrange
  const region = regionOf('<ul><li>One</li><li>Two</li></ul>')

  // Act
  placeCaretAtTextOffset(region, 5)
  const selection = document.getSelection()

  // Assert
  expect(selection?.anchorNode?.textContent).toBe('Two')
  expect(selection?.anchorOffset).toBe(2)
})

test('a place past the end of the text leaves the selection alone', () => {
  // Arrange
  const region = regionOf('<p>One</p>')

  // Act
  placeCaretAtTextOffset(region, 40)

  // Assert
  expect(document.getSelection()?.anchorNode).toBeNull()
})
