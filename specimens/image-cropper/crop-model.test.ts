import { expect, test } from 'vitest'

import {
  cropNumbersOf,
  cropReducer,
  cropSentenceOf,
  deltaOfKey,
  edgeValueOf,
  edgeWordsOf,
  initialCropState,
  isKeyHandled,
  isSameCrop,
  isUntouched,
  isGrabTarget,
  phaseOf,
  pinchZoomOf,
  resultSizeOf,
  snapshotOf,
  straightenOf,
  straightenWordsOf,
  zoomOf,
} from './crop-model.ts'
import type { CropAction, CropState } from './crop-model.ts'

/**
 * Plays actions on a state one after the other, as the page's reducer would receive them.
 *
 * @param actions - What happens, in order.
 * @param from - The state to start from; the starting state by default.
 * @returns The state after the last action.
 */
function play(
  actions: readonly CropAction[],
  from: CropState = initialCropState(),
): CropState {
  return actions.reduce(cropReducer, from)
}

test('the cropper starts ready with the box an eighth in from each side and says the crop it holds', () => {
  // Arrange
  const state = initialCropState()

  // Act
  const numbers = cropNumbersOf(state)

  // Assert
  expect(numbers).toEqual({
    x: 150,
    y: 100,
    width: 900,
    height: 600,
    ratio: '3:2',
    isBoundingBox: false,
  })
  expect(state.message).toBe(
    'Ready. Crop: x 150, y 100, width 900, height 600 px of the source, ratio 3:2.',
  )
  expect(phaseOf(state)).toBe('idle')
})

test('a drag of the box says that it is moving, follows the pointer from where it began, and says the crop it left', () => {
  // Arrange
  const grabbed = play([{ type: 'begin', target: 'move' }])

  // Act
  const dragged = play([{ type: 'drag', delta: { x: 30, y: -20 } }], grabbed)
  const dropped = play([{ type: 'end' }], dragged)

  // Assert
  expect(grabbed.message).toBe('Moving the crop box.')
  expect(phaseOf(grabbed)).toBe('dragging')
  expect(dragged.box).toEqual({ x: 180, y: 80, width: 900, height: 600 })
  expect(dropped.message).toBe(
    'Moved the crop box. Crop: x 180, y 80, width 900, height 600 px of the source, ratio 3:2.',
  )
  expect(phaseOf(dropped)).toBe('idle')
})

test('a drag past the left edge keeps the box against it, shows the At the edge state and says which edge held it', () => {
  // Arrange
  const grabbed = play([{ type: 'begin', target: 'move' }])

  // Act
  const dragged = play([{ type: 'drag', delta: { x: -400, y: 0 } }], grabbed)
  const dropped = play([{ type: 'end' }], dragged)

  // Assert
  expect(dragged.box.x).toBe(0)
  expect(phaseOf(dragged)).toBe('at-edge')
  expect(dropped.message).toBe(
    'Moved the crop box and stopped at the left edge of the image. Crop: x 0, y 100, width 900, height 600 px of the source, ratio 3:2.',
  )
  expect(phaseOf(dropped)).toBe('at-edge')
})

test('a pointer that goes past an edge and comes back finds the box where it would have been without the edge', () => {
  // Arrange
  const grabbed = play([{ type: 'begin', target: 'move' }])

  // Act
  const state = play(
    [
      { type: 'drag', delta: { x: -400, y: 0 } },
      { type: 'drag', delta: { x: -100, y: 0 } },
    ],
    grabbed,
  )

  // Assert
  expect(state.box.x).toBe(50)
  expect(state.stopped).toEqual([])
  expect(phaseOf(state)).toBe('dragging')
})

test('a drag from a handle says that it is resizing and a drag from the right edge widens the box', () => {
  // Arrange
  const grabbed = play([{ type: 'begin', target: 'e' }])

  // Act
  const dragged = play([{ type: 'drag', delta: { x: 60, y: 0 } }], grabbed)
  const dropped = play([{ type: 'end' }], dragged)

  // Assert
  expect(grabbed.message).toBe('Resizing from the right edge.')
  expect(phaseOf(grabbed)).toBe('resizing')
  expect(dropped.message).toBe(
    'Resized from the right edge. Crop: x 150, y 100, width 960, height 600 px of the source, ratio 8:5.',
  )
})

