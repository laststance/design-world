import { expect, test } from 'vitest'

import {
  ALL_LAYERS_OFF,
  ALL_LAYERS_ON,
  codeTokensOf,
  GLASS_LAYERS,
  glassDeclarations,
  glassStyle,
  layersOnWords,
} from './glass-layers.ts'

test('holds the five layers of the glass look, each named once: blur, tint, highlight, edge and shadow', () => {
  // Arrange
  const layers = GLASS_LAYERS

  // Act
  const names = layers.map((layer) => layer.name)

  // Assert
  expect(names).toEqual(['Blur', 'Tint', 'Highlight', 'Edge', 'Shadow'])
})

test('paints nothing of its own while every layer is off: no filter, no wash, no gradient, a border that is not drawn and no shadow', () => {
  // Arrange
  const layers = ALL_LAYERS_OFF

  // Act
  const style = glassStyle(layers)

  // Assert
  expect(style).toEqual({
    backdropFilter: undefined,
    WebkitBackdropFilter: undefined,
    backgroundColor: 'transparent',
    backgroundImage: undefined,
    border: '1px solid transparent',
    boxShadow: 'none',
  })
})

test('sets every property while every layer is on, the highlight line and the shadow in one box-shadow', () => {
  // Arrange
  const layers = ALL_LAYERS_ON

  // Act
  const style = glassStyle(layers)

  // Assert
  expect(style.backdropFilter).toBe('blur(16px) saturate(170%)')
  expect(style.backgroundColor).toBe('rgb(255 255 255 / 14%)')
  expect(style.border).toBe('1px solid rgb(255 255 255 / 55%)')
  expect(style.boxShadow).toBe(
    'inset 0 1px 0 rgb(255 255 255 / 70%), 0 18px 40px rgb(5 8 40 / 45%)',
  )
})

test('turns off one layer and leaves the others: without the edge the border is not drawn and the blur stays', () => {
  // Arrange
  const layers = { ...ALL_LAYERS_ON, edge: false }

  // Act
  const style = glassStyle(layers)

  // Assert
  expect(style.border).toBe('1px solid transparent')
  expect(style.backdropFilter).toBe('blur(16px) saturate(170%)')
})

test('gives the shadow alone its own box-shadow, without the highlight line', () => {
  // Arrange
  const layers = { ...ALL_LAYERS_OFF, shadow: true }

  // Act
  const style = glassStyle(layers)

  // Assert
  expect(style.boxShadow).toBe('0 18px 40px rgb(5 8 40 / 45%)')
})

test('writes one declaration for each property the layers that are on set, and none while every layer is off', () => {
  // Arrange
  const some = { ...ALL_LAYERS_OFF, blur: true, edge: true }

  // Act
  const written = glassDeclarations(some)

  // Assert
  expect(written).toEqual([
    'backdrop-filter: blur(16px) saturate(170%);',
    'border: 1px solid rgb(255 255 255 / 55%);',
  ])
  expect(glassDeclarations(ALL_LAYERS_OFF)).toEqual([])
})

test('names the layers that are on in the order of the layers, and says none when none is', () => {
  // Arrange
  const some = { ...ALL_LAYERS_OFF, shadow: true, blur: true }

  // Act
  const words = [layersOnWords(some), layersOnWords(ALL_LAYERS_OFF)]

  // Assert
  expect(words).toEqual(['Blur, Shadow', 'none'])
})

test("cuts each declaration of the readout between its words, never inside a gradient's name or one rgb() value, and its tokens joined by spaces give the declaration back", () => {
  // Arrange
  const declarations = glassDeclarations(ALL_LAYERS_ON)

  // Act
  const tokens = declarations.map(codeTokensOf)

  // Assert
  expect(tokens[2]).toEqual([
    'background-image:',
    'linear-gradient(180deg,',
    'rgb(255 255 255 / 34%),',
    'rgb(255 255 255 / 0%)',
    '55%);',
  ])
  expect(tokens.map((line) => line.join(' '))).toEqual(declarations)
})
