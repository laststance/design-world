import { expect, test } from 'vitest'

import {
  centreOf,
  clamp,
  clampPan,
  coverOf,
  defaultBoxOf,
  fitToRatio,
  frameOf,
  moveBox,
  orderedEdges,
  ratioLabelOf,
  ratioValueOf,
  resizeBox,
  retarget,
  scaleOf,
  sourceRectOf,
} from './crop-geometry.ts'

/** The frame of an upright picture, which most tests work in. */
const FRAME = { width: 1200, height: 800 }

/** The box the specimen starts with: an eighth of each side clear all round. */
const BOX = { x: 150, y: 100, width: 900, height: 600 }

/** A box of the 4:3 ratio, to resize with the ratio locked. */
const BOX_4_3 = { x: 200, y: 100, width: 800, height: 600 }

/** A picture that is not turned, straightened, zoomed or moved. */
const PLAIN_VIEW = {
  turns: 0,
  straighten: 0,
  zoom: 100,
  pan: { x: 0, y: 0 },
} as const

test('a box moved inside the frame lands where it was asked and no edge holds it', () => {
  // Arrange
  const delta = { x: 30, y: -20 }

  // Act
  const change = moveBox(BOX, delta, FRAME)

  // Assert
  expect(change).toEqual({
    box: { x: 180, y: 80, width: 900, height: 600 },
    stopped: [],
    atMinimum: false,
  })
})

test('a box dragged past the left edge stays against it and the left edge is named', () => {
  // Arrange
  const delta = { x: -400, y: 0 }

  // Act
  const change = moveBox(BOX, delta, FRAME)

  // Assert
  expect(change.box).toEqual({ x: 0, y: 100, width: 900, height: 600 })
  expect(change.stopped).toEqual(['left'])
})

test('a box dragged past a corner stays in it and both edges are named, bottom before left', () => {
  // Arrange
  const delta = { x: -1000, y: 1000 }

  // Act
  const change = moveBox(BOX, delta, FRAME)

  // Assert
  expect(change.box).toEqual({ x: 0, y: 200, width: 900, height: 600 })
  expect(change.stopped).toEqual(['bottom', 'left'])
})

test('a box moved exactly to the right edge is no stop: only a move past the edge is held back', () => {
  // Arrange
  const delta = { x: 150, y: 0 }

  // Act
  const change = moveBox(BOX, delta, FRAME)

  // Assert
  expect(change.box.x).toBe(300)
  expect(change.stopped).toEqual([])
})

test('a free box widens from the right edge handle by the distance asked', () => {
  // Arrange
  const delta = { x: 60, y: 0 }

  // Act
  const change = resizeBox(BOX, 'e', delta, null, FRAME)

  // Assert
  expect(change.box).toEqual({ x: 150, y: 100, width: 960, height: 600 })
  expect(change.stopped).toEqual([])
})

test('a free box widened past the frame ends at the right edge and says so', () => {
  // Arrange
  const delta = { x: 500, y: 0 }

  // Act
  const change = resizeBox(BOX, 'e', delta, null, FRAME)

  // Assert
  expect(change.box).toEqual({ x: 150, y: 100, width: 1050, height: 600 })
  expect(change.stopped).toEqual(['right'])
})

test('a free box widened from the left edge handle keeps its right edge where it was', () => {
  // Arrange
  const delta = { x: -100, y: 0 }

  // Act
  const change = resizeBox(BOX, 'w', delta, null, FRAME)

  // Assert
  expect(change.box).toEqual({ x: 50, y: 100, width: 1000, height: 600 })
})

test('a free box shortened from the top edge handle past its smallest size stops at 300 and says it is at its minimum', () => {
  // Arrange
  const delta = { x: 0, y: 900 }

  // Act
  const change = resizeBox(BOX, 'n', delta, null, FRAME)

  // Assert
  expect(change.box).toEqual({ x: 150, y: 400, width: 900, height: 300 })
  expect(change.atMinimum).toBe(true)
  expect(change.stopped).toEqual([])
})

test('a free box pulled up from the bottom edge handle ends at 300 high and says it is at its minimum', () => {
  // Arrange
  const delta = { x: 0, y: -500 }

  // Act
  const change = resizeBox(BOX, 's', delta, null, FRAME)

  // Assert
  expect(change.box).toEqual({ x: 150, y: 100, width: 900, height: 300 })
  expect(change.atMinimum).toBe(true)
})

