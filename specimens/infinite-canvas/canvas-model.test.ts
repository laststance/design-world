import { expect, test } from 'vitest'

import {
  INITIAL_CAMERA,
  canvasKeyAction,
  canvasReducer,
  fitCamera,
  initialCanvasState,
  nameOf,
  nextObjectId,
  objectAt,
  objectKeyAction,
  panBy,
  percentOf,
  phaseOf,
  revealCamera,
  screenToWorld,
  statusOf,
  viewWords,
  wheelZoomFactor,
  zoomAt,
  zoomStepAction,
} from './canvas-model.ts'
import type { CanvasObject, CanvasState } from './canvas-model.ts'

/** The size of the viewport the tests give the model: a small laptop's canvas. */
const VIEWPORT = { width: 400, height: 300 }

/** A note that stands at the plane's origin, 100 by 100. */
const UNIT_NOTE: CanvasObject = {
  id: 'note-9',
  kind: 'note',
  x: 0,
  y: 0,
  width: 100,
  height: 100,
  text: 'Unit',
}

/**
 * Makes a board whose camera is somewhere else than the start.
 *
 * @param camera - The camera.
 * @returns The sample board with that camera.
 */
function boardLookingAt(camera: CanvasState['camera']): CanvasState {
  return { ...initialCanvasState(), camera }
}

test('a place of the viewport is turned into the place of the plane under it, at any pan and zoom', () => {
  // Arrange
  const camera = { x: 100, y: 0, zoom: 2 }

  // Act
  const world = screenToWorld(camera, { x: 300, y: 40 })

  // Assert
  expect(world).toEqual({ x: 100, y: 20 })
})

test('zooming in about a place keeps the plane under that place where it was on the screen', () => {
  // Arrange
  const anchor = { x: 100, y: 50 }
  const before = screenToWorld(INITIAL_CAMERA, anchor)

  // Act
  const camera = zoomAt(INITIAL_CAMERA, 2, anchor)

  // Assert
  expect(camera).toEqual({ x: -100, y: -50, zoom: 2 })
  expect(screenToWorld(camera, anchor)).toEqual(before)
})

test('zooming stops at 400 percent and at 25 percent and hands back the same camera at the end', () => {
  // Arrange
  const largest = { x: 0, y: 0, zoom: 4 }
  const smallest = { x: 0, y: 0, zoom: 0.25 }

  // Act
  const tooLarge = zoomAt(largest, 9, { x: 10, y: 10 })
  const tooSmall = zoomAt(smallest, 0.01, { x: 10, y: 10 })
  const clamped = zoomAt(INITIAL_CAMERA, 9, { x: 0, y: 0 })

  // Assert
  expect(tooLarge).toBe(largest)
  expect(tooSmall).toBe(smallest)
  expect(clamped.zoom).toBe(4)
})

test('three zoom steps in and three out come back to exactly 100 percent', () => {
  // Arrange
  let state = initialCanvasState()

  // Act
  for (const direction of [1, 1, 1, -1, -1, -1] as const) {
    state = canvasReducer(state, zoomStepAction(direction, VIEWPORT))
  }

  // Assert
  expect(state.camera.zoom).toBe(1)
  expect(percentOf(state.camera.zoom)).toBe(100)
})

test('panning moves the camera by the distance and leaves its zoom alone', () => {
  // Arrange
  const camera = { x: 10, y: 20, zoom: 1.5 }

  // Act
  const panned = panBy(camera, -48, 8)

  // Assert
  expect(panned).toEqual({ x: -38, y: 28, zoom: 1.5 })
})

test('Show all frames a single note in the middle of the view without zooming past 100 percent', () => {
  // Arrange
  const objects = [UNIT_NOTE]

  // Act
  const camera = fitCamera(objects, VIEWPORT)

  // Assert
  expect(camera).toEqual({ x: 150, y: 100, zoom: 1 })
})

test('Show all zooms out to fit objects that lie 600 units apart, rounded down, and centres them', () => {
  // Arrange
  const objects = [UNIT_NOTE, { ...UNIT_NOTE, id: 'note-10', x: 500 }]

  // Act
  const camera = fitCamera(objects, VIEWPORT)

  // Assert
  expect(camera.zoom).toBe(0.56)
  expect(camera.x).toBeCloseTo(32)
  expect(camera.y).toBeCloseTo(122)
})

