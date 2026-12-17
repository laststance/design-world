import { expect, test } from 'vitest'

import {
  END_TICK,
  cueWordsOf,
  delayOf,
  frameOf,
  initialTakeoverState,
  takeoverReducer,
} from './takeover-model.ts'

test('the job begins with the dialog closed, the old name on the page and the first step named', () => {
  // Arrange
  const tick = 0

  // Act
  const frame = frameOf(tick)

  // Assert
  expect(frame).toEqual({
    step: 'open',
    isDialogOpen: false,
    typed: '',
    isSaving: false,
    title: 'Seed list',
  })
})

test('the new name is typed one letter at a time while the step reads Entering the new name', () => {
  // Arrange
  const ticks = [7, 10, 22]

  // Act
  const typed = ticks.map((tick) => frameOf(tick))

  // Assert
  expect(typed.map((frame) => frame.typed)).toEqual([
    'S',
    'Spri',
    'Spring seed list',
  ])
  expect(typed.every((frame) => frame.step === 'type')).toBe(true)
})

test('Save dims and says it is saving, the dialog closes and the page behind it shows the new name', () => {
  // Arrange
  const saving = frameOf(36)
  const after = frameOf(50)

  // Act
  const words = [saving.isSaving, after.isDialogOpen, after.title, after.step]

  // Assert
  expect(words).toEqual([true, false, 'Spring seed list', 'list'])
})

test('a reader who asked for less motion gets the job standing before its first step, the dialog closed and nothing typed, ready to start with no step coming (#1019)', () => {
  // Arrange
  const state = initialTakeoverState(true)

  // Act
  const delay = delayOf(state)
  const frame = frameOf(state.tick)

  // Assert
  expect(state.tick).toBe(0)
  expect(frame.isDialogOpen).toBe(false)
  expect(frame.typed).toBe('')
  expect(cueWordsOf(state).chip).toBe('Ready to start')
  expect(delay).toBeNull()
})

test('the last step ends the job and hands the page back: the bar says so and offers no Cancel', () => {
  // Arrange
  const lastBut = { ...initialTakeoverState(false), tick: END_TICK - 1 }

  // Act
  const finished = takeoverReducer(lastBut, { type: 'tick' })
  const words = cueWordsOf(finished)

  // Assert
  expect(finished.mode).toBe('finished')
  expect(words.banner).toBe('Tarnquoll finished. You are in control.')
  expect(words.isAgentWorking).toBe(false)
  expect(delayOf(finished)).toBeNull()
})

test('Take control stops the assistant at the step it is on and says who is in charge', () => {
  // Arrange
  const working = { ...initialTakeoverState(false), tick: 10 }

  // Act
  const taken = takeoverReducer(working, { type: 'take' })

  // Assert
  expect(taken.tick).toBe(10)
  expect(cueWordsOf(taken)).toEqual({
    banner: 'You are in control. Tarnquoll waits for you.',
    chip: 'You are in control',
    tone: 'taken',
    isAgentWorking: false,
  })
})

test('Cancel in the bar stops the assistant for good, and Pause and Take control do nothing after it', () => {
  // Arrange
  const working = initialTakeoverState(false)

  // Act
  const stopped = takeoverReducer(working, { type: 'cancel' })
  const afterToggle = takeoverReducer(stopped, { type: 'toggle' })
  const afterTake = takeoverReducer(stopped, { type: 'take' })

  // Assert
  expect(cueWordsOf(stopped).chip).toBe('Stopped')
  expect(afterToggle).toBe(stopped)
  expect(afterTake).toBe(stopped)
})

test('Pause keeps the take-over on offer and names the step in the strip, and Resume goes on from it', () => {
  // Arrange
  const working = { ...initialTakeoverState(false), tick: 10 }

  // Act
  const held = takeoverReducer(working, { type: 'toggle' })
  const resumed = takeoverReducer(held, { type: 'toggle' })

  // Assert
  expect(cueWordsOf(held).chip).toBe('Paused: Entering the new name')
  expect(cueWordsOf(held).isAgentWorking).toBe(true)
  expect(delayOf(held)).toBeNull()
  expect(cueWordsOf(resumed).chip).toBe('Entering the new name')
  expect(delayOf(resumed)).toBe(100)
})

test('Start again begins from the first step with the assistant in charge', () => {
  // Arrange
  const stopped = takeoverReducer(initialTakeoverState(false), {
    type: 'cancel',
  })

  // Act
  const again = takeoverReducer(stopped, { type: 'restart' })

  // Assert
  expect(again.tick).toBe(0)
  expect(again.mode).toBe('agent')
  expect(cueWordsOf(again).tone).toBe('agent')
})

test('a job that waits for Play, as it arrives for a reader who asked for less motion, says it is ready to start in the held frame and never that it is working', () => {
  // Arrange
  const waiting = initialTakeoverState(true)

  // Act
  const words = cueWordsOf(waiting)
  const played = cueWordsOf(takeoverReducer(waiting, { type: 'toggle' }))

  // Assert
  expect(words).toEqual({
    banner: 'Tarnquoll is ready to start. Press Play, or take control.',
    chip: 'Ready to start',
    tone: 'held',
    isAgentWorking: true,
  })
  expect(played.banner).toBe('Tarnquoll is working in this window.')
  expect(played.tone).toBe('agent')
})