test('a free box resized from the bottom right corner moves both sides', () => {
  // Arrange
  const delta = { x: 100, y: 50 }

  // Act
  const change = resizeBox(BOX, 'se', delta, null, FRAME)

  // Assert
  expect(change.box).toEqual({ x: 150, y: 100, width: 1000, height: 650 })
})

test('a free box pulled past the top left corner stops against both edges', () => {
  // Arrange
  const delta = { x: -200, y: -200 }

  // Act
  const change = resizeBox(BOX, 'nw', delta, null, FRAME)

  // Assert
  expect(change.box).toEqual({ x: 0, y: 0, width: 1050, height: 700 })
  expect(change.stopped).toEqual(['top', 'left'])
})

test('a box with the ratio locked widens from the bottom right corner and its height follows the ratio', () => {
  // Arrange
  const delta = { x: 80, y: 0 }

  // Act
  const change = resizeBox(BOX_4_3, 'se', delta, 4 / 3, FRAME)

  // Assert
  expect(change.box).toEqual({ x: 200, y: 100, width: 880, height: 660 })
})

test('a box with the ratio locked follows the height when the pointer moves down more than across', () => {
  // Arrange
  const delta = { x: 0, y: 90 }

  // Act
  const change = resizeBox(BOX_4_3, 'se', delta, 4 / 3, FRAME)

  // Assert
  expect(change.box).toEqual({ x: 200, y: 100, width: 920, height: 690 })
})

test('a box with the ratio locked that is pulled down past the frame ends at the bottom edge with its ratio kept', () => {
  // Arrange
  const delta = { x: 0, y: 150 }

  // Act
  const change = resizeBox(BOX_4_3, 'se', delta, 4 / 3, FRAME)

  // Assert
  expect(change.box).toEqual({ x: 200, y: 100, width: 933, height: 700 })
  expect(change.stopped).toEqual(['bottom'])
})

test('a box with the ratio locked grows from the top left corner about the opposite corner', () => {
  // Arrange
  const delta = { x: -60, y: 0 }

  // Act
  const change = resizeBox(BOX_4_3, 'nw', delta, 4 / 3, FRAME)

  // Assert
  expect(change.box).toEqual({ x: 140, y: 55, width: 860, height: 645 })
})

test('a box with the ratio locked shrinks from a corner and stops at 400 by 300, where both sides are 300 or more', () => {
  // Arrange
  const delta = { x: -900, y: 0 }

  // Act
  const change = resizeBox(BOX_4_3, 'se', delta, 4 / 3, FRAME)

  // Assert
  expect(change.box).toEqual({ x: 200, y: 100, width: 400, height: 300 })
  expect(change.atMinimum).toBe(true)
})

test('a box with the ratio locked widened from the right edge handle grows in height about its middle line', () => {
  // Arrange
  const delta = { x: 40, y: 0 }

  // Act
  const change = resizeBox(BOX_4_3, 'e', delta, 4 / 3, FRAME)

  // Assert
  expect(change.box).toEqual({ x: 200, y: 85, width: 840, height: 630 })
})

test('a box with the ratio locked widened past the right edge stops there with its ratio kept', () => {
  // Arrange
  const delta = { x: 300, y: 0 }

  // Act
  const change = resizeBox(BOX_4_3, 'e', delta, 4 / 3, FRAME)

  // Assert
  expect(change.box).toEqual({ x: 200, y: 25, width: 1000, height: 750 })
  expect(change.stopped).toEqual(['right'])
})

test('a box with the ratio locked widened from the left edge handle keeps its right edge', () => {
  // Arrange
  const delta = { x: -120, y: 0 }

  // Act
  const change = resizeBox(BOX_4_3, 'w', delta, 4 / 3, FRAME)

  // Assert
  expect(change.box).toEqual({ x: 80, y: 55, width: 920, height: 690 })
})

test('a box with the ratio locked made taller from the bottom edge handle grows in width about its middle column', () => {
  // Arrange
  const delta = { x: 0, y: 60 }

  // Act
  const change = resizeBox(BOX_4_3, 's', delta, 4 / 3, FRAME)

  // Assert
  expect(change.box).toEqual({ x: 160, y: 100, width: 880, height: 660 })
})

