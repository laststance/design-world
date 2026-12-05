import { expect, test } from 'vitest'

import {
  DESKTOP_CAPABILITIES,
  REST_INTERACTION,
  capabilitiesFrom,
  capabilitiesFromKey,
  capabilitiesKey,
  cardStateOf,
  describeCapabilities,
  inputModeOf,
  interactionReducer,
  modeFor,
  revealReasonOf,
  verdictOf,
} from './hover-model.ts'
import type { InputCapabilities } from './hover-model.ts'

/** A phone: nothing hovers and the finger is the only pointer. */
const PHONE: InputCapabilities = {
  hover: 'none',
  anyHover: 'none',
  pointer: 'coarse',
  anyPointer: 'coarse',
}

/** A tablet with a mouse paired: the finger is the main input, and the mouse can hover. */
const TABLET_WITH_MOUSE: InputCapabilities = {
  hover: 'none',
  anyHover: 'hover',
  pointer: 'coarse',
  anyPointer: 'fine',
}

test('a mouse answers hover and fine for the main input and for any input', () => {
  // Arrange
  const answers = new Set([
    '(hover: hover)',
    '(any-hover: hover)',
    '(pointer: fine)',
    '(any-pointer: fine)',
  ])

  // Act
  const capabilities = capabilitiesFrom((query) => answers.has(query))

  // Assert
  expect(capabilities).toEqual({
    hover: 'hover',
    anyHover: 'hover',
    pointer: 'fine',
    anyPointer: 'fine',
  })
})

test('a phone answers none for hover and coarse for the pointer', () => {
  // Arrange
  const answers = new Set(['(pointer: coarse)', '(any-pointer: coarse)'])

  // Act
  const capabilities = capabilitiesFrom((query) => answers.has(query))

  // Assert
  expect(capabilities).toEqual(PHONE)
})

test('a device with no pointer at all answers none for both pointer features', () => {
  // Arrange
  const answers = new Set<string>()

  // Act
  const capabilities = capabilitiesFrom((query) => answers.has(query))

  // Assert
  expect(capabilities.pointer).toBe('none')
  expect(capabilities.anyPointer).toBe('none')
})

test('a tablet with a paired mouse reports a coarse main pointer and a fine best pointer', () => {
  // Arrange
  const answers = new Set([
    '(any-hover: hover)',
    '(pointer: coarse)',
    '(any-pointer: fine)',
    '(any-pointer: coarse)',
  ])

  // Act
  const capabilities = capabilitiesFrom((query) => answers.has(query))

  // Assert
  expect(capabilities).toEqual(TABLET_WITH_MOUSE)
})

test('the key of the capabilities reads back to the same capabilities', () => {
  // Arrange
  const key = capabilitiesKey(TABLET_WITH_MOUSE)

  // Act
  const capabilities = capabilitiesFromKey(key)

  // Assert
  expect(key).toBe('none|hover|coarse|fine')
  expect(capabilities).toEqual(TABLET_WITH_MOUSE)
})

test('a key that is missing parts reads as a desktop', () => {
  // Arrange
  const key = ''

  // Act
  const capabilities = capabilitiesFromKey(key)

  // Assert
  expect(capabilities).toEqual({
    hover: 'hover',
    anyHover: 'hover',
    pointer: 'fine',
    anyPointer: 'fine',
  })
})

test('a device whose main input can hover is judged as a pointer and any other as touch', () => {
  // Arrange
  const devices = [DESKTOP_CAPABILITIES, PHONE, TABLET_WITH_MOUSE]

  // Act
  const modes = devices.map(inputModeOf)

  // Assert
  expect(modes).toEqual(['pointer', 'touch', 'touch'])
})

test('the reader can force touch on a device that hovers, and the device decides otherwise', () => {
  // Arrange
  const capabilities = DESKTOP_CAPABILITIES

  // Act
  const modes = [
    modeFor('device', capabilities),
    modeFor('touch', capabilities),
    modeFor('pointer', PHONE),
  ]

  // Assert
  expect(modes).toEqual(['pointer', 'touch', 'pointer'])
})

test('the report has one line for each of the four features, in words that say what the value means', () => {
  // Arrange
  const capabilities = PHONE

  // Act
  const lines = describeCapabilities(capabilities)

  // Assert
  expect(lines).toEqual([
    {
      query: '(hover: hover)',
      value: 'none',
      meaning: 'The main input cannot hover',
    },
    {
      query: '(any-hover: hover)',
      value: 'none',
      meaning: 'At least one input cannot hover',
    },
    {
      query: '(pointer: fine)',
      value: 'coarse',
      meaning: 'The main pointer is blunt, like a finger',
    },
    {
      query: '(any-pointer: fine)',
      value: 'coarse',
      meaning: 'The best pointer is blunt, like a finger',
    },
  ])
})

