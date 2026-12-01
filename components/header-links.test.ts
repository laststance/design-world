import { expect, test } from 'vitest'

import { headerSectionLinks } from './header-links.ts'

test('marks the Atlas as the current section on an entry page', () => {
  // Arrange
  const sections = [{ label: 'Atlas', path: '/atlas' }] as const

  // Act
  const links = headerSectionLinks(sections, '/atlas/components/drawer')

  // Assert
  expect(links).toEqual([{ label: 'Atlas', href: '/atlas', isCurrent: true }])
})

test("marks the Atlas as current on the Atlas's own page", () => {
  // Arrange
  const sections = [{ label: 'Atlas', path: '/atlas' }] as const

  // Act
  const links = headerSectionLinks(sections, '/atlas')

  // Assert
  expect(links).toEqual([{ label: 'Atlas', href: '/atlas', isCurrent: true }])
})

test('marks no section as current on the home page', () => {
  // Arrange
  const sections = [
    { label: 'Decisions', path: '/decisions' },
    { label: 'Atlas', path: '/atlas' },
  ] as const

  // Act
  const links = headerSectionLinks(sections, '/')

  // Assert
  expect(links).toEqual([
    { label: 'Decisions', href: '/decisions', isCurrent: false },
    { label: 'Atlas', href: '/atlas', isCurrent: false },
  ])
})

test('does not mark a section whose path only starts the same way', () => {
  // Arrange
  const sections = [{ label: 'Atlas', path: '/atlas' }] as const

  // Act
  const links = headerSectionLinks(sections, '/atlases')

  // Assert
  expect(links).toEqual([{ label: 'Atlas', href: '/atlas', isCurrent: false }])
})

test('links nothing while no section is live', () => {
  // Arrange
  const sections: never[] = []

  // Act
  const links = headerSectionLinks(sections, '/')

  // Assert
  expect(links).toEqual([])
})