test('Show all stops at 25 percent when the objects are farther apart than that can hold', () => {
  // Arrange
  const objects = [UNIT_NOTE, { ...UNIT_NOTE, id: 'note-10', x: 1900 }]

  // Act
  const camera = fitCamera(objects, VIEWPORT)

  // Assert
  expect(camera).toEqual({ x: -50, y: 137.5, zoom: 0.25 })
})

test('Show all with no object on the canvas gives the start camera', () => {
  // Arrange
  const objects: CanvasObject[] = []

  // Act
  const camera = fitCamera(objects, VIEWPORT)

  // Assert
  expect(camera).toEqual({ x: 0, y: 0, zoom: 1 })
})

test('revealing an object far to the right slides the view just far enough to bring it inside the margin', () => {
  // Arrange
  const far = { ...UNIT_NOTE, x: 900, y: 100 }

  // Act
  const camera = revealCamera(INITIAL_CAMERA, far, VIEWPORT)

  // Assert
  expect(camera).toEqual({ x: -624, y: 0, zoom: 1 })
})

test('revealing an object above and to the left slides the view back by the margin past its edge', () => {
  // Arrange
  const far = { ...UNIT_NOTE, x: -500, y: -400 }

  // Act
  const camera = revealCamera(INITIAL_CAMERA, far, VIEWPORT)

  // Assert
  expect(camera).toEqual({ x: 524, y: 424, zoom: 1 })
})

test('revealing an object that is already in view leaves the very same camera', () => {
  // Arrange
  const inView = { ...UNIT_NOTE, x: 100, y: 100 }
  const before = { x: 0, y: 0, zoom: 1 }

  // Act
  const camera = revealCamera(before, inView, VIEWPORT)

  // Assert
  expect(camera).toBe(before)
})

test('revealing an object larger than the viewport puts its top left corner inside the margin', () => {
  // Arrange
  const huge = { ...UNIT_NOTE, x: 100, y: 100, width: 2000, height: 2000 }

  // Act
  const camera = revealCamera(INITIAL_CAMERA, huge, VIEWPORT)

  // Assert
  expect(camera).toEqual({ x: -76, y: -76, zoom: 1 })
})

test('a press on a note finds it, and a press on empty plane finds nothing', () => {
  // Arrange
  const { objects } = initialCanvasState()

  // Act
  const onNote = objectAt(objects, { x: 40, y: 40 })
  const onEmpty = objectAt(objects, { x: 700, y: 700 })

  // Assert
  expect(onNote?.id).toBe('note-1')
  expect(onEmpty).toBeNull()
})

test('where objects overlap a press finds the one in front, which is the one made last', () => {
  // Arrange
  const back = { ...UNIT_NOTE, id: 'note-back' }
  const front = { ...UNIT_NOTE, id: 'note-front', x: 50, y: 50 }

  // Act
  const found = objectAt([back, front], { x: 75, y: 75 })

  // Assert
  expect(found?.id).toBe('note-front')
})

test('a press at the corner of an ellipse’s box is on the empty canvas, and a press at its middle is on the ellipse', () => {
  // Arrange
  const ellipse: CanvasObject = {
    id: 'ellipse-9',
    kind: 'ellipse',
    x: 0,
    y: 0,
    width: 100,
    height: 100,
    text: 'Round',
  }

  // Act
  const atCorner = objectAt([ellipse], { x: 3, y: 3 })
  const atMiddle = objectAt([ellipse], { x: 50, y: 50 })

  // Assert
  expect(atCorner).toBeNull()
  expect(atMiddle?.id).toBe('ellipse-9')
})

test('a press at the corner of an ellipse reaches the object behind it', () => {
  // Arrange
  const back = { ...UNIT_NOTE, id: 'note-back' }
  const ellipse: CanvasObject = {
    ...UNIT_NOTE,
    id: 'ellipse-9',
    kind: 'ellipse',
  }

  // Act
  const found = objectAt([back, ellipse], { x: 3, y: 3 })

  // Assert
  expect(found?.id).toBe('note-back')
})

