import { expect, test } from 'vitest'

import { liveSections, SECTIONS, siteUrlFrom } from './site.ts'
import type { Section } from './site.ts'

test('names the seven top-level sections in navigation order', () => {
  // Arrange
  const expectedSections = [
    { label: 'Decisions', path: '/decisions' },
    { label: 'Atlas', path: '/atlas' },
    { label: 'Variants', path: '/variants' },
    { label: 'Systems', path: '/systems' },
    { label: 'Galleries', path: '/galleries' },
    { label: 'Exhibitions', path: '/exhibitions' },
    { label: 'About', path: '/about' },
  ]

  // Act
  const namedSections = SECTIONS.map(({ label, path }) => ({ label, path }))

  // Assert
  expect(namedSections).toEqual(expectedSections)
})

test('links only Atlas while it is the one live section', () => {
  // Arrange
  const sections = SECTIONS

  // Act
  const linkedSections = liveSections(sections)

  // Assert
  expect(linkedSections).toEqual([
    { label: 'Atlas', path: '/atlas', live: true },
  ])
})

test('links every section, in navigation order, when all of them are live', () => {
  // Arrange
  const sections: Section[] = [
    { label: 'Decisions', path: '/decisions', live: true },
    { label: 'Atlas', path: '/atlas', live: true },
    { label: 'About', path: '/about', live: true },
  ]

  // Act
  const linkedSections = liveSections(sections)

  // Assert
  expect(linkedSections).toEqual([
    { label: 'Decisions', path: '/decisions', live: true },
    { label: 'Atlas', path: '/atlas', live: true },
    { label: 'About', path: '/about', live: true },
  ])
})

test('links no section when none of them is live', () => {
  // Arrange
  const sections: Section[] = [
    { label: 'Decisions', path: '/decisions', live: false },
    { label: 'Atlas', path: '/atlas', live: false },
    { label: 'About', path: '/about', live: false },
  ]

  // Act
  const linkedSections = liveSections(sections)

  // Assert
  expect(linkedSections).toEqual([])
})

test('takes the base address from SITE_URL', () => {
  // Arrange
  const environment = { SITE_URL: ' https://design-world.example ' }

  // Act
  const siteUrl = siteUrlFrom(environment)

  // Assert
  expect(siteUrl).toBe('https://design-world.example')
})

test('leaves the base address to the host when SITE_URL is unset', () => {
  // Arrange
  const environment = {}

  // Act
  const siteUrl = siteUrlFrom(environment)

  // Assert
  expect(siteUrl).toBeUndefined()
})

test('leaves the base address to the host when SITE_URL is empty', () => {
  // Arrange
  const environment = { SITE_URL: '' }

  // Act
  const siteUrl = siteUrlFrom(environment)

  // Assert
  expect(siteUrl).toBeUndefined()
})
