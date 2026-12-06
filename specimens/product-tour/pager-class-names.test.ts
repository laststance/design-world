import { expect, test } from 'vitest'

import { BACKDROP_CLASS } from '../shared/modal-class-names.ts'

import { TOUR_LAYER_CLASS } from './pager-class-names.ts'

test('the layer that holds the tour card fades over the backdrop duration of 300ms in and 150ms out, so that the card and the dimming arrive and leave together', () => {
  // Arrange
  const fadeOfTheBackdrop = [
    'motion-safe:duration-300',
    'motion-safe:data-ending-style:duration-150',
  ]

  // Act
  const backdropHolds = fadeOfTheBackdrop.map((name) =>
    BACKDROP_CLASS.split(' ').includes(name),
  )
  const layerHolds = fadeOfTheBackdrop.map((name) =>
    TOUR_LAYER_CLASS.split(' ').includes(name),
  )

  // Assert
  expect(backdropHolds).toEqual([true, true])
  expect(layerHolds).toEqual([true, true])
})

test('the layer that holds the tour card fades on the backdrop curve cubic-bezier(0.16, 1, 0.3, 1), not on the default curve', () => {
  // Arrange
  const curve = 'motion-safe:ease-[cubic-bezier(0.16,1,0.3,1)]'

  // Act
  const backdropClasses = BACKDROP_CLASS.split(' ')
  const layerClasses = TOUR_LAYER_CLASS.split(' ')

  // Assert
  expect(backdropClasses).toContain(curve)
  expect(layerClasses).toContain(curve)
})