test('an object is named by what it is and what it says: a note by its text, an empty note as empty, a shape by its label', () => {
  // Arrange
  const empty = { ...UNIT_NOTE, text: '' }
  const shape: CanvasObject = {
    ...UNIT_NOTE,
    id: 'ellipse-1',
    kind: 'ellipse',
    text: 'Ellipse 1',
  }

  // Act
  const names = [nameOf(UNIT_NOTE), nameOf(empty), nameOf(shape)]

  // Assert
  expect(names).toEqual([
    'Sticky note: Unit',
    'Empty sticky note',
    'Shape: Ellipse 1',
  ])
})

test('the board starts with two objects in view, a third far to the lower right, and nothing selected', () => {
  // Arrange
  const start = initialCanvasState

  // Act
  const state = start()

  // Assert
  expect(state.objects.map((object) => object.id)).toEqual([
    'note-1',
    'ellipse-1',
    'note-2',
  ])
  expect(state.camera).toEqual({ x: 0, y: 0, zoom: 1 })
  expect(state.selectedId).toBeNull()
  expect(phaseOf(state)).toBe('idle')
})

test('adding a note puts it at the middle of the view, selects it and says where it went', () => {
  // Arrange
  const state = initialCanvasState()

  // Act
  const next = canvasReducer(state, {
    type: 'add',
    what: 'note',
    viewport: VIEWPORT,
  })

  // Assert
  expect(next.objects.at(-1)).toEqual({
    id: 'note-3',
    kind: 'note',
    x: 168,
    y: 138,
    width: 160,
    height: 120,
    text: 'New note',
  })
  expect(next.selectedId).toBe('note-3')
  expect(next.message).toBe('Added Sticky note: New note at 168, 138.')
})

test('adding a note while the view is panned and zoomed puts it at the middle of what is in view, not of the plane', () => {
  // Arrange
  const state = boardLookingAt({ x: -1000, y: -500, zoom: 2 })

  // Act
  const next = canvasReducer(state, {
    type: 'add',
    what: 'note',
    viewport: VIEWPORT,
  })

  // Assert
  expect(next.objects.at(-1)).toMatchObject({ x: 568, y: 313 })
})

test('Add shape gives a rectangle and then an ellipse in turn, each named with its own number', () => {
  // Arrange
  const state = initialCanvasState()

  // Act
  const first = canvasReducer(state, {
    type: 'add',
    what: 'shape',
    viewport: VIEWPORT,
  })
  const second = canvasReducer(first, {
    type: 'add',
    what: 'shape',
    viewport: VIEWPORT,
  })

  // Assert
  expect(first.objects.at(-1)).toMatchObject({
    id: 'rectangle-1',
    kind: 'rectangle',
    text: 'Rectangle 1',
  })
  expect(second.objects.at(-1)).toMatchObject({
    id: 'ellipse-2',
    kind: 'ellipse',
    text: 'Ellipse 2',
  })
})

test('the id of the next object is told before it is added, and it is the id the object gets', () => {
  // Arrange
  const state = initialCanvasState()

  // Act
  const predicted = nextObjectId(state, 'shape')
  const added = canvasReducer(state, {
    type: 'add',
    what: 'shape',
    viewport: VIEWPORT,
  })

  // Assert
  expect(predicted).toBe('rectangle-1')
  expect(added.objects.at(-1)?.id).toBe(predicted)
})

test('an id is never used twice, even after the newest object is deleted', () => {
  // Arrange
  const added = canvasReducer(initialCanvasState(), {
    type: 'add',
    what: 'note',
    viewport: VIEWPORT,
  })
  const deleted = canvasReducer(added, { type: 'delete', id: 'note-3' })

  // Act
  const again = canvasReducer(deleted, {
    type: 'add',
    what: 'note',
    viewport: VIEWPORT,
  })

  // Assert
  expect(again.objects.at(-1)?.id).toBe('note-4')
})

