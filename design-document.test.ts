import { readFileSync } from 'node:fs'

import { expect, test } from 'vitest'

import { readCustomProperty } from './lib/custom-property.ts'

/** A row of a token table in DESIGN.md: the token and its value, each in backticks, in the first two cells. */
const TOKEN_ROW = /^\|\s*`(?<token>--[\w-]+)`\s*\|\s*`(?<value>[^`]+)`\s*\|/gmu

test('DESIGN.md lists the colour values that theme.css declares', () => {
  // Arrange
  const designDocument = readFileSync(
    new URL('./DESIGN.md', import.meta.url),
    'utf8',
  )
  const themeStylesheet = readFileSync(
    new URL('./theme.css', import.meta.url),
    'utf8',
  )
  const colourTokens = [
    '--bg',
    '--fg',
    '--fg-2',
    '--fg-3',
    '--line',
    '--line-2',
    '--s1',
    '--s2',
    '--s3',
    '--s4',
    '--ok',
    '--no',
  ] as const

  // Act
  const documentedValues = new Map(
    [...designDocument.matchAll(TOKEN_ROW)].map((row) => [
      row.groups?.token,
      row.groups?.value,
    ]),
  )
  const documentedColours = colourTokens.map((token) => [
    token,
    documentedValues.get(token),
  ])
  const themeColours = colourTokens.map((token) => [
    token,
    readCustomProperty(themeStylesheet, token),
  ])

  // Assert
  expect(documentedColours).toEqual(themeColours)
})

test('DESIGN.md lists the radii that theme.css declares', () => {
  // Arrange
  const designDocument = readFileSync(
    new URL('./DESIGN.md', import.meta.url),
    'utf8',
  )
  const themeStylesheet = readFileSync(
    new URL('./theme.css', import.meta.url),
    'utf8',
  )
  const radiusTokens = [
    '--r-media',
    '--r-card',
    '--r-panel',
    '--r-pill',
  ] as const

  // Act
  const documentedValues = new Map(
    [...designDocument.matchAll(TOKEN_ROW)].map((row) => [
      row.groups?.token,
      row.groups?.value,
    ]),
  )
  const documentedRadii = radiusTokens.map((token) => [
    token,
    documentedValues.get(token),
  ])
  const themeRadii = radiusTokens.map((token) => [
    token,
    readCustomProperty(themeStylesheet, token),
  ])

  // Assert
  expect(documentedRadii).toEqual(themeRadii)
})

test('DESIGN.md lists exactly the tokens that the two comparisons check', () => {
  // Arrange
  const designDocument = readFileSync(
    new URL('./DESIGN.md', import.meta.url),
    'utf8',
  )

  // Act
  const documentedTokens = [...designDocument.matchAll(TOKEN_ROW)].map(
    (row) => row.groups?.token,
  )

  // Assert
  expect(documentedTokens).toEqual([
    '--bg',
    '--fg',
    '--fg-2',
    '--fg-3',
    '--line',
    '--line-2',
    '--s1',
    '--s2',
    '--s3',
    '--s4',
    '--ok',
    '--no',
    '--r-media',
    '--r-card',
    '--r-panel',
    '--r-pill',
  ])
})