test('a drag that squeezes the box below its least size keeps it at 300 units, shows the Smallest size state and says so', () => {
  // Arrange
  const grabbed = play([{ type: 'begin', target: 'e' }])

  // Act
  const squeezed = play([{ type: 'drag', delta: { x: -800, y: 0 } }], grabbed)
  const dropped = play([{ type: 'end' }], squeezed)

  // Assert
  expect(squeezed.box).toEqual({ x: 150, y: 100, width: 300, height: 600 })
  expect(phaseOf(squeezed)).toBe('minimum')
  expect(dropped.message).toBe(
    'Resized from the right edge and stopped at the smallest size. Crop: x 150, y 100, width 300, height 600 px of the source, ratio 1:2.',
  )
  expect(phaseOf(dropped)).toBe('minimum')
})

test('Escape during a drag puts the box back where the pointer went down and says so', () => {
  // Arrange
  const dragged = play([
    { type: 'begin', target: 'se' },
    { type: 'drag', delta: { x: 100, y: 100 } },
  ])

  // Act
  const cancelled = play([{ type: 'cancel' }], dragged)

  // Assert
  expect(dragged.box).toEqual({ x: 150, y: 100, width: 1000, height: 700 })
  expect(cancelled.box).toEqual({ x: 150, y: 100, width: 900, height: 600 })
  expect(cancelled.message).toBe(
    'Cancelled. The crop box is back where it was. Crop: x 150, y 100, width 900, height 600 px of the source, ratio 3:2.',
  )
  expect(phaseOf(cancelled)).toBe('idle')
})

test('a second pointer cannot take the box while one holds it', () => {
  // Arrange
  const grabbed = play([{ type: 'begin', target: 'move' }])

  // Act
  const second = play([{ type: 'begin', target: 'nw' }], grabbed)

  // Assert
  expect(second).toBe(grabbed)
})

test('a drag, an end and a cancel with no pointer down change nothing', () => {
  // Arrange
  const state = initialCropState()

  // Act
  const after = play(
    [
      { type: 'drag', delta: { x: 10, y: 10 } },
      { type: 'end' },
      { type: 'cancel' },
    ],
    state,
  )

  // Assert
  expect(after).toBe(state)
})

test('an arrow key moves the box 10 units, Shift moves it 50, and each move says its direction and the crop', () => {
  // Arrange
  const state = initialCropState()

  // Act
  const small = play(
    [{ type: 'key', target: 'move', key: 'ArrowRight', shift: false }],
    state,
  )
  const big = play(
    [{ type: 'key', target: 'move', key: 'ArrowDown', shift: true }],
    small,
  )

  // Assert
  expect(small.message).toBe(
    'Moved the crop box right. Crop: x 160, y 100, width 900, height 600 px of the source, ratio 3:2.',
  )
  expect(big.box).toEqual({ x: 160, y: 150, width: 900, height: 600 })
  expect(big.message).toBe(
    'Moved the crop box down. Crop: x 160, y 150, width 900, height 600 px of the source, ratio 3:2.',
  )
})

test('a key that would take the box past the edge leaves it and says it cannot go further, naming the edge', () => {
  // Arrange
  const atLeft = play([
    { type: 'key', target: 'move', key: 'ArrowLeft', shift: true },
    { type: 'key', target: 'move', key: 'ArrowLeft', shift: true },
    { type: 'key', target: 'move', key: 'ArrowLeft', shift: true },
  ])

  // Act
  const pressed = play(
    [{ type: 'key', target: 'move', key: 'ArrowLeft', shift: true }],
    atLeft,
  )

  // Assert
  expect(atLeft.box.x).toBe(0)
  expect(phaseOf(atLeft)).toBe('idle')
  expect(pressed.box.x).toBe(0)
  expect(pressed.message).toBe(
    'The crop box cannot go further: it is at the left edge of the image. Crop: x 0, y 100, width 900, height 600 px of the source, ratio 3:2.',
  )
  expect(phaseOf(pressed)).toBe('at-edge')
})

