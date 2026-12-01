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

test('DESIGN.md gives the heights from which the whole stage is in the first screen that entry-page.css budgets for it, without a touch screen, on a laptop with one and on a tablet', () => {
  // Arrange
  const designDocument = readFileSync(
    new URL('./DESIGN.md', import.meta.url),
    'utf8',
  )
  const entryStylesheet = readFileSync(
    new URL('./features/entry/entry-page.css', import.meta.url),
    'utf8',
  )

  // Act
  const stageTopsPx = [
    ...entryStylesheet.matchAll(/--first-screen-top: (?<px>\d+)px;/gu),
  ].map((found) => Number(found.groups?.px))
  const labelStripsPx = [
    ...entryStylesheet.matchAll(/--stage-label-strip: (?<px>\d+)px;/gu),
  ].map((found) => Number(found.groups?.px))
  // The document's lines break anywhere: any run of white space stands between two words
  const documentedHeightsPx = [
    ...designDocument.matchAll(/At\s+1280\s+by\s+(?<px>\d+)\s+and\s+above/gu),
    ...designDocument.matchAll(
      /the\s+whole\s+stage\s+is\s+in\s+the\s+first\s+screen\s+from\s+(?<px>\d+)px\s+high/gu,
    ),
  ].map((found) => Number(found.groups?.px))

  // Assert
  // The stage's top without a touch screen and with one, whose targets above the stage are taller, and the label's strip
  expect([stageTopsPx, labelStripsPx]).toEqual([[374, 431], [60]])
  // Each the stage's top, the strip where there is one, and the 1024 by 576 window: scaled to the narrowest stage
  // beside the Prompt (615px wide, 346px high) under a fine primary pointer, at its own height under a coarse one
  expect(documentedHeightsPx).toEqual([
    374 + 346,
    431 + 60 + 346,
    431 + 60 + 576,
  ])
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
