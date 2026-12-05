// @vitest-environment happy-dom
import { expect, test } from 'vitest'

import { isOutsideBlock } from './rotation-dom.ts'

test('focus coming from or going to a control outside the block, or to nowhere, crosses its edge', () => {
  // Arrange
  const block = document.createElement('div')
  const inside = block.appendChild(document.createElement('button'))
  const outside = document.createElement('button')
  document.body.append(block, outside)

  // Act
  const toOutside = isOutsideBlock(block, outside)
  const toInside = isOutsideBlock(block, inside)
  const toNowhere = isOutsideBlock(block, null)
  const toWindow = isOutsideBlock(block, window)

  // Assert
  expect(toOutside).toBe(true)
  expect(toInside).toBe(false)
  expect(toNowhere).toBe(true)
  expect(toWindow).toBe(true)
  document.body.replaceChildren()
})