test('arrow keys on the right edge handle widen and narrow the box, and the arrows of the other axis do nothing', () => {
  // Arrange
  const state = initialCropState()

  // Act
  const wider = play(
    [{ type: 'key', target: 'e', key: 'ArrowRight', shift: false }],
    state,
  )
  const narrower = play(
    [{ type: 'key', target: 'e', key: 'ArrowLeft', shift: true }],
    wider,
  )
  const ignored = play(
    [{ type: 'key', target: 'e', key: 'ArrowUp', shift: false }],
    state,
  )

  // Assert
  expect(wider.message).toBe(
    'Resized from the right edge. Crop: x 150, y 100, width 910, height 600 px of the source, ratio 1.52:1.',
  )
  expect(narrower.box.width).toBe(860)
  expect(ignored).toBe(state)
})

test('the top edge handle is a vertical slider: Up raises the edge, Page Down lowers it by 50, Home sends it to the bottom limit and End to the top', () => {
  // Arrange
  const state = initialCropState()

  // Act
  const up = play(
    [{ type: 'key', target: 'n', key: 'ArrowUp', shift: false }],
    state,
  )
  const pageDown = play(
    [{ type: 'key', target: 'n', key: 'PageDown', shift: false }],
    state,
  )
  const home = play(
    [{ type: 'key', target: 'n', key: 'Home', shift: false }],
    state,
  )
  const end = play(
    [{ type: 'key', target: 'n', key: 'End', shift: false }],
    state,
  )

  // Assert
  expect(up.box).toEqual({ x: 150, y: 90, width: 900, height: 610 })
  expect(pageDown.box).toEqual({ x: 150, y: 150, width: 900, height: 550 })
  expect(home.box).toEqual({ x: 150, y: 400, width: 900, height: 300 })
  expect(end.box).toEqual({ x: 150, y: 0, width: 900, height: 700 })
})

test('a corner handle follows the four arrows on the screen: Up on the top left corner grows the box upward', () => {
  // Arrange
  const state = initialCropState()

  // Act
  const grown = play(
    [{ type: 'key', target: 'nw', key: 'ArrowUp', shift: false }],
    state,
  )
  const shrunk = play(
    [{ type: 'key', target: 'nw', key: 'ArrowRight', shift: true }],
    state,
  )

  // Assert
  expect(grown.box).toEqual({ x: 150, y: 90, width: 900, height: 610 })
  expect(shrunk.box).toEqual({ x: 200, y: 100, width: 850, height: 600 })
})

test('a key the cropper does not take is left to the page', () => {
  // Arrange
  const keys = ['Tab', 'Escape', 'a', 'Enter']

  // Act
  const handled = keys.map((key) => isKeyHandled('move', key))

  // Assert
  expect(handled).toEqual([false, false, false, false])
})

test('arrow keys move the box and a corner by the screen direction, and an edge handle by its own axis only', () => {
  // Arrange
  const cases = [
    { target: 'move', key: 'ArrowLeft', shift: false },
    { target: 'se', key: 'ArrowDown', shift: true },
    { target: 'w', key: 'ArrowRight', shift: false },
    { target: 's', key: 'ArrowUp', shift: false },
    { target: 's', key: 'ArrowRight', shift: false },
    { target: 'e', key: 'PageUp', shift: false },
    { target: 'e', key: 'Home', shift: false },
  ] as const

  // Act
  const deltas = cases.map(({ target, key, shift }) =>
    deltaOfKey(target, key, shift),
  )

  // Assert
  expect(deltas).toEqual([
    { x: -10, y: 0 },
    { x: 0, y: 50 },
    { x: 10, y: 0 },
    { x: 0, y: -10 },
    null,
    { x: 50, y: 0 },
    { x: -4000, y: 0 },
  ])
})

