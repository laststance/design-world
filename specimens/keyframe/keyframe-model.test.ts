import { expect, test } from 'vitest'

import {
  addKeyframe,
  canMoveInTime,
  cssOf,
  describePose,
  ghostTimes,
  initialKeyframeState,
  keyframeReducer,
  moveKeyframe,
  percentOf,
  phaseOf,
  placeOf,
  poseAt,
  snapTime,
  timeForKey,
  timeFromPointer,
} from './keyframe-model.ts'
import type {
  KeyframeAction,
  KeyframeState,
  TimelineKeyframe,
} from './keyframe-model.ts'

/** The keyframes the animation starts with: 0 ms, 400 ms and 1000 ms. */
const THREE: readonly TimelineKeyframe[] = [
  { id: 1, timeMs: 0, x: 0, opacity: 1 },
  { id: 2, timeMs: 400, x: 70, opacity: 0.4 },
  { id: 3, timeMs: 1000, x: 100, opacity: 1 },
]

/**
 * Runs a list of actions through the reducer from the first state.
 *
 * @param actions - What happens, in order.
 * @returns The state after the last action.
 */
function run(actions: readonly KeyframeAction[]): KeyframeState {
  return actions.reduce(keyframeReducer, initialKeyframeState())
}

test('a time is rounded to the nearest 10 ms and kept on the timeline', () => {
  // Arrange
  const times = [403.7, -50, 1400, 995]

  // Act
  const snapped = times.map(snapTime)

  // Assert
  expect(snapped).toEqual([400, 0, 1000, 1000])
})

test('the place of a pointer along the track is a time, and a track with no width gives 0', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const middle = timeFromPointer(250, 50, 400)
  const past = timeFromPointer(900, 50, 400)
  const empty = timeFromPointer(250, 50, 0)

  // Assert
  expect(middle).toBe(500)
  expect(past).toBe(1000)
  expect(empty).toBe(0)
})

test('the arrow keys move a handle 10 ms, Shift moves it 100 ms, Home and End go to the ends and other keys do nothing', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const answers = [
    timeForKey(400, 'ArrowRight', false),
    timeForKey(400, 'ArrowLeft', false),
    timeForKey(400, 'ArrowRight', true),
    timeForKey(400, 'ArrowLeft', true),
    timeForKey(400, 'Home', false),
    timeForKey(400, 'End', false),
    timeForKey(400, 'Tab', false),
  ]

  // Assert
  expect(answers).toEqual([410, 390, 500, 300, 0, 1000, null])
})

test('the frames between two keyframes are worked out in a straight line', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const atStart = poseAt(THREE, 0)
  const quarterWay = poseAt(THREE, 200)
  const atMiddleKeyframe = poseAt(THREE, 400)
  const afterIt = poseAt(THREE, 700)
  const atEnd = poseAt(THREE, 1000)

  // Assert
  expect(atStart).toEqual({ x: 0, opacity: 1 })
  expect(quarterWay.x).toBeCloseTo(35, 5)
  expect(quarterWay.opacity).toBeCloseTo(0.7, 5)
  expect(atMiddleKeyframe).toEqual({ x: 70, opacity: 0.4 })
  expect(afterIt.x).toBeCloseTo(85, 5)
  expect(afterIt.opacity).toBeCloseTo(0.7, 5)
  expect(atEnd).toEqual({ x: 100, opacity: 1 })
})

test('before the first keyframe and after the last the values stay as they were pinned, and no keyframes pin nothing', () => {
  // Arrange
  const late: readonly TimelineKeyframe[] = [
    { id: 1, timeMs: 200, x: 10, opacity: 0.5 },
    { id: 2, timeMs: 800, x: 90, opacity: 0.9 },
  ]

  // Act
  const before = poseAt(late, 0)
  const after = poseAt(late, 1000)
  const none = poseAt([], 500)

  // Assert
  expect(before).toEqual({ x: 10, opacity: 0.5 })
  expect(after).toEqual({ x: 90, opacity: 0.9 })
  expect(none).toEqual({ x: 0, opacity: 1 })
})

test('eleven in-between frames are drawn, one every 100 ms from 0 to 1000', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const times = ghostTimes()

  // Assert
  expect(times).toHaveLength(11)
  expect(times[0]).toBe(0)
  expect(times[1]).toBe(100)
  expect(times.at(-1)).toBe(1000)
})

test('only a keyframe between the ends can move in time', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const answers = [1, 2, 3].map((id) => canMoveInTime(THREE, id))

  // Assert
  expect(answers).toEqual([false, true, false])
})

