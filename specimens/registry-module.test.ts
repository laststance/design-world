import { expect, test } from 'vitest'

import {
  pieceRegistrySource,
  specimenRegistrySource,
} from './registry-module.ts'

test('a React specimen is registered by the file its variant names, so no other specimen is bundled', () => {
  // Arrange
  const variants = [{ id: 'drawer--push', specimen: 'drawer/Push.tsx' }]

  // Act
  const source = specimenRegistrySource(variants, '/project')

  // Assert
  expect(source).toBe(
    [
      'import { lazy } from "react"',
      '',
      'export const SPECIMENS = {',
      '  "drawer--push": lazy(() => import("/project/specimens/drawer/Push.tsx")),',
      '}',
      '',
    ].join('\n'),
  )
})

test('a build with no variant registers no specimen and imports nothing', () => {
  // Arrange
  const variants: { id: string; specimen: string }[] = []

  // Act
  const source = specimenRegistrySource(variants, '/project')

  // Assert
  expect(source).toBe('export const SPECIMENS = {}\n')
})

test('every variant is registered by its own file, in the order given', () => {
  // Arrange
  const variants = [
    { id: 'drawer--overlay', specimen: 'drawer/Overlay.tsx' },
    { id: 'drawer--push', specimen: 'drawer/Push.tsx' },
    { id: 'modal--confirm', specimen: 'modal/Confirmation.tsx' },
  ]

  // Act
  const source = specimenRegistrySource(variants, '/project')

  // Assert
  expect(source).toBe(
    [
      'import { lazy } from "react"',
      '',
      'export const SPECIMENS = {',
      '  "drawer--overlay": lazy(() => import("/project/specimens/drawer/Overlay.tsx")),',
      '  "drawer--push": lazy(() => import("/project/specimens/drawer/Push.tsx")),',
      '  "modal--confirm": lazy(() => import("/project/specimens/modal/Confirmation.tsx")),',
      '}',
      '',
    ].join('\n'),
  )
})

test('a static specimen (.html) is loaded as text and wrapped, and the wrapper is imported once', () => {
  // Arrange
  const variants = [{ id: 'badge--dot', specimen: 'badge/dot.html' }]

  // Act
  const source = specimenRegistrySource(variants, '/project')

  // Assert
  expect(source).toBe(
    [
      'import { lazy } from "react"',
      'import { staticSpecimen } from "/project/specimens/StaticSpecimen.tsx"',
      '',
      'export const SPECIMENS = {',
      '  "badge--dot": lazy(() => import("/project/specimens/badge/dot.html?raw").then((fragment) => ({ default: staticSpecimen(fragment.default) }))),',
      '}',
      '',
    ].join('\n'),
  )
})

test('an exhibition piece is registered by the file it names, so that an exhibition loads its own pieces and no other', () => {
  // Arrange
  const pieces = [
    { id: 'easing--curves', specimen: 'exhibitions/easing/Curves.tsx' },
    { id: 'easing--compare', specimen: 'exhibitions/easing/Compare.tsx' },
  ]

  // Act
  const source = pieceRegistrySource(pieces, '/project')

  // Assert
  expect(source).toBe(
    [
      'import { lazy } from "react"',
      '',
      'export const PIECES = {',
      '  "easing--curves": lazy(() => import("/project/specimens/exhibitions/easing/Curves.tsx")),',
      '  "easing--compare": lazy(() => import("/project/specimens/exhibitions/easing/Compare.tsx")),',
      '}',
      '',
    ].join('\n'),
  )
})

test('a build with no exhibition registers no piece and imports nothing', () => {
  // Arrange
  const pieces: { id: string; specimen: string }[] = []

  // Act
  const source = pieceRegistrySource(pieces, '/project')

  // Assert
  expect(source).toBe('export const PIECES = {}\n')
})
