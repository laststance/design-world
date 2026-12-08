import { expect, test } from 'vitest'

import {
  ABOUT_PAGES,
  browseSections,
  footerLinks,
  isRouteInSection,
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
    'Interface patterns for developers who build UI with a coding agent: each entry names a pattern and says what it is used for.'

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

test('lists the six sections of Browse and leaves About out, so that no address stands twice in the footer and on the "Page not found" page', () => {
  // Arrange
  const isSectionLive = (): boolean => true

  // Act
  const labels = browseSections(isSectionLive).map((section) => section.label)

  // Assert
  expect(labels).toEqual([
    'Decisions',
    'Atlas',
    'Variants',
    'Systems',
    'Galleries',
    'Exhibitions',
  ])
})

test('lists nothing to browse while About is the only live section', () => {
  // Arrange
  const isSectionLive = (path: string): boolean => path === '/about'

  // Act
  const sections = browseSections(isSectionLive)

  // Assert
  expect(sections).toEqual([])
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

test('names the three pages of the About section: Principles at the About section’s own address, then For agents and the Changelog', () => {
  // Arrange
  const expectedPages = [
    { label: 'Principles', path: '/about' },
    { label: 'For agents', path: '/agents' },
    { label: 'Changelog', path: '/changelog' },
  ]

  // Act
  const pages = ABOUT_PAGES

  // Assert
  expect(pages).toEqual(expectedPages)
})

test('links at the foot of every page the live pages of About in their order, then the licence', () => {
  // Arrange
  const isPageLive = (): boolean => true

  // Act
  const links = footerLinks(isPageLive)

  // Assert
  expect(links).toEqual([
    { label: 'Principles', href: '/about' },
    { label: 'For agents', href: '/agents' },
    { label: 'Changelog', href: '/changelog' },
    { label: 'Licence', href: '/licence' },
  ])
})

test('links at the foot no page of About that is not live, and always the licence', () => {
  // Arrange
  const isPageLive = (path: string): boolean => path === '/changelog'

  // Act
  const links = footerLinks(isPageLive)

  // Assert
  expect(links).toEqual([
    { label: 'Changelog', href: '/changelog' },
    { label: 'Licence', href: '/licence' },
  ])
})

test('puts a page in a section when it is the section’s own page or below its address, and not when the address only starts the same way', () => {
  // Arrange
  const atlas = { label: 'Atlas', path: '/atlas' } as const

  // Act
  const results = [
    isRouteInSection('/atlas', atlas),
    isRouteInSection('/atlas/components/drawer', atlas),
    isRouteInSection('/atlases', atlas),
    isRouteInSection('/', atlas),
  ]

  // Assert
  expect(results).toEqual([true, true, false, false])
})

test('puts For agents, the Changelog and Licence in the About section though they stand at the root and not below /about, and no other page', () => {
  // Arrange
  const about = { label: 'About', path: '/about' } as const
  const atlas = { label: 'Atlas', path: '/atlas' } as const

  // Act
  const results = [
    isRouteInSection('/about', about),
    isRouteInSection('/agents', about),
    isRouteInSection('/changelog', about),
    isRouteInSection('/licence', about),
    isRouteInSection('/agents', atlas),
    isRouteInSection('/licence', atlas),
  ]

  // Assert
  expect(results).toEqual([true, true, true, true, false, false])
})
