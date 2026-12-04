import { expect, test } from 'vitest'

import { buildCatalog } from '../lib/catalog.ts'
import type { ContentFile } from '../lib/catalog.ts'

import { headerSectionLinks, liveSectionLinks } from './header-links.ts'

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
      prompt: 'Open the details in a drawer anchored to the right edge.',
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
      prompt:
        'Ask for the confirmation in a modal dialog centred on the screen.',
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
  expect(links).toEqual([{ label: 'Atlas', href: '/atlas', isCurrent: true }])
})

test('links no section in the top bar and the menu while the build shows no entry', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [],
    variantFiles: [],
  })

  // Act
  const links = liveSectionLinks(catalog, '/')

  // Assert
  expect(links).toEqual([])
})