test('selecting an object says its name, and selecting nothing says that nothing is selected', () => {
  // Arrange
  const state = initialCanvasState()

  // Act
  const selected = canvasReducer(state, { type: 'select', id: 'note-1' })
  const cleared = canvasReducer(selected, { type: 'select', id: null })

  // Assert
  expect(selected.selectedId).toBe('note-1')
  expect(selected.message).toBe('Selected Sticky note: Ship the draft.')
  expect(phaseOf(selected)).toBe('selected')
  expect(cleared.selectedId).toBeNull()
  expect(cleared.message).toBe('Nothing selected.')
})

test('toggling a selected object lets it go, and toggling another one selects that one', () => {
  // Arrange
  const selected = canvasReducer(initialCanvasState(), {
    type: 'select',
    id: 'note-1',
  })

  // Act
  const other = canvasReducer(selected, { type: 'toggle', id: 'ellipse-1' })
  const letGo = canvasReducer(selected, { type: 'toggle', id: 'note-1' })

  // Assert
  expect(other.selectedId).toBe('ellipse-1')
  expect(letGo.selectedId).toBeNull()
})

test('moving an object by a key changes its place on the plane, selects it and says the new place', () => {
  // Arrange
  const state = initialCanvasState()

  // Act
  const next = canvasReducer(state, {
    type: 'move',
    id: 'note-1',
    dx: 8,
    dy: -8,
    announce: true,
  })

  // Assert
  expect(next.objects[0]).toMatchObject({ x: 28, y: 20 })
  expect(next.selectedId).toBe('note-1')
  expect(next.message).toBe('Moved Sticky note: Ship the draft to 28, 20.')
})

test('moving an object by a pointer says nothing until the drag ends, and then says where it ended', () => {
  // Arrange
  let state = initialCanvasState()

  // Act
  state = canvasReducer(state, {
    type: 'gesture-start',
    gesture: { kind: 'dragging', objectId: 'note-1' },
  })
  const during = canvasReducer(state, {
    type: 'move',
    id: 'note-1',
    dx: 30,
    dy: 10,
    announce: false,
  })
  const after = canvasReducer(during, { type: 'gesture-end' })

  // Assert
  expect(phaseOf(during)).toBe('dragging')
  expect(statusOf(during, 'note-1')).toBe('dragging')
  expect(during.message).toBe(
    'Ready. Drag the empty canvas to pan. Hold Ctrl or Cmd and turn the wheel to zoom.',
  )
  expect(after.gesture).toBeNull()
  expect(after.message).toBe('Moved Sticky note: Ship the draft to 50, 38.')
})

test('a pan by a pointer names the state Panning and says where the view is when it ends', () => {
  // Arrange
  let state = initialCanvasState()

  // Act
  state = canvasReducer(state, {
    type: 'gesture-start',
    gesture: { kind: 'panning' },
  })
  const during = canvasReducer(state, {
    type: 'pan',
    dx: -100,
    dy: -20,
    announce: false,
  })
  const after = canvasReducer(during, { type: 'gesture-end' })

  // Assert
  expect(phaseOf(during)).toBe('panning')
  expect(after.camera).toEqual({ x: -100, y: -20, zoom: 1 })
  expect(after.message).toBe('View: top left at 100, 20, zoom 100%.')
})

test('a pan by a key moves the camera and says where the view is', () => {
  // Arrange
  const state = initialCanvasState()

  // Act
  const panned = canvasReducer(state, {
    type: 'pan',
    dx: -48,
    dy: 0,
    announce: true,
  })

  // Assert
  expect(panned.camera).toEqual({ x: -48, y: 0, zoom: 1 })
  expect(panned.message).toBe('View: top left at 48, 0, zoom 100%.')
})

test('a zoom by a key says the level, a zoom by the wheel stays quiet, and a zoom at the end says why it did not move', () => {
  // Arrange
  const state = initialCanvasState()
  const atLargest = boardLookingAt({ x: 0, y: 0, zoom: 4 })

  // Act
  const byKey = canvasReducer(state, zoomStepAction(1, VIEWPORT))
  const byWheel = canvasReducer(state, {
    type: 'zoom',
    factor: 1.1,
    anchor: { x: 0, y: 0 },
    announce: false,
  })
  const pastTheEnd = canvasReducer(atLargest, zoomStepAction(1, VIEWPORT))

  // Assert
  expect(byKey.message).toBe('Zoom 125%.')
  expect(phaseOf(byKey)).toBe('zoomed')
  expect(byWheel.camera.zoom).toBe(1.1)
  expect(byWheel.message).toBe(state.message)
  expect(pastTheEnd.message).toBe('Zoom stays at 400%, the largest level.')
})

