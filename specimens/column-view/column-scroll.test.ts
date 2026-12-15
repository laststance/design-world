import { expect, test } from 'vitest'

import { edgesWithMoreOf, scrollLeftFor } from './column-scroll.ts'

test('the strip scrolls to keep the newest column whole at its right edge, with the focused column clear of the fade at the left, at the widths the view has from the 342 px stage to a laptop', () => {
  // Arrange
  // The view opens on three columns of 144 px, the focus in the second: 432 px of columns
  const opening = { focusedLeft: 144, newestRight: 432 }

  // Act
  const stage = scrollLeftFor({ ...opening, clientWidth: 310 })
  const phone = scrollLeftFor({ ...opening, clientWidth: 358 })
  const tablet = scrollLeftFor({ ...opening, clientWidth: 670 })
  const laptop = scrollLeftFor({ ...opening, clientWidth: 1100 })

  // Assert
  expect(stage).toBe(122)
  expect(phone).toBe(74)
  expect(tablet).toBe(0)
  expect(laptop).toBe(0)
})

test('where the focused and the newest column cannot both stand whole, the focused column wins and stands just clear of the fade', () => {
  // Arrange
  // After Left twice the focus stands in the second of five columns, 720 px of them, in the stage's 310 px
  const place = { focusedLeft: 144, newestRight: 720, clientWidth: 310 }

  // Act
  const scrolled = scrollLeftFor(place)

  // Assert
  expect(scrolled).toBe(128)
})

test('the strip fades the edges past which columns lie, and neither at the start and the end of a short path', () => {
  // Arrange
  // Act
  const atTheEnd = edgesWithMoreOf({
    scrollLeft: 122,
    clientWidth: 310,
    scrollWidth: 432,
  })
  const inTheMiddle = edgesWithMoreOf({
    scrollLeft: 128,
    clientWidth: 310,
    scrollWidth: 720,
  })
  const short = edgesWithMoreOf({
    scrollLeft: 0,
    clientWidth: 670,
    scrollWidth: 670,
  })
  const aFractionShort = edgesWithMoreOf({
    scrollLeft: 121.5,
    clientWidth: 310,
    scrollWidth: 432,
  })

  // Assert
  expect(atTheEnd).toEqual({ start: true, end: false })
  expect(inTheMiddle).toEqual({ start: true, end: true })
  expect(short).toEqual({ start: false, end: false })
  expect(aFractionShort).toEqual({ start: true, end: false })
})