test('a keyframe dragged past its neighbours stops 20 ms short of them', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const late = moveKeyframe(THREE, 2, 5000)
  const early = moveKeyframe(THREE, 2, 0)

  // Assert
  expect(late.find((keyframe) => keyframe.id === 2)?.timeMs).toBe(980)
  expect(early.find((keyframe) => keyframe.id === 2)?.timeMs).toBe(20)
})

test('the first and the last keyframe do not move in time', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const moved = moveKeyframe(THREE, 1, 300)

  // Assert
  expect(moved).toBe(THREE)
})

test('a new keyframe goes in the middle of the widest gap with the values the motion already had there', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const added = addKeyframe(THREE, 4)

  // Assert
  expect(added.map((keyframe) => keyframe.timeMs)).toEqual([0, 400, 700, 1000])
  expect(added[2]).toEqual({ id: 4, timeMs: 700, x: 85, opacity: 0.7 })
})

test('no fifth keyframe is added', () => {
  // Arrange
  const four = addKeyframe(THREE, 4)

  // Act
  const five = addKeyframe(four, 5)

  // Assert
  expect(five).toBe(four)
})

test('the keyframes are written as CSS percentages of the duration', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const css = cssOf(THREE)

  // Assert
  expect(css).toBe(
    [
      '@keyframes glide {',
      '  0% { left: 0%; opacity: 1 }',
      '  40% { left: 70%; opacity: 0.4 }',
      '  100% { left: 100%; opacity: 1 }',
      '}',
    ].join('\n'),
  )
  expect(percentOf(250)).toBe('25%')
})

test('a pose is written with the position in whole percent and the opacity in hundredths', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const words = describePose({ x: 70.4, opacity: 0.4 })

  // Assert
  expect(words).toBe('position 70%, opacity 0.40')
  expect(placeOf(THREE, 3)).toBe(3)
  expect(placeOf(THREE, 99)).toBe(0)
})

test('the animation starts with three keyframes, nothing selected and the playhead at 0', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const state = initialKeyframeState()

  // Assert
  expect(state.keyframes).toEqual(THREE)
  expect(state.selectedId).toBeNull()
  expect(state.playheadMs).toBe(0)
  expect(phaseOf(state, false)).toBe('paused')
})

test('selecting a keyframe says which one and what it pins, and makes the state Keyframe selected', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const state = run([{ type: 'select', id: 2 }])

  // Assert
  expect(state.selectedId).toBe(2)
  expect(state.message).toBe(
    'Keyframe 2 selected: 400 ms, position 70%, opacity 0.40.',
  )
  expect(phaseOf(state, false)).toBe('selected')
})

test('scrubbing sets the playhead snapped to 10 ms, stops a running animation, and the state is Scrubbing while the playhead is held', () => {
  // Arrange
  const playing = run([{ type: 'play' }])

  // Act
  const held = keyframeReducer(
    keyframeReducer(playing, { type: 'grab', target: 'playhead' }),
    { type: 'scrub', ms: 503 },
  )
  const released = keyframeReducer(held, { type: 'release' })

  // Assert
  expect(held.playheadMs).toBe(500)
  expect(held.isPlaying).toBe(false)
  expect(phaseOf(held, false)).toBe('scrubbing')
  expect(released.holding).toBe('none')
  expect(released.message).toBe(
    'Playhead at 500 ms: position 75%, opacity 0.50.',
  )
})

test('dragging a keyframe moves it in time, selects it, and the state is Keyframe dragging until it is dropped', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const held = run([
    { type: 'grab', target: 'keyframe' },
    { type: 'move', id: 2, ms: 560 },
  ])
  const dropped = keyframeReducer(held, { type: 'release' })

  // Assert
  expect(held.keyframes[1]?.timeMs).toBe(560)
  expect(held.selectedId).toBe(2)
  expect(phaseOf(held, false)).toBe('dragging')
  expect(dropped.message).toBe(
    'Dropped. Keyframe 2 selected: 560 ms, position 70%, opacity 0.40.',
  )
})

test('the sliders set the values of the selected keyframe, in whole percent and in steps of 0.05', () => {
  // Arrange
  const selected = run([{ type: 'select', id: 2 }])

  // Act
  const moved = keyframeReducer(selected, {
    type: 'set',
    field: 'x',
    value: 150,
  })
  const faded = keyframeReducer(moved, {
    type: 'set',
    field: 'opacity',
    value: 0.33,
  })

  // Assert
  expect(moved.keyframes[1]?.x).toBe(100)
  expect(faded.keyframes[1]?.opacity).toBe(0.35)
})