test('the report of a mouse says the pointer is precise and the main input can hover', () => {
  // Arrange
  const capabilities = DESKTOP_CAPABILITIES

  // Act
  const lines = describeCapabilities(capabilities)

  // Assert
  expect(lines.map((line) => line.meaning)).toEqual([
    'The main input can hover',
    'At least one input can hover',
    'The main pointer is precise, like a mouse',
    'The best pointer is precise, like a mouse',
  ])
})

test('the verdict warns against hiding anything behind hover on a device that cannot hover', () => {
  // Arrange
  const devices = [DESKTOP_CAPABILITIES, TABLET_WITH_MOUSE, PHONE]

  // Act
  const verdicts = devices.map(verdictOf)

  // Assert
  expect(verdicts).toEqual([
    'This device can hover, so hover styles will show. Give keyboard focus the same look.',
    'The main input cannot hover, but another can. Do not hide anything behind hover.',
    'This device cannot hover. Anything a hover would reveal must already be on the page.',
  ])
})

test('a mouse arriving over the card marks the pointer as resting on it', () => {
  // Arrange
  const state = REST_INTERACTION

  // Act
  const next = interactionReducer(state, {
    type: 'pointer-over',
    pointerType: 'mouse',
  })

  // Assert
  expect(next.isPointerOver).toBe(true)
})

test('a finger arriving over the card does not mark the pointer as resting on it', () => {
  // Arrange
  const state = REST_INTERACTION

  // Act
  const next = interactionReducer(state, {
    type: 'pointer-over',
    pointerType: 'touch',
  })

  // Assert
  expect(next.isPointerOver).toBe(false)
})

test('leaving the card ends the hover and a press that was down on it', () => {
  // Arrange
  const state = { isPointerOver: true, isFocusVisible: false, isPressed: true }

  // Act
  const next = interactionReducer(state, { type: 'pointer-out' })

  // Assert
  expect(next).toEqual({
    isPointerOver: false,
    isFocusVisible: false,
    isPressed: false,
  })
})

test('focus that comes from a mouse press draws no focus state and focus from the keyboard does', () => {
  // Arrange
  const state = REST_INTERACTION

  // Act
  const fromMouse = interactionReducer(state, {
    type: 'focus-in',
    isKeyboard: false,
  })
  const fromKeyboard = interactionReducer(state, {
    type: 'focus-in',
    isKeyboard: true,
  })

  // Assert
  expect(fromMouse.isFocusVisible).toBe(false)
  expect(fromKeyboard.isFocusVisible).toBe(true)
})

test('press start and press end set and clear the press', () => {
  // Arrange
  const down = interactionReducer(REST_INTERACTION, { type: 'press-start' })

  // Act
  const up = interactionReducer(down, { type: 'press-end' })

  // Assert
  expect(down.isPressed).toBe(true)
  expect(up.isPressed).toBe(false)
})

test('focus leaving the card clears the focus state', () => {
  // Arrange
  const state = { ...REST_INTERACTION, isFocusVisible: true }

  // Act
  const next = interactionReducer(state, { type: 'focus-out' })

  // Assert
  expect(next.isFocusVisible).toBe(false)
})

test('the card state follows press over focus over hover, and a disabled card is disabled whatever happens', () => {
  // Arrange
  const everything = {
    isPointerOver: true,
    isFocusVisible: true,
    isPressed: true,
  }
  const hoverAndFocus = { ...everything, isPressed: false }
  const hoverOnly = { ...hoverAndFocus, isFocusVisible: false }

  // Act
  const states = [
    cardStateOf('pointer', everything, false),
    cardStateOf('pointer', hoverAndFocus, false),
    cardStateOf('pointer', hoverOnly, false),
    cardStateOf('pointer', REST_INTERACTION, false),
    cardStateOf('pointer', everything, true),
  ]

  // Assert
  expect(states).toEqual(['press', 'focus', 'hover', 'rest', 'disabled'])
})

test('a card judged as touch never shows the hover state, and rests as touch with no hover', () => {
  // Arrange
  const mouseOver = { ...REST_INTERACTION, isPointerOver: true }

  // Act
  const state = cardStateOf('touch', mouseOver, false)

  // Assert
  expect(state).toBe('touch')
})

test('the details are never behind hover alone: the keyboard focus and a device that cannot hover show them too', () => {
  // Arrange
  const hovering = { ...REST_INTERACTION, isPointerOver: true }
  const focused = { ...REST_INTERACTION, isFocusVisible: true }

  // Act
  const reasons = [
    revealReasonOf('pointer', REST_INTERACTION),
    revealReasonOf('pointer', hovering),
    revealReasonOf('pointer', focused),
    revealReasonOf('touch', REST_INTERACTION),
  ]

  // Assert
  expect(reasons).toEqual([null, 'hover', 'focus', 'no-hover'])
})