test('choosing a ratio refits the box about its middle and says the ratio and the crop', () => {
  // Arrange
  const state = initialCropState()

  // Act
  const square = play([{ type: 'ratio', ratio: '1:1' }], state)
  const wide = play([{ type: 'ratio', ratio: '16:9' }], state)
  const back = play([{ type: 'ratio', ratio: 'free' }], square)

  // Assert
  expect(square.box).toEqual({ x: 300, y: 100, width: 600, height: 600 })
  expect(square.message).toBe(
    'Aspect ratio: 1:1. The crop box is refitted. Crop: x 300, y 100, width 600, height 600 px of the source, ratio 1:1.',
  )
  expect(wide.box).toEqual({ x: 150, y: 147, width: 900, height: 506 })
  expect(back.box).toEqual({ x: 300, y: 100, width: 600, height: 600 })
  expect(back.message).toBe(
    'Aspect ratio: Free. The crop box keeps its shape. Crop: x 300, y 100, width 600, height 600 px of the source, ratio 1:1.',
  )
})

test('with a ratio chosen a drag from the right edge keeps the ratio', () => {
  // Arrange
  const square = play([{ type: 'ratio', ratio: '1:1' }])

  // Act
  const resized = play(
    [
      { type: 'begin', target: 'e' },
      { type: 'drag', delta: { x: 40, y: 0 } },
      { type: 'end' },
    ],
    square,
  )

  // Assert
  expect(resized.box).toEqual({ x: 300, y: 80, width: 640, height: 640 })
})

test('a quarter turn clockwise swaps the frame, refits the box and says so; four turns come back', () => {
  // Arrange
  const state = initialCropState()

  // Act
  const turned = play([{ type: 'rotate', direction: 1 }], state)
  const counter = play([{ type: 'rotate', direction: -1 }], state)
  const full = play(
    [
      { type: 'rotate', direction: 1 },
      { type: 'rotate', direction: 1 },
      { type: 'rotate', direction: 1 },
      { type: 'rotate', direction: 1 },
    ],
    state,
  )

  // Assert
  expect(turned.view.turns).toBe(1)
  expect(turned.box).toEqual({ x: 100, y: 150, width: 600, height: 900 })
  expect(turned.message).toBe(
    'Rotated 90° clockwise. The crop box is refitted. Crop: x 150, y 100, width 900, height 600 px of the source, ratio 2:3, turned 90° clockwise.',
  )
  expect(counter.view.turns).toBe(3)
  expect(counter.message.startsWith('Rotated 90° counter-clockwise.')).toBe(
    true,
  )
  expect(full.view.turns).toBe(0)
  expect(full.box).toEqual(state.box)
})

test('the zoom slider changes the zoom in steps of 5 within 100 and 400 and says it when it is committed', () => {
  // Arrange
  const state = initialCropState()

  // Act
  const moving = play([{ type: 'zoom', percent: 137, announce: false }], state)
  const committed = play(
    [{ type: 'zoom', percent: 200, announce: true }],
    state,
  )
  const over = play([{ type: 'zoom', percent: 900, announce: false }], state)

  // Assert
  expect(moving.view.zoom).toBe(135)
  expect(moving.message).toBe(state.message)
  expect(committed.message).toBe(
    'Zoom: 200%. Crop: x 375, y 250, width 450, height 300 px of the source, ratio 3:2.',
  )
  expect(over.view.zoom).toBe(400)
})

test('zooming in keeps the point under the middle of the box where it is', () => {
  // Arrange
  const moved = play([
    { type: 'key', target: 'move', key: 'ArrowRight', shift: true },
  ])

  // Act
  const zoomed = play([{ type: 'zoom', percent: 200, announce: true }], moved)

  // Assert
  expect(zoomed.view.pan).toEqual({ x: -50, y: 0 })
  expect(cropNumbersOf(zoomed)).toEqual({
    x: 425,
    y: 250,
    width: 450,
    height: 300,
    ratio: '3:2',
    isBoundingBox: false,
  })
})