test('Reset view brings the camera back to the origin at 100 percent and says so', () => {
  // Arrange
  const state = boardLookingAt({ x: -300, y: 90, zoom: 2.5 })

  // Act
  const next = canvasReducer(state, { type: 'reset-view' })

  // Assert
  expect(next.camera).toEqual({ x: 0, y: 0, zoom: 1 })
  expect(next.message).toBe('View reset. View: top left at 0, 0, zoom 100%.')
})

test('Show all frames the three sample objects at 25 percent and says how many it shows', () => {
  // Arrange
  const state = initialCanvasState()

  // Act
  const next = canvasReducer(state, { type: 'fit', viewport: VIEWPORT })

  // Assert
  expect(next.camera).toEqual({ x: -22.5, y: 19, zoom: 0.25 })
  expect(next.message).toBe(
    'Showing 3 objects at 25%. View: top left at 90, -76, zoom 25%.',
  )
})

test('Show all on an empty canvas leaves the view and says there is nothing to show', () => {
  // Arrange
  const empty: CanvasState = { ...initialCanvasState(), objects: [] }

  // Act
  const next = canvasReducer(empty, { type: 'fit', viewport: VIEWPORT })

  // Assert
  expect(next.camera).toEqual({ x: 0, y: 0, zoom: 1 })
  expect(next.message).toBe('Nothing to show: the canvas is empty.')
})

test('a reveal pans the view to a far object, and a reveal of an object in view or one that is gone changes nothing', () => {
  // Arrange
  const state = initialCanvasState()

  // Act
  const revealed = canvasReducer(state, {
    type: 'reveal',
    id: 'note-2',
    viewport: VIEWPORT,
  })
  const inView = canvasReducer(state, {
    type: 'reveal',
    id: 'note-1',
    viewport: VIEWPORT,
  })
  const gone = canvasReducer(state, {
    type: 'reveal',
    id: 'note-99',
    viewport: VIEWPORT,
  })

  // Assert
  expect(revealed.camera).toEqual({ x: -1384, y: -744, zoom: 1 })
  expect(revealed.message).toBe(state.message)
  expect(inView).toBe(state)
  expect(gone).toBe(state)
})

test('editing a note selects it, changes its text as it is typed, keeps at most 80 characters and says when it ends', () => {
  // Arrange
  const state = initialCanvasState()

  // Act
  const editing = canvasReducer(state, { type: 'edit-start', id: 'note-1' })
  const typed = canvasReducer(editing, {
    type: 'edit-text',
    id: 'note-1',
    text: 'x'.repeat(100),
  })
  const done = canvasReducer(typed, { type: 'edit-end' })

  // Assert
  expect(editing.editingId).toBe('note-1')
  expect(editing.message).toBe(
    'Editing Sticky note: Ship the draft. Type, then press Escape to finish.',
  )
  expect(phaseOf(editing)).toBe('editing')
  expect(typed.objects[0]?.text).toHaveLength(80)
  expect(done.editingId).toBeNull()
  expect(done.message).toBe(`Finished editing. Sticky note: ${'x'.repeat(80)}.`)
})

test('a shape has no text to edit: starting an edit on it, or typing into it, changes nothing', () => {
  // Arrange
  const state = initialCanvasState()

  // Act
  const edit = canvasReducer(state, { type: 'edit-start', id: 'ellipse-1' })
  const text = canvasReducer(state, {
    type: 'edit-text',
    id: 'ellipse-1',
    text: 'no',
  })

  // Assert
  expect(edit).toBe(state)
  expect(text).toBe(state)
})

test('ending an edit that is not on, as when the field loses focus after Escape, changes nothing', () => {
  // Arrange
  const state = initialCanvasState()

  // Act
  const next = canvasReducer(state, { type: 'edit-end' })

  // Assert
  expect(next).toBe(state)
})

