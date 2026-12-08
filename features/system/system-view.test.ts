import { expect, test } from 'vitest'

import { buildCatalog } from '../../lib/catalog.ts'
import type { ContentFile } from '../../lib/catalog.ts'
import type { InventoryRow } from '../../lib/inventory.ts'

import { systemPageView, tokenNameParts } from './system-view.ts'

/** What Drawer is used for, as its file writes it. */
const DRAWER_USED_FOR =
  'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place. A drawer suits a quick look better than a decision that must be answered first.'

/** Drawer as its file reads: an entry of the Components area with the other name "side panel". */
const DRAWER_FILE: ContentFile = {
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
    notTheSameAs: [],
    usedFor: DRAWER_USED_FOR,
    checks: ['Escape closes it.', 'Focus returns.', 'It has a close button.'],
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

/** The index pages the entry needs: the Atlas's and the one of its area. */
const INDEX_FILES: readonly ContentFile[] = [
  { path: 'content/atlas/index.mdx', frontmatter: { title: 'Atlas' } },
  {
    path: 'content/atlas/components/index.mdx',
    frontmatter: { title: 'Components' },
  },
]

/** The inventory's row for Drawer: Material 3 writes it "Side sheets", and the Atlassian system holds it as it is. */
const DRAWER_ROW: InventoryRow = {
  name: 'Drawer',
  category: 'components',
  spellings: ['side sheet'],
  sources: [
    {
      source: 'material-3',
      name: 'Side sheets',
      url: 'https://m3.material.io/components/side-sheets/overview',
    },
    { source: 'atlassian', url: 'https://atlassian.design/components/drawer' },
  ],
}

/** A system as its file reads: Material Design, with Material 3 as its source of names. */
const MATERIAL_FILE: ContentFile = {
  path: 'content/systems/material-design.mdx',
  frontmatter: {
    title: 'Material Design',
    description: "Google's open-source design system.",
    type: 'system',
    maker: 'Google',
    whatItIs: 'Guidelines, components and tools for building an interface.',
    servesWhom: 'Designers and engineers who build for Android and the web.',
    principles: [
      {
        name: 'Accessibility by default',
        says: 'It is built into components.',
      },
      { name: 'Honor individuals', says: 'People adapt the default.' },
      { name: 'Learn before, not after', says: 'Research comes first.' },
    ],
    tokens: [
      { name: 'md.ref.*', says: 'The menu of values.' },
      { name: 'md.sys.*', says: 'The decisions.' },
      { name: 'md.comp.*', says: 'The parts of a component.' },
    ],
    inventorySource: 'material-3',
    read: [
      {
        title: 'Material Design 3',
        url: 'https://m3.material.io/',
        publisher: 'Google',
        kind: 'Website',
        lookFor: 'the sections',
      },
      {
        title: 'Design tokens',
        url: 'https://m3.material.io/foundations/design-tokens/overview',
        publisher: 'Material Design 3',
        kind: 'Guidelines',
        lookFor: 'the classes of tokens',
      },
      {
        title: 'Color system',
        url: 'https://m3.material.io/styles/color/system/overview',
        publisher: 'Material Design 3',
        kind: 'Guidelines',
        lookFor: 'the colour roles',
      },
      {
        title: 'Accessibility principles',
        url: 'https://m3.material.io/foundations/overview/principles',
        publisher: 'Material Design 3',
        kind: 'Guidelines',
        lookFor: 'the principles',
      },
    ],
  },
}

test('a system page opens with its maker, how much it holds and the first three official pages, and its navigation follows the page’s sections, the Atlas among them', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MATERIAL_FILE],
    variantFiles: [],
  })

  // Act
  const view = systemPageView(
    catalog,
    [DRAWER_ROW],
    '/systems/material-design/',
    null,
  )

  // Assert
  expect(view.kicker).toBe('System · Google')
  expect(view.facts).toEqual([
    '3 principles',
    '3 token families',
    '1 entry in the Atlas',
    '4 sources',
  ])
  expect(view.openingLinks).toEqual([
    { label: 'Material Design 3', url: 'https://m3.material.io/' },
    {
      label: 'Design tokens',
      url: 'https://m3.material.io/foundations/design-tokens/overview',
    },
    {
      label: 'Color system',
      url: 'https://m3.material.io/styles/color/system/overview',
    },
  ])
  expect(view.sectionLinks).toEqual([
    { label: 'Overview', href: '#overview' },
    { label: 'Principles', href: '#principles' },
    { label: 'Tokens', href: '#tokens' },
    { label: 'Atlas', href: '#atlas' },
    { label: 'Read', href: '#read' },
  ])
})

test('a system page leaves the Atlas out of its facts and its navigation while the site has no entry the system has a name for', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [MATERIAL_FILE],
    variantFiles: [],
  })

  // Act
  const view = systemPageView(
    catalog,
    [DRAWER_ROW],
    '/systems/material-design',
    null,
  )

  // Assert
  expect(view.facts).toEqual(['3 principles', '3 token families', '4 sources'])
  expect(view.sectionLinks.map(({ label }) => label)).toEqual([
    'Overview',
    'Principles',
    'Tokens',
    'Read',
  ])
  expect(view.atlasNames).toEqual([])
})