test('straightening turns the picture, says the angle in words, and says that the crop is the bounding box of the turned crop', () => {
  // Arrange
  const state = initialCropState()

  // Act
  const turned = play(
    [{ type: 'straighten', degrees: 10, announce: true }],
    state,
  )
  const counter = play(
    [{ type: 'straighten', degrees: -12, announce: true }],
    state,
  )

  // Assert
  expect(turned.view.straighten).toBe(10)
  expect(turned.message.startsWith('Straighten: 10° clockwise. Crop: x ')).toBe(
    true,
  )
  expect(
    turned.message.endsWith(
      '(the bounding box of the turned crop), ratio 3:2.',
    ),
  ).toBe(true)
  expect(counter.message.startsWith('Straighten: 12° counter-clockwise.')).toBe(
    true,
  )
})

test('Apply keeps the crop and the size of its result, and the state reads Applied until the crop changes', () => {
  // Arrange
  const zoomed = play([{ type: 'zoom', percent: 200, announce: false }])

  // Act
  const applied = play([{ type: 'apply' }], zoomed)
  const changed = play(
    [{ type: 'key', target: 'move', key: 'ArrowRight', shift: false }],
    applied,
  )

  // Assert
  expect(applied.message).toBe(
    'Applied. The result is 450 by 300 px. Crop: x 375, y 250, width 450, height 300 px of the source, ratio 3:2.',
  )
  expect(phaseOf(applied)).toBe('applied')
  expect(applied.applied).toEqual({
    box: { x: 150, y: 100, width: 900, height: 600 },
    view: { turns: 0, straighten: 0, zoom: 200, pan: { x: 0, y: 0 } },
    ratio: 'free',
  })
  expect(phaseOf(changed)).toBe('idle')
  expect(changed.applied).toEqual({
    box: { x: 150, y: 100, width: 900, height: 600 },
    view: { turns: 0, straighten: 0, zoom: 200, pan: { x: 0, y: 0 } },
    ratio: 'free',
  })
})

test('Reset puts the starting crop back, clears the applied result and leaves the ratio Free', () => {
  // Arrange
  const worked = play([
    { type: 'ratio', ratio: '1:1' },
    { type: 'rotate', direction: 1 },
    { type: 'zoom', percent: 300, announce: false },
    { type: 'apply' },
  ])

  // Act
  const reset = play([{ type: 'reset' }], worked)

  // Assert
  expect(isUntouched(worked)).toBe(false)
  expect(reset.applied).toBeNull()
  expect(isSameCrop(snapshotOf(reset), snapshotOf(initialCropState()))).toBe(
    true,
  )
  expect(isUntouched(reset)).toBe(true)
  expect(reset.message).toBe(
    'Reset. Crop: x 150, y 100, width 900, height 600 px of the source, ratio 3:2.',
  )
})

test('a load takes the picture away, controls do nothing meanwhile, and the picture comes back ready with its crop', () => {
  // Arrange
  const loading = play([{ type: 'reload' }])

  // Act
  const ignored = play(
    [
      { type: 'ratio', ratio: '1:1' },
      { type: 'key', target: 'move', key: 'ArrowLeft', shift: false },
      { type: 'apply' },
    ],
    loading,
  )
  const ready = play([{ type: 'loaded' }], loading)

  // Assert
  expect(loading.message).toBe('Loading the image.')
  expect(phaseOf(loading)).toBe('loading')
  expect(ignored).toBe(loading)
  expect(ready.message).toBe(
    'The image is ready. Crop: x 150, y 100, width 900, height 600 px of the source, ratio 3:2.',
  )
  expect(phaseOf(ready)).toBe('idle')
})

test('with the next load set to fail the picture fails, says so with a way to retry, and a retry that is not set to fail succeeds', () => {
  // Arrange
  const armed = play([{ type: 'fail-next', value: true }])

  // Act
  const failed = play([{ type: 'reload' }, { type: 'loaded' }], armed)
  const retried = play([{ type: 'reload' }, { type: 'loaded' }], failed)

  // Assert
  expect(armed.message).toBe('The next load will fail.')
  expect(failed.image).toBe('error')
  expect(failed.message).toBe(
    'The image could not be loaded. Press Retry to try again.',
  )
  expect(phaseOf(failed)).toBe('error')
  expect(retried.image).toBe('ready')
})

