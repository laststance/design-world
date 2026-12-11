import { expect, test } from 'vitest'

import { buildCatalog } from '../lib/catalog.ts'
import type { ContentFile } from '../lib/catalog.ts'

import {
  connectYourAgentLink,
  headerSectionLinks,
  liveSectionLinks,
  menuSectionColumnsStyle,
} from './header-links.ts'

/** What Drawer is used for, as its file writes it. */
const DRAWER_USED_FOR =
  'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place. A drawer suits a quick look better than a decision that must be answered first.'

/** What Modal is used for, as its file writes it. */
const MODAL_USED_FOR =
  'Some questions must be answered before anything else happens: delete this file for good, discard unsaved work, finish this step to continue. A modal puts that single question in front of everything and holds the page until the person answers. Lighter matters belong in a drawer.'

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

test('links the Atlas in the top bar and the menu once an entry is published, marked as the section of that entry’s page, though the other entry is a draft', () => {
  // Arrange
  const drawerFile: ContentFile = {
    path: 'content/atlas/components/drawer.mdx',
    frontmatter: {
      title: 'Drawer',
      description: 'A drawer is a panel anchored to an edge of the screen.',
      type: 'term',
      mode: 'wide',
      area: 'components',
      otherNames: ['side panel'],
      describedAs: [
        'panel that slides in from the right',
        'slides in from the right',
      ],
      describedAsJa: ['画面に出る部品', '名前を知らない部品'],
      notTheSameAs: [
        {
          entry: 'modal',
          difference: 'blocks the page behind it until it is closed',
        },
      ],
      usedFor: DRAWER_USED_FOR,
      checks: [
        'Escape closes the drawer.',
        'Focus returns to the control that opened the drawer.',
        'The drawer has a visible close button with an accessible name.',
      ],
      read: [],
      see: [],
      search: {
        keywords: [
          'side panel',
          'slides',
          'right',
          '画面に出る部品',
          '名前を知らない部品',
        ],
      },
    },
  }
  const modalFile: ContentFile = {
    path: 'content/atlas/components/modal.mdx',
    frontmatter: {
      title: 'Modal',
      description: 'A modal is a dialog that blocks the page behind it.',
      type: 'term',
      mode: 'wide',
      area: 'components',
      otherNames: ['dialog'],
      describedAs: ['popup that blocks the page', 'blocks the page'],
      describedAsJa: ['画面に出る部品', '名前を知らない部品'],
      notTheSameAs: [
        {
          entry: 'drawer',
          difference: 'is anchored to an edge and can leave the page usable',
        },
      ],
      usedFor: MODAL_USED_FOR,
      checks: [
        'With the dialog open, Tab never reaches the page behind it.',
        'Escape closes the dialog.',
        'Focus returns to the control that opened the dialog.',
      ],
      read: [],
      see: [],
      search: {
        keywords: [
          'dialog',
          'popup',
          'blocks',
          'page',
          '画面に出る部品',
          '名前を知らない部品',
        ],
      },
    },
  }
  const catalog = buildCatalog({
    contentFiles: [
      { path: 'content/atlas/index.mdx', frontmatter: { title: 'Atlas' } },
      {
        path: 'content/atlas/components/index.mdx',
        frontmatter: { title: 'Components' },
      },
      drawerFile,
      modalFile,
    ],
    variantFiles: [],
  })

  // Act
  const links = liveSectionLinks(catalog, '/atlas/components/modal')

  // Assert
  expect(links).toEqual([
    { label: 'Atlas', href: '/atlas', isCurrent: true },
    { label: 'About', href: '/about', isCurrent: false },
  ])
})

test('links the About section alone in the top bar and the menu while the build shows no entry: its page is written by hand and stands in every build', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [],
    variantFiles: [],
  })

  // Act
  const links = liveSectionLinks(catalog, '/')

  // Assert
  expect(links).toEqual([{ label: 'About', href: '/about', isCurrent: false }])
})

test('marks About as current on the pages of its section: Principles, For agents and the Changelog', () => {
  // Arrange
  const sections = [
    { label: 'Atlas', path: '/atlas' },
    { label: 'About', path: '/about' },
  ] as const

  // Act
  const onAgents = headerSectionLinks(sections, '/agents')
  const onChangelog = headerSectionLinks(sections, '/changelog')

  // Assert
  expect(onAgents).toEqual([
    { label: 'Atlas', href: '/atlas', isCurrent: false },
    { label: 'About', href: '/about', isCurrent: true },
  ])
  expect(onChangelog).toEqual([
    { label: 'Atlas', href: '/atlas', isCurrent: false },
    { label: 'About', href: '/about', isCurrent: true },
  ])
})

test('gives the mobile menu balanced columns up to four and gives the top bar no grid column style', () => {
  // Arrange
  const sectionCount = 7

  // Act
  const menu = menuSectionColumnsStyle(sectionCount, 'menu')
  const bar = menuSectionColumnsStyle(sectionCount, 'bar')

  // Assert
  expect(menu).toBe('--menu-columns: 4')
  expect(bar).toBeUndefined()
})

test('links "Connect your agent" to the page For agents in every build, since that page is written by hand and stands in each, as the top bar and the menu show it', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [],
    variantFiles: [],
  })

  // Act
  const link = connectYourAgentLink(catalog)

  // Assert
  expect(link).toEqual({ label: 'Connect your agent', href: '/agents' })
})