test('a system page names the Atlas entry the system has a name for, with the name the system gives it', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MATERIAL_FILE],
    variantFiles: [],
  })

  // Act
  const view = systemPageView(
    catalog,
    [DRAWER_ROW],
    '/systems/material-design',
    null,
  )

  // Assert
  expect(view.atlasNames).toEqual([
    {
      entryId: 'drawer',
      entryTitle: 'Drawer',
      address: '/atlas/components/drawer',
      calledBy: 'Side sheets',
    },
  ])
  expect(view.atlasCount).toBe('1 entry')
})

test('a system page lists every official page under Read with its count, and "Report a problem" opens an issue that names the page', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [MATERIAL_FILE],
    variantFiles: [],
  })

  // Act
  const view = systemPageView(
    catalog,
    [],
    '/systems/material-design',
    'https://design-world.example',
  )

  // Assert
  expect(view.sourceSection.heading).toBe('Read')
  expect(view.sourceSection.id).toBe('read')
  expect(view.sourceSection.count).toBe('4 sources')
  expect(view.sourceSection.rows.map(({ url }) => url)).toEqual([
    'https://m3.material.io/',
    'https://m3.material.io/foundations/design-tokens/overview',
    'https://m3.material.io/styles/color/system/overview',
    'https://m3.material.io/foundations/overview/principles',
  ])
  expect(view.reportProblemAddress).toBe(
    'https://github.com/laststance/design-world/issues/new?title=Problem%20on%20Material%20Design&body=Page%3A%20https%3A%2F%2Fdesign-world.example%2Fsystems%2Fmaterial-design%0A%0AWhat%20is%20wrong%3A%0A',
  )
})

test('a system whose page says what it could not source carries that note to the page', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      {
        ...MATERIAL_FILE,
        frontmatter: {
          ...MATERIAL_FILE.frontmatter,
          limits: 'The design blog did not answer.',
        },
      },
    ],
    variantFiles: [],
  })

  // Act
  const view = systemPageView(catalog, [], '/systems/material-design', null)

  // Assert
  expect(view.system.limits).toBe('The design blog did not answer.')
})

test('refuses to build a system page for an address that is no system’s', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [MATERIAL_FILE],
    variantFiles: [],
  })

  // Act
  const build = () => systemPageView(catalog, [], '/systems/nowhere', null)

  // Assert
  expect(build).toThrow(
    "<SystemPage> is on /systems/nowhere, which is no system's page. It belongs in the files under content/systems/ with type: system.",
  )
})

test('splits token family names at camelCase and code delimiter boundaries so narrow cards never break inside a word', () => {
  // Arrange
  const names = [
    'DLSNumericStepperStyle',
    'FlexibleSwiftUIViewStyle',
    'md.ref.*',
    'color.text.subtle',
  ]

  // Act
  const parts = names.map(tokenNameParts)

  // Assert
  expect(parts).toEqual([
    ['DLS', 'Numeric', 'Stepper', 'Style'],
    ['Flexible', 'Swift', 'UI', 'View', 'Style'],
    ['md.', 'ref.', '*'],
    ['color.', 'text.', 'subtle'],
  ])
})

test('chooses opening link layout and measures longest token word for each system', () => {
  // Arrange
  const longLinksCatalog = buildCatalog({
    contentFiles: [
      {
        ...MATERIAL_FILE,
        frontmatter: {
          ...MATERIAL_FILE.frontmatter,
          tokens: [
            { name: 'FlexibleSwiftUIViewStyle', says: 'An example token.' },
            { name: 'DLSNumericStepperStyle', says: 'A second example token.' },
            { name: 'DLSTextFieldStyle', says: 'A third example token.' },
          ],
          read: [
            {
              title: 'Atlassian Design System Overview',
              url: 'https://atlassian.design/',
              publisher: 'Atlassian',
              kind: 'Website',
              lookFor: 'the overview',
            },
            {
              title: 'Design Tokens and Variables Reference',
              url: 'https://atlassian.design/tokens',
              publisher: 'Atlassian',
              kind: 'Guidelines',
              lookFor: 'the tokens',
            },
            {
              title: 'Foundations and Accessibility Guide',
              url: 'https://atlassian.design/foundations',
              publisher: 'Atlassian',
              kind: 'Guidelines',
              lookFor: 'the foundations',
            },
          ],
        },
      },
    ],
    variantFiles: [],
  })
  const twoLinksCatalog = buildCatalog({
    contentFiles: [
      {
        ...MATERIAL_FILE,
        frontmatter: {
          ...MATERIAL_FILE.frontmatter,
          read: [
            {
              title: 'First official source',
              url: 'https://example.com/1',
              publisher: 'Example',
              kind: 'Website',
              lookFor: 'first',
            },
            {
              title: 'Second official source',
              url: 'https://example.com/2',
              publisher: 'Example',
              kind: 'Website',
              lookFor: 'second',
            },
          ],
        },
      },
    ],
    variantFiles: [],
  })

  // Act
  const longView = systemPageView(
    longLinksCatalog,
    [],
    '/systems/material-design',
    null,
  )
  const twoView = systemPageView(
    twoLinksCatalog,
    [],
    '/systems/material-design',
    null,
  )

  // Assert
  expect(longView.openingLinksLayout).toBe('stack-lg')
  expect(longView.longestTokenWord).toBe(24)
  expect(twoView.openingLinksLayout).toBe('pair')
})
