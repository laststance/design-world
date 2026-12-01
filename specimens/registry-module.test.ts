import { expect, test } from 'vitest'

import { specimenRegistrySource } from './registry-module.ts'

test('a build that shows only Push registers its specimen alone, so no other specimen is bundled', () => {
  // Arrange
  const shownVariantIds = ['drawer--push']

  // Act
  const source = specimenRegistrySource(shownVariantIds, '/project/specimens')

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

test('a build that shows no variant registers no specimen and imports nothing', () => {
  // Arrange
  const shownVariantIds: string[] = []

  // Act
  const source = specimenRegistrySource(shownVariantIds, '/project/specimens')

  // Assert
  expect(source).toBe('export const SPECIMENS = {}\n')
})

test('the review build registers every specimen, each loading its own file', () => {
  // Arrange
  const shownVariantIds = [
    'drawer--overlay',
    'drawer--push',
    'drawer--inline',
    'modal--confirm',
  ]

  // Act
  const source = specimenRegistrySource(shownVariantIds, '/project/specimens')

  // Assert
  expect(source).toBe(
    [
      'import { lazy } from "react"',
      '',
      'export const SPECIMENS = {',
      '  "drawer--overlay": lazy(() => import("/project/specimens/drawer/Overlay.tsx")),',
      '  "drawer--push": lazy(() => import("/project/specimens/drawer/Push.tsx")),',
      '  "drawer--inline": lazy(() => import("/project/specimens/drawer/Inline.tsx")),',
      '  "modal--confirm": lazy(() => import("/project/specimens/modal/Confirmation.tsx")),',
      '}',
      '',
    ].join('\n'),
  )
})

test('a shown variant without a specimen gets no entry, leaving the error to the specimen route', () => {
  // Arrange
  const shownVariantIds = ['modal--alert', 'modal--confirm']

  // Act
  const source = specimenRegistrySource(shownVariantIds, '/project/specimens')

  // Assert
  expect(source).toBe(
    [
      'import { lazy } from "react"',
      '',
      'export const SPECIMENS = {',
      '  "modal--confirm": lazy(() => import("/project/specimens/modal/Confirmation.tsx")),',
      '}',
      '',
    ].join('\n'),
  )
})
