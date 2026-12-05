import { expect, test } from 'vitest'

import {
  activePresetIdOf,
  backdropStyleOf,
  currentImageOf,
  imageNameOf,
  initialWellState,
  MAX_IMAGE_BYTES,
  paneColorOf,
  summaryOf,
  validateImageFile,
  wellReducer,
} from './background-model.ts'
import type { WellAction, WellState } from './background-model.ts'

/**
 * Runs a list of actions over the starting state.
 *
 * @param actions - What the reader does, in order.
 * @returns The state after the last action.
 */
function after(...actions: readonly WellAction[]): WellState {
  return actions.reduce(wellReducer, initialWellState())
}

test('the settings start on the Dunes picture, laid to fill, centred, with the panes dark at 60 per cent', () => {
  // Arrange
  const state = initialWellState()

  // Act
  const image = currentImageOf(state)

  // Assert
  expect(image?.name).toBe('Dunes')
  expect(state.fit).toBe('fill')
  expect(state.position).toBe('center')
  expect(state.theme).toBe('dark')
  expect(state.opacity).toBe(60)
})

test('choosing None or pressing Remove leaves no background picture and says so, and choosing a picture brings it back', () => {
  // Arrange
  const none = after({ type: 'choose', id: null })

  // Act
  const removed = after({ type: 'remove' })
  const back = wellReducer(none, { type: 'choose', id: 'meadow' })

  // Assert
  expect(none.imageId).toBeNull()
  expect(none.message).toBe('No background picture.')
  expect(removed.message).toBe('Background picture removed.')
  expect(summaryOf(removed)).toBe('No background picture')
  expect(back.message).toBe('Background picture: Meadow.')
})

test('the layout and the position are kept and each names itself in the live message', () => {
  // Arrange
  const state = after(
    { type: 'fit', fit: 'tile' },
    { type: 'position', position: 'left' },
  )

  // Act
  const style = backdropStyleOf(state)

  // Assert
  expect(state.fit).toBe('tile')
  expect(state.message).toBe('Position: left.')
  expect(style.backgroundRepeat).toBe('repeat')
  expect(style.backgroundSize).toBe('120px')
  expect(style.backgroundPosition).toBe('left center')
})

test('Fill crops the picture to cover its box, Fit shows it whole and a state with no picture gives a plain box', () => {
  // Arrange
  const fill = backdropStyleOf(after({ type: 'fit', fit: 'fill' }))
  const fit = backdropStyleOf(after({ type: 'fit', fit: 'fit' }))
  const plain = backdropStyleOf(after({ type: 'remove' }))

  // Act
  const plainHasPicture = 'backgroundImage' in plain

  // Assert
  expect(fill.backgroundSize).toBe('cover')
  expect(fit.backgroundSize).toBe('contain')
  expect(fit.backgroundRepeat).toBe('no-repeat')
  expect(plainHasPicture).toBe(false)
})

test('the opacity is kept between 30 and 100, and Reset brings it back to 60', () => {
  // Arrange
  const low = after({ type: 'opacity', opacity: 5 })
  const high = after({ type: 'opacity', opacity: 400 })

  // Act
  const reset = wellReducer(low, { type: 'resetOpacity' })

  // Assert
  expect(low.opacity).toBe(30)
  expect(high.opacity).toBe(100)
  expect(reset.opacity).toBe(60)
  expect(reset.message).toBe('Panel opacity reset to 60%.')
})

test('a preset sets the picture, the colours and the opacity together, and an unknown preset changes nothing', () => {
  // Arrange
  const sunny = after({ type: 'preset', id: 'sunny' })

  // Act
  const unknown = wellReducer(sunny, { type: 'preset', id: 'nope' })

  // Assert
  expect(sunny.imageId).toBe('dunes')
  expect(sunny.theme).toBe('light')
  expect(sunny.opacity).toBe(75)
  expect(sunny.message).toBe('Look: Sunny.')
  expect(unknown).toEqual(sunny)
})

test('the look is custom until a preset matches the picture, the colours and the opacity all at once', () => {
  // Arrange
  const dusk = after({ type: 'preset', id: 'dusk' })

  // Act
  const custom = wellReducer(dusk, { type: 'opacity', opacity: 65 })

  // Assert
  expect(activePresetIdOf(initialWellState())).toBeNull()
  expect(activePresetIdOf(dusk)).toBe('dusk')
  expect(activePresetIdOf(custom)).toBeNull()
})

test('an added picture joins the library and becomes the background, and a refused file leaves the background as it was', () => {
  // Arrange
  const added = after({
    type: 'add',
    image: { id: 'added-1', name: 'my-photo', css: 'url("blob:x")' },
  })

  // Act
  const refused = wellReducer(added, {
    type: 'reject',
    reason: 'That image is over 2 MB.',
  })

  // Assert
  expect(added.images).toHaveLength(5)
  expect(added.imageId).toBe('added-1')
  expect(added.message).toBe('Added my-photo.')
  expect(refused.imageId).toBe('added-1')
  expect(refused.error).toBe('That image is over 2 MB.')
})

test('only a PNG, a JPEG or a WebP picture of at most 2 MB is taken, and a refusal says why in words', () => {
  // Arrange
  const text = { type: 'text/plain', size: 10 }
  const large = { type: 'image/png', size: MAX_IMAGE_BYTES + 1 }
  const edge = { type: 'image/webp', size: MAX_IMAGE_BYTES }

  // Act
  const results = [text, large, edge].map(validateImageFile)

  // Assert
  expect(results).toEqual([
    'That file is not a PNG, JPEG or WebP image.',
    'That image is over 2 MB.',
    null,
  ])
})

test('a picture takes its file name without the extension as its name', () => {
  // Arrange
  const names = ['harbour-at-dawn.png', 'plain', '.hidden', 'a.b.jpeg']

  // Act
  const result = names.map(imageNameOf)

  // Assert
  expect(result).toEqual(['harbour-at-dawn', 'plain', '.hidden', 'a.b'])
})

test('a pane is dark or light at the opacity of the slider', () => {
  // Arrange
  const dark = paneColorOf('dark', 60)

  // Act
  const light = paneColorOf('light', 75)

  // Assert
  expect(dark).toBe('rgb(10 10 10 / 60%)')
  expect(light).toBe('rgb(250 250 250 / 75%)')
})

test('the summary names the picture and the layout', () => {
  // Arrange
  const state = after({ type: 'fit', fit: 'tile' })

  // Act
  const summary = summaryOf(state)

  // Assert
  expect(summary).toBe('Dunes · Tile')
})