test('selecting another object ends the edit of a note', () => {
  // Arrange
  const editing = canvasReducer(initialCanvasState(), {
    type: 'edit-start',
    id: 'note-1',
  })

  // Act
  const next = canvasReducer(editing, { type: 'select', id: 'ellipse-1' })

  // Assert
  expect(next.editingId).toBeNull()
  expect(next.selectedId).toBe('ellipse-1')
})

test('deleting an object removes it, says how many are left, and clears the selection', () => {
  // Arrange
  const selected = canvasReducer(initialCanvasState(), {
    type: 'select',
    id: 'ellipse-1',
  })

  // Act
  const next = canvasReducer(selected, { type: 'delete', id: null })

  // Assert
  expect(next.objects.map((object) => object.id)).toEqual(['note-1', 'note-2'])
  expect(next.selectedId).toBeNull()
  expect(next.message).toBe('Deleted Shape: Ellipse 1. 2 objects left.')
})

test('deleting the last object says that the canvas is empty and the state becomes Empty canvas', () => {
  // Arrange
  const lastOne: CanvasState = {
    ...initialCanvasState(),
    objects: [UNIT_NOTE],
  }

  // Act
  const next = canvasReducer(lastOne, { type: 'delete', id: 'note-9' })

  // Assert
  expect(next.objects).toEqual([])
  expect(next.message).toBe('Deleted Sticky note: Unit. The canvas is empty.')
  expect(phaseOf(next)).toBe('empty')
})

test('deleting with nothing selected and no id changes nothing', () => {
  // Arrange
  const state = initialCanvasState()

  // Act
  const next = canvasReducer(state, { type: 'delete', id: null })

  // Assert
  expect(next).toBe(state)
})

test('the states are named in the order a pointer gesture, an edit, a selection, an empty canvas, a zoom and then idle', () => {
  // Arrange
  const base = initialCanvasState()
  const zoomed = { ...base, camera: { x: 0, y: 0, zoom: 2 } }

  // Act
  const phases = [
    phaseOf({ ...zoomed, gesture: { kind: 'panning' }, selectedId: 'note-1' }),
    phaseOf({ ...zoomed, editingId: 'note-1', selectedId: 'note-1' }),
    phaseOf({ ...zoomed, selectedId: 'note-1' }),
    phaseOf({ ...zoomed, objects: [] }),
    phaseOf(zoomed),
    phaseOf(base),
  ]

  // Assert
  expect(phases).toEqual([
    'panning',
    'editing',
    'selected',
    'empty',
    'zoomed',
    'idle',
  ])
})

test('the arrow keys pan the view the other way from the content, and Shift goes four times as far', () => {
  // Arrange
  const keys = ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp']

  // Act
  const plain = keys.map((key) => canvasKeyAction(key, false, VIEWPORT))
  const shifted = canvasKeyAction('ArrowRight', true, VIEWPORT)

  // Assert
  expect(plain).toEqual([
    { type: 'pan', dx: -48, dy: 0, announce: true },
    { type: 'pan', dx: 48, dy: 0, announce: true },
    { type: 'pan', dx: 0, dy: -48, announce: true },
    { type: 'pan', dx: 0, dy: 48, announce: true },
  ])
  expect(shifted).toEqual({ type: 'pan', dx: -192, dy: 0, announce: true })
})

test('plus and equals zoom in, minus and underscore zoom out about the middle of the view, 0 resets, and other keys are not the canvas’s', () => {
  // Arrange
  const keyAction = canvasKeyAction

  // Act
  const zoomIn = canvasKeyAction('+', false, VIEWPORT)
  const zoomInOnEquals = canvasKeyAction('=', false, VIEWPORT)
  const zoomOut = canvasKeyAction('-', false, VIEWPORT)
  const zoomOutOnUnderscore = canvasKeyAction('_', true, VIEWPORT)
  const reset = canvasKeyAction('0', false, VIEWPORT)
  const other = keyAction('a', false, VIEWPORT)

  // Assert
  expect(zoomIn).toEqual({
    type: 'zoom',
    factor: 1.25,
    anchor: { x: 200, y: 150 },
    announce: true,
  })
  expect(zoomInOnEquals).toEqual(zoomIn)
  expect(zoomOut).toEqual({
    type: 'zoom',
    factor: 0.8,
    anchor: { x: 200, y: 150 },
    announce: true,
  })
  expect(zoomOutOnUnderscore).toEqual(zoomOut)
  expect(reset).toEqual({ type: 'reset-view' })
  expect(other).toBeNull()
})