test('a box with the ratio locked made taller past the bottom edge stops there and names the bottom edge', () => {
  // Arrange
  const delta = { x: 0, y: 400 }

  // Act
  const change = resizeBox(BOX_4_3, 's', delta, 4 / 3, FRAME)

  // Assert
  expect(change.box).toEqual({ x: 134, y: 100, width: 933, height: 700 })
  expect(change.stopped).toEqual(['bottom'])
})

test('choosing a ratio shrinks the box to the largest box of that ratio inside it, about the same middle', () => {
  // Arrange
  const ratios = [1, 4 / 3, 16 / 9, 3 / 4]

  // Act
  const boxes = ratios.map((ratio) => fitToRatio(BOX, ratio, FRAME))

  // Assert
  expect(boxes).toEqual([
    { x: 300, y: 100, width: 600, height: 600 },
    { x: 200, y: 100, width: 800, height: 600 },
    { x: 150, y: 147, width: 900, height: 506 },
    { x: 375, y: 100, width: 450, height: 600 },
  ])
})

test('choosing Free leaves the box as it is', () => {
  // Arrange
  const box = { x: 40, y: 60, width: 333, height: 444 }

  // Act
  const fitted = fitToRatio(box, null, FRAME)

  // Assert
  expect(fitted).toEqual({ x: 40, y: 60, width: 333, height: 444 })
})

test('a ratio that would leave a side under 300 grows the box until both sides reach it', () => {
  // Arrange
  const box = { x: 500, y: 300, width: 250, height: 300 }

  // Act
  const fitted = fitToRatio(box, 16 / 9, FRAME)

  // Assert
  expect(fitted).toEqual({ x: 358, y: 300, width: 534, height: 300 })
})

test('the starting box leaves an eighth of each side clear, upright and turned on its side, and takes a ratio', () => {
  // Arrange
  const upright = FRAME
  const sideways = frameOf(1)

  // Act
  const boxes = [
    defaultBoxOf(upright, null),
    defaultBoxOf(sideways, null),
    defaultBoxOf(upright, 1),
  ]

  // Assert
  expect(boxes).toEqual([
    { x: 150, y: 100, width: 900, height: 600 },
    { x: 100, y: 150, width: 600, height: 900 },
    { x: 300, y: 100, width: 600, height: 600 },
  ])
})

test('quarter turns swap the sides of the frame', () => {
  // Arrange
  const turns = [0, 1, 2, 3] as const

  // Act
  const frames = turns.map(frameOf)

  // Assert
  expect(frames).toEqual([
    { width: 1200, height: 800 },
    { width: 800, height: 1200 },
    { width: 1200, height: 800 },
    { width: 800, height: 1200 },
  ])
})

test('a picture turned by 45 degrees in a square frame is drawn 1.4142 times larger so that no corner is empty', () => {
  // Arrange
  const square = { width: 100, height: 100 }

  // Act
  const cover = coverOf(square, 45)

  // Assert
  expect(cover).toBeCloseTo(1.4142, 4)
})

test('a 3:2 picture straightened by 10 degrees is drawn 1.2453 times larger, and one that is not straightened is drawn as it is', () => {
  // Arrange
  const straightened = coverOf(FRAME, 10)
  const upright = coverOf(FRAME, 0)

  // Act
  const covers = [straightened, upright]

  // Assert
  expect(covers[0]).toBeCloseTo(1.24528, 4)
  expect(covers[1]).toBe(1)
})

test('the scale is the cover scale times the zoom', () => {
  // Arrange
  const view = { ...PLAIN_VIEW, zoom: 200 }

  // Act
  const scale = scaleOf(view)

  // Assert
  expect(scale).toBe(2)
})

test('a picture at twice the size may be moved by 600 across and 400 down at most, and not further', () => {
  // Arrange
  const view = { ...PLAIN_VIEW, zoom: 200 }

  // Act
  const far = clampPan({ x: 900, y: 0 }, view)
  const farther = clampPan({ x: -900, y: -900 }, view)

  // Assert
  expect(far).toEqual({ x: 600, y: 0 })
  expect(farther).toEqual({ x: -600, y: -400 })
})

test('a picture that fills the frame exactly cannot be moved at all', () => {
  // Arrange
  const pan = { x: 80, y: -40 }

  // Act
  const clamped = clampPan(pan, PLAIN_VIEW)

  // Assert
  expect(clamped).toEqual({ x: 0, y: 0 })
})