test('a load that is on its way is not started twice, and a load that was never started cannot finish', () => {
  // Arrange
  const loading = play([{ type: 'reload' }])
  const state = initialCropState()

  // Act
  const twice = play([{ type: 'reload' }], loading)
  const finishedWithoutStart = play([{ type: 'loaded' }], state)

  // Assert
  expect(twice).toBe(loading)
  expect(finishedWithoutStart).toBe(state)
})

test('an edge handle reports its value, its limits and where the edge stands in pixels of the source, for its slider', () => {
  // Arrange
  const crop = snapshotOf(initialCropState())

  // Act
  const values = (['w', 'e', 'n', 's'] as const).map((handle) =>
    edgeValueOf(handle, crop),
  )

  // Assert
  expect(values).toEqual([
    { now: 150, least: 0, greatest: 750, text: 'x 150 px' },
    { now: 1050, least: 450, greatest: 1200, text: 'x 1050 px' },
    { now: 700, least: 400, greatest: 800, text: 'y 100 px' },
    { now: 100, least: 0, greatest: 400, text: 'y 700 px' },
  ])
})

test('the size of the result is the box at the picture’s own pixels: zoom shrinks it', () => {
  // Arrange
  const zoomed = play([{ type: 'zoom', percent: 300, announce: false }])

  // Act
  const size = resultSizeOf(zoomed)

  // Assert
  expect(size).toEqual({ width: 300, height: 200 })
})

test('the crop is said as x, y, width and height in pixels of the source and as a ratio', () => {
  // Arrange
  const crop = snapshotOf(initialCropState())

  // Act
  const sentence = cropSentenceOf(crop)

  // Assert
  expect(sentence).toBe(
    'Crop: x 150, y 100, width 900, height 600 px of the source, ratio 3:2.',
  )
})

test('edges are said in words: one edge, or several joined by and', () => {
  // Arrange
  const sets = [['left'], ['top', 'left'], ['top', 'right', 'bottom']] as const

  // Act
  const words = sets.map(edgeWordsOf)

  // Assert
  expect(words).toEqual([
    'the left edge of the image',
    'the top and left edges of the image',
    'the top, right and bottom edges of the image',
  ])
})

test('the straightening and the zoom are brought to whole steps within their ranges', () => {
  // Arrange
  const straightenings = [-60.4, -12.4, 0, 46]
  const zooms = [0, 137, 400, 1000]

  // Act
  const straightened = straightenings.map(straightenOf)
  const zoomed = zooms.map(zoomOf)

  // Assert
  expect(straightened).toEqual([-45, -12, 0, 45])
  expect(zoomed).toEqual([100, 135, 400, 400])
})

test('the straightening is said with its direction, and no turn has none', () => {
  // Arrange
  const angles = [0, 12, -12]

  // Act
  const words = angles.map(straightenWordsOf)

  // Assert
  expect(words).toEqual(['0°', '12° clockwise', '12° counter-clockwise'])
})

test('a pinch that doubles the distance between two fingers doubles the zoom, within the slider’s range and steps', () => {
  // Arrange
  const pinches = [
    { startZoom: 100, startDistance: 80, distance: 160 },
    { startZoom: 150, startDistance: 100, distance: 61 },
    { startZoom: 300, startDistance: 50, distance: 400 },
    { startZoom: 120, startDistance: 0, distance: 90 },
  ]

  // Act
  const zooms = pinches.map(({ startZoom, startDistance, distance }) =>
    pinchZoomOf(startZoom, startDistance, distance),
  )

  // Assert
  expect(zooms).toEqual([200, 100, 400, 120])
})

test('the box and the eight handles are what the cropper acts on, and any other word is not', () => {
  // Arrange
  const words = ['move', 'nw', 'e', 'middle', '', null]

  // Act
  const known = words.map(isGrabTarget)

  // Assert
  expect(known).toEqual([true, true, true, false, false, false])
})