test('the keys of a focused object: arrows move it, Shift moves it six times as far, Space toggles, Enter edits a note or selects a shape, Delete and Backspace remove it', () => {
  // Arrange
  const shape: CanvasObject = {
    ...UNIT_NOTE,
    id: 'ellipse-1',
    kind: 'ellipse',
  }

  // Act
  const down = objectKeyAction('ArrowDown', false, UNIT_NOTE)
  const farLeft = objectKeyAction('ArrowLeft', true, UNIT_NOTE)
  const space = objectKeyAction(' ', false, UNIT_NOTE)
  const enterOnNote = objectKeyAction('Enter', false, UNIT_NOTE)
  const enterOnShape = objectKeyAction('Enter', false, shape)
  const remove = objectKeyAction('Delete', false, UNIT_NOTE)
  const backspace = objectKeyAction('Backspace', false, UNIT_NOTE)
  const other = objectKeyAction('+', false, UNIT_NOTE)

  // Assert
  expect(down).toEqual({
    type: 'move',
    id: 'note-9',
    dx: 0,
    dy: 8,
    announce: true,
  })
  expect(farLeft).toEqual({
    type: 'move',
    id: 'note-9',
    dx: -48,
    dy: 0,
    announce: true,
  })
  expect(space).toEqual({ type: 'toggle', id: 'note-9' })
  expect(enterOnNote).toEqual({ type: 'edit-start', id: 'note-9' })
  expect(enterOnShape).toEqual({ type: 'select', id: 'ellipse-1' })
  expect(remove).toEqual({ type: 'delete', id: 'note-9' })
  expect(backspace).toEqual(remove)
  expect(other).toBeNull()
})

test('a turn of the wheel upward zooms in and downward zooms out, by lines as well as by pixels, and a wild delta is held to a notch or two', () => {
  // Arrange
  const wildDelta = -100000

  // Act
  const inByPixels = wheelZoomFactor(-100, 0)
  const outByPixels = wheelZoomFactor(100, 0)
  const inByLines = wheelZoomFactor(-3, 1)
  const wild = wheelZoomFactor(wildDelta, 0)

  // Assert
  expect(inByPixels).toBeCloseTo(1.2214, 4)
  expect(outByPixels).toBeCloseTo(0.8187, 4)
  expect(inByLines).toBeCloseTo(1.1008, 4)
  expect(wild).toBeCloseTo(1.8221, 4)
})

test('the words for the view name the world place at its top left and the zoom in whole percent', () => {
  // Arrange
  const camera = { x: -48, y: 24, zoom: 1.25 }

  // Act
  const words = viewWords(camera)

  // Assert
  expect(words).toBe('View: top left at 38, -19, zoom 125%.')
})

test('hits an object within its 44 px minimum target at 25 percent zoom while keeping an ellipse corner empty at 100 percent', () => {
  // Arrange
  const objects = initialCanvasState().objects
  const ellipseCorner = { x: 208, y: 62 }
  // At 25 percent zoom, Ellipse 1 (center 276, 108; height 96 -> 24 px) extends its hit box 88 world units (22 px) vertically
  const aboveEllipseAtQuarterZoom = { x: 276, y: 24 }

  // Act
  const cornerAtFullZoom = objectAt(objects, ellipseCorner, 1)
  const aboveAtFullZoom = objectAt(objects, aboveEllipseAtQuarterZoom, 1)
  const aboveAtQuarterZoom = objectAt(objects, aboveEllipseAtQuarterZoom, 0.25)

  // Assert
  expect(cornerAtFullZoom).toBeNull()
  expect(aboveAtFullZoom).toBeNull()
  expect(aboveAtQuarterZoom?.id).toBe('ellipse-1')
})
