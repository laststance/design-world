import { expect, test } from 'vitest'

import {
  clampNumber,
  initialInspectorState,
  inspectorReducer,
  isValidHex,
  resolveFill,
  sectionsFor,
  selectedLayer,
  tokenUsers,
} from './inspector-model.ts'

test('Card A is selected at first, so that the inspector opens on a fill bound to a token', () => {
  // Arrange
  const state = initialInspectorState()

  // Act
  const layer = selectedLayer(state)

  // Assert
  expect(layer?.name).toBe('Card A')
  expect(state.layers.map((candidate) => candidate.name)).toEqual([
    'Cover',
    'Title block',
    'Features',
    'Card A',
    'Card B',
    'Closing',
    'Badge',
  ])
})

test('selecting a layer rebuilds the inspector for it: a frame has a layout section and a shape does not', () => {
  // Arrange
  const frameSelected = inspectorReducer(initialInspectorState(), {
    type: 'select',
    id: 'features',
  })
  const shapeSelected = inspectorReducer(frameSelected, {
    type: 'select',
    id: 'card-a',
  })

  // Act
  const frame = selectedLayer(frameSelected)
  const shape = selectedLayer(shapeSelected)
  const frameSections = frame === undefined ? [] : sectionsFor(frame)
  const shapeSections = shape === undefined ? [] : sectionsFor(shape)

  // Assert
  expect(frameSections).toEqual([
    'position',
    'layout',
    'size',
    'appearance',
    'fill',
  ])
  expect(shapeSections).toEqual(['position', 'size', 'appearance', 'fill'])
})

test('a number is brought to the range its field allows, so that opacity never passes 100 and a size never goes under 8', () => {
  // Arrange
  const state = initialInspectorState()

  // Act
  const opacity = inspectorReducer(state, {
    type: 'setNumber',
    id: 'badge',
    prop: 'opacity',
    value: 140,
  })
  const width = inspectorReducer(state, {
    type: 'setNumber',
    id: 'badge',
    prop: 'w',
    value: 2,
  })

  // Assert
  expect(opacity.layers.find((layer) => layer.id === 'badge')?.opacity).toBe(
    100,
  )
  expect(width.layers.find((layer) => layer.id === 'badge')?.w).toBe(8)
  expect(clampNumber('x', 12.6)).toBe(13)
})

test('changing the shade of a token changes the colour of every layer bound to it and no layer with a plain colour', () => {
  // Arrange
  const before = initialInspectorState()

  // Act
  const after = inspectorReducer(before, { type: 'nextShade', token: 'accent' })
  const cardA = after.layers.find((layer) => layer.id === 'card-a')
  const closing = after.layers.find((layer) => layer.id === 'closing')

  // Assert
  expect(cardA === undefined ? '' : resolveFill(cardA.fill, after.shades)).toBe(
    '#3d8a70',
  )
  expect(
    closing === undefined ? '' : resolveFill(closing.fill, after.shades),
  ).toBe('#1f3d36')
  expect(tokenUsers(after, 'accent')).toBe(2)
})

test('the shades of a token come round to the first after the last', () => {
  // Arrange
  let state = initialInspectorState()

  // Act
  // Three turns walk through the three shades and come back
  for (let turn = 0; turn < 3; turn += 1) {
    state = inspectorReducer(state, { type: 'nextShade', token: 'ink' })
  }

  // Assert
  expect(state.shades.ink).toBe(0)
})

test('detaching a fill keeps the colour it showed, and binding a token again gives the name back', () => {
  // Arrange
  const shaded = inspectorReducer(initialInspectorState(), {
    type: 'nextShade',
    token: 'accent',
  })

  // Act
  const detached = inspectorReducer(shaded, {
    type: 'detachFill',
    id: 'card-a',
  })
  const rebound = inspectorReducer(detached, {
    type: 'bindToken',
    id: 'card-a',
    token: 'ink',
  })

  // Assert
  expect(detached.layers.find((layer) => layer.id === 'card-a')?.fill).toEqual({
    kind: 'hex',
    hex: '#3d8a70',
  })
  expect(rebound.layers.find((layer) => layer.id === 'card-a')?.fill).toEqual({
    kind: 'token',
    token: 'ink',
  })
  expect(tokenUsers(detached, 'accent')).toBe(1)
})

test('a hex colour is taken only with its hash and six digits, and a text that is none changes nothing', () => {
  // Arrange
  const state = initialInspectorState()

  // Act
  const good = inspectorReducer(state, {
    type: 'setHex',
    id: 'badge',
    hex: '#2F6F5A',
  })
  const bad = inspectorReducer(state, {
    type: 'setHex',
    id: 'badge',
    hex: '2f6f5a',
  })

  // Assert
  expect(good.layers.find((layer) => layer.id === 'badge')?.fill).toEqual({
    kind: 'hex',
    hex: '#2f6f5a',
  })
  expect(bad).toBe(state)
  expect(isValidHex('#12345')).toBe(false)
})

test('a section that is folded stays folded for the next layer and opens again when toggled twice', () => {
  // Arrange
  const folded = inspectorReducer(initialInspectorState(), {
    type: 'toggleSection',
    section: 'fill',
  })

  // Act
  const next = inspectorReducer(folded, { type: 'select', id: 'cover' })
  const opened = inspectorReducer(next, {
    type: 'toggleSection',
    section: 'fill',
  })

  // Assert
  expect(next.closedSections).toEqual(['fill'])
  expect(opened.closedSections).toEqual([])
})
