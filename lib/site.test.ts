import { expect, test } from 'vitest'

import {
  liveSections,
  SECTIONS,
  SITE_DESCRIPTION,
  siteUrlFrom,
} from './site.ts'
import type { Section } from './site.ts'

test('says in its one sentence what every entry gives, what it is used for and the variants it has, and promises no running variant to an entry whose variants are not shown', () => {
  // Arrange
  // The default meta description and the social card's subtitle, which every page without its own description carries
  const expectedDescription =
    'Interface patterns for developers who build UI with a coding agent: each entry names a pattern, says what it is used for and runs the variants it has.'

  // Act
  const description = SITE_DESCRIPTION

  // Assert
  expect(description).toBe(expectedDescription)
})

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
  const namedSections = SECTIONS

  // Assert
  expect(namedSections).toEqual(expectedSections)
})

test('links only Atlas while Atlas is the one section with published content', () => {
  // Arrange
  const isSectionLive = (path: string): boolean => path === '/atlas'

  // Act
  const linkedSections = liveSections(isSectionLive)

  // Assert
  expect(linkedSections).toEqual([{ label: 'Atlas', path: '/atlas' }])
})

test('links every live section in navigation order, whatever order the question names them in', () => {
  // Arrange
  const sections: Section[] = [
    { label: 'Decisions', path: '/decisions' },
    { label: 'Atlas', path: '/atlas' },
    { label: 'About', path: '/about' },
  ]
  const isSectionLive = (path: string): boolean =>
    ['/about', '/decisions', '/atlas'].includes(path)

  // Act
  const linkedSections = liveSections(isSectionLive, sections)

  // Assert
  expect(linkedSections).toEqual([
    { label: 'Decisions', path: '/decisions' },
    { label: 'Atlas', path: '/atlas' },
    { label: 'About', path: '/about' },
  ])
})

test('links no section while nothing is published', () => {
  // Arrange
  const isSectionLive = (): boolean => false

  // Act
  const linkedSections = liveSections(isSectionLive)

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

test("takes the address Vercel gives its builds when SITE_URL is unset, the production address before the deployment's", () => {
  // Arrange
  const environments = [
    {
      VERCEL: '1',
      VERCEL_PROJECT_PRODUCTION_URL: 'design-world.example',
      VERCEL_URL: 'design-world-abc.vercel.app',
    },
    { VERCEL: '1', VERCEL_URL: 'design-world-abc.vercel.app' },
    {
      VERCEL: '1',
      VERCEL_PROJECT_PRODUCTION_URL: '',
      VERCEL_URL: 'design-world-abc.vercel.app',
    },
    { VERCEL: '1' },
    { VERCEL_URL: 'left-over.example' },
    { SITE_URL: 'https://own.example', VERCEL: '1', VERCEL_URL: 'x.example' },
  ]

  // Act
  const siteUrls = environments.map((environment) => siteUrlFrom(environment))

  // Assert
  expect(siteUrls).toEqual([
    'https://design-world.example',
    'https://design-world-abc.vercel.app',
    'https://design-world-abc.vercel.app',
    undefined,
    undefined,
    'https://own.example',
  ])
})