test('a straightened picture is moved along its own axes, so a pan to the right slides diagonally', () => {
  // Arrange
  const view = { ...PLAIN_VIEW, straighten: 45 }

  // Act
  const clamped = clampPan({ x: 1000, y: 0 }, view)

  // Assert
  expect(clamped.x).toBeCloseTo(250, 3)
  expect(clamped.y).toBeCloseTo(250, 3)
})

test('zooming in about a point keeps the picture under that point where it was', () => {
  // Arrange
  const anchor = { x: 300, y: 0 }

  // Act
  const view = retarget(PLAIN_VIEW, { zoom: 200 }, anchor)

  // Assert
  expect(view.zoom).toBe(200)
  expect(view.pan).toEqual({ x: -300, y: 0 })
})

test('zooming back out cannot leave the frame empty: the picture is pulled back to the frame', () => {
  // Arrange
  const zoomed = { ...PLAIN_VIEW, zoom: 200, pan: { x: 600, y: 0 } }

  // Act
  const view = retarget(zoomed, { zoom: 100 }, { x: 0, y: 0 })

  // Assert
  expect(view.pan).toEqual({ x: 0, y: 0 })
})

test('the middle of the starting box is the middle of the frame', () => {
  // Arrange
  const box = BOX

  // Act
  const middle = centreOf(box, FRAME)

  // Assert
  expect(middle).toEqual({ x: 0, y: 0 })
})

test('with the picture as it is drawn the box keeps exactly its own pixels of the source', () => {
  // Arrange
  const box = BOX

  // Act
  const rect = sourceRectOf(box, PLAIN_VIEW)

  // Assert
  expect(rect).toEqual({ x: 150, y: 100, width: 900, height: 600 })
})

test('at twice the zoom the same box keeps a rectangle of half the size about the same middle', () => {
  // Arrange
  const view = { ...PLAIN_VIEW, zoom: 200 }

  // Act
  const rect = sourceRectOf(BOX, view)

  // Assert
  expect(rect).toEqual({ x: 375, y: 250, width: 450, height: 300 })
})

test('after a quarter turn clockwise the top left of the frame is the bottom left of the source', () => {
  // Arrange
  const view = { ...PLAIN_VIEW, turns: 1 } as const
  const box = { x: 0, y: 0, width: 400, height: 300 }

  // Act
  const rect = sourceRectOf(box, view)

  // Assert
  expect(rect).toEqual({ x: 0, y: 400, width: 300, height: 400 })
})

test('a straightened picture keeps the bounding box of the turned crop, and it stays inside the source', () => {
  // Arrange
  const view = { ...PLAIN_VIEW, straighten: 10 }
  const wholeFrame = { x: 0, y: 0, width: 1200, height: 800 }

  // Act
  const rect = sourceRectOf(wholeFrame, view)

  // Assert
  expect(rect).toEqual({ x: 70, y: 0, width: 1060, height: 800 })
})

test('a locked ratio is named as chosen, and a free box in its smallest whole numbers or as a decimal over one', () => {
  // Arrange
  const boxes = [
    { box: { x: 0, y: 0, width: 900, height: 600 }, ratio: 'free' },
    { box: { x: 0, y: 0, width: 800, height: 600 }, ratio: 'free' },
    { box: { x: 0, y: 0, width: 853, height: 640 }, ratio: 'free' },
    { box: { x: 0, y: 0, width: 900, height: 506 }, ratio: '16:9' },
  ] as const

  // Act
  const labels = boxes.map(({ box, ratio }) => ratioLabelOf(box, ratio))

  // Assert
  expect(labels).toEqual(['3:2', '4:3', '1.33:1', '16:9'])
})

test('a ratio id gives its width over height, and Free gives none', () => {
  // Arrange
  const ids = ['free', '1:1', '4:3', '16:9', '3:4'] as const

  // Act
  const values = ids.map(ratioValueOf)

  // Assert
  expect(values).toEqual([null, 1, 4 / 3, 16 / 9, 3 / 4])
})

test('edges are named in the order top, right, bottom, left, each once', () => {
  // Arrange
  const edges = ['left', 'top', 'left', 'bottom'] as const

  // Act
  const ordered = orderedEdges(edges)

  // Assert
  expect(ordered).toEqual(['top', 'bottom', 'left'])
})

test('a number outside its limits is brought to the nearer one', () => {
  // Arrange
  const values = [-4, 5, 99]

  // Act
  const clamped = values.map((value) => clamp(value, 0, 10))

  // Assert
  expect(clamped).toEqual([0, 5, 10])
})