test('a slider moved with no keyframe selected changes nothing', () => {
  // Arrange
  const state = initialKeyframeState()

  // Act
  const next = keyframeReducer(state, { type: 'set', field: 'x', value: 50 })

  // Assert
  expect(next).toBe(state)
})

test('adding a keyframe selects it and says the motion did not change; removing it says the neighbours take over', () => {
  // Arrange (nothing to build: the inputs are written in the calls below)
  // Act
  const added = run([{ type: 'add' }])
  const removed = keyframeReducer(added, { type: 'remove' })

  // Assert
  expect(added.keyframes.map((keyframe) => keyframe.timeMs)).toEqual([
    0, 400, 700, 1000,
  ])
  expect(added.selectedId).toBe(4)
  expect(added.message).toBe(
    'Added a keyframe at 700 ms with the values the motion already had there, so the motion did not change.',
  )
  expect(removed.keyframes).toHaveLength(3)
  expect(removed.selectedId).toBeNull()
  expect(removed.message).toBe(
    'Removed keyframe 3: the frames on both sides of it are worked out again from its neighbours.',
  )
})

test('the first and the last keyframe cannot be removed, and a full animation takes no more keyframes', () => {
  // Arrange
  const first = run([{ type: 'select', id: 1 }])
  const full = run([{ type: 'add' }])

  // Act
  const afterRemove = keyframeReducer(first, { type: 'remove' })
  const afterAdd = keyframeReducer(full, { type: 'add' })

  // Assert
  expect(afterRemove.keyframes).toHaveLength(3)
  expect(afterAdd.keyframes).toHaveLength(4)
  expect(afterAdd).toBe(full)
})

test('Play runs from where the playhead is, and the animation stops by itself at 1000 ms', () => {
  // Arrange
  const playing = run([{ type: 'scrub', ms: 300 }, { type: 'play' }])

  // Act
  const midway = keyframeReducer(playing, { type: 'tick', deltaMs: 200 })
  const ended = keyframeReducer(midway, { type: 'tick', deltaMs: 900 })

  // Assert
  expect(playing.message).toBe('Playing from 300 ms.')
  expect(phaseOf(playing, false)).toBe('playing')
  expect(midway.playheadMs).toBe(500)
  expect(ended.playheadMs).toBe(1000)
  expect(ended.isPlaying).toBe(false)
  expect(ended.message).toBe('Reached 1000 ms and stopped.')
})

test('Play at the end starts again from 0, and a tick after the animation stopped says nothing', () => {
  // Arrange
  const atEnd = run([{ type: 'scrub', ms: 1000 }])

  // Act
  const restarted = keyframeReducer(atEnd, { type: 'play' })
  const lateTick = keyframeReducer(atEnd, { type: 'tick', deltaMs: 50 })

  // Assert
  expect(restarted.playheadMs).toBe(0)
  expect(lateTick).toBe(atEnd)
})

test('Pause stops the animation where it is and says so', () => {
  // Arrange
  const playing = run([{ type: 'play' }])
  const later = keyframeReducer(playing, { type: 'tick', deltaMs: 250 })

  // Act
  const paused = keyframeReducer(later, { type: 'pause' })

  // Assert
  expect(paused.isPlaying).toBe(false)
  expect(paused.message).toBe('Paused at 250 ms.')
})

test('Reset brings back the three keyframes and keeps the numbers of new keyframes unique', () => {
  // Arrange
  const changed = run([{ type: 'add' }, { type: 'scrub', ms: 600 }])

  // Act
  const reset = keyframeReducer(changed, { type: 'reset' })
  const next = keyframeReducer(reset, { type: 'add' })

  // Assert
  expect(reset.keyframes).toEqual(THREE)
  expect(reset.playheadMs).toBe(0)
  expect(next.selectedId).toBe(5)
})

test('less motion asked for makes the state Reduced motion unless the reader is playing, scrubbing or dragging', () => {
  // Arrange
  const rest = initialKeyframeState()
  const scrubbing = run([{ type: 'grab', target: 'playhead' }])
  const dragging = run([{ type: 'grab', target: 'keyframe' }])

  // Act
  const names = [
    phaseOf(rest, true),
    phaseOf(scrubbing, true),
    phaseOf(dragging, true),
  ]

  // Assert
  expect(names).toEqual(['reduced', 'scrubbing', 'dragging'])
})
