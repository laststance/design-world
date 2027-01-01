import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, onTestFinished, test } from 'vitest'

import {
  A_TO_Z_ADDRESS,
  absoluteAddress,
  accessibilityTreeFile,
  areaAddress,
  backlinksOf,
  buildCatalog,
  comparedEntriesOf,
  comparedVariantsOf,
  decisionAtAddress,
  decisionsNewestFirst,
  decisionTitled,
  CatalogError,
  DECISIONS_ADDRESS,
  decisionAddress,
  decisionLayoutAddress,
  entriesNamed,
  entryAddress,
  entryAtAddress,
  entryById,
  entryOnVariantAddress,
  entryTitled,
  isLive,
  liveAreas,
  loadCatalog,
  markdownCopyAddress,
  isStaticSpecimen,
  nearEntries,
  parseVariantFile,
  readCatalogFiles,
  readFrontmatter,
  readStill,
  shownDecisions,
  shownEntries,
  shownPages,
  shownVariants,
  shownVariantsOf,
  specimenAddress,
  specimenFile,
  stillAddress,
  stillFile,
  unpublishedIndexPages,
  variantDataAddress,
  VARIANTS_ADDRESS,
  variantsNewestFirst,
} from './catalog.ts'
import type { Catalog, ContentFile, VariantFile } from './catalog.ts'
import type { Source } from './schemas.ts'

/** What Drawer is used for, as its file writes it: 3 sentences, 265 characters. */
const DRAWER_USED_FOR =
  'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place. A drawer suits a quick look better than a decision that must be answered first.'

/** What Modal is used for, as its file writes it: 3 sentences, 278 characters. */
const MODAL_USED_FOR =
  'Some questions must be answered before anything else happens: delete this file for good, discard unsaved work, finish this step to continue. A modal puts that single question in front of everything and holds the page until the person answers. Lighter matters belong in a drawer.'

/** Drawer as its file reads: an entry of the Components area that names Modal as a near entry. */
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
    describedAsJa: ['右から出てくるパネル', '横から開く板'],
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
        '右から出てくるパネル',
        '横から開く板',
      ],
    },
  },
}

/** Modal as its file reads: an entry of the Components area that names Drawer as a near entry. */
const MODAL_FILE: ContentFile = {
  path: 'content/atlas/components/modal.mdx',
  frontmatter: {
    title: 'Modal',
    description: 'A modal is a dialog that blocks the page behind it.',
    type: 'term',
    mode: 'wide',
    area: 'components',
    otherNames: ['dialog'],
    describedAs: ['popup that blocks the page', 'blocks the page'],
    describedAsJa: ['後ろを操作できなくする箱', '真ん中に出る確認'],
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
        '後ろを操作できなくする箱',
        '真ん中に出る確認',
      ],
    },
  },
}

/** The index pages every entry needs: the Atlas's and the one of its area. */
const INDEX_FILES: readonly ContentFile[] = [
  { path: 'content/atlas/index.mdx', frontmatter: { title: 'Atlas' } },
  {
    path: 'content/atlas/components/index.mdx',
    frontmatter: { title: 'Components' },
  },
]

/** The home page: a page of the site, but no entry. */
const HOME_FILE: ContentFile = {
  path: 'content/index.mdx',
  frontmatter: { title: 'Design World', description: 'The home page.' },
}

/** Material Design 3's page on side sheets, as a page writes it among its sources. */
const SIDE_SHEETS_SOURCE: Source = {
  title: 'Side sheets',
  url: 'https://m3.material.io/components/side-sheets/overview',
  publisher: 'Material Design 3',
  kind: 'Guidelines',
  lookFor: 'the two kinds of side sheet',
}

/** Drawer with one source to read. */
const DRAWER_WITH_A_SOURCE: ContentFile = {
  ...DRAWER_FILE,
  frontmatter: { ...DRAWER_FILE.frontmatter, read: [SIDE_SHEETS_SOURCE] },
}

/** The JSON of a variant of Drawer. */
const OVERLAY_DATA = {
  id: 'drawer--overlay',
  entry: 'drawer',
  title: 'Overlay',
  origin: 'original',
  credit: 'Made for this site, November 2026',
  added: '2026-12-05',
  keptBecause: 'The page stays in view but dimmed.',
  platform: 'web',
  movesByItself: false,
  stillState: 'open',
  specimen: 'drawer/Overlay.tsx',
}

/** A variant of Drawer, in its file. */
const OVERLAY_FILE: VariantFile = {
  path: 'variants/drawer/drawer--overlay.json',
  data: OVERLAY_DATA,
}

/** The JSON of Modal's variant. */
const CONFIRM_DATA = {
  id: 'modal--confirm',
  entry: 'modal',
  title: 'Confirmation',
  origin: 'original',
  credit: 'Made for this site, November 2026',
  added: '2026-12-05',
  keptBecause: 'One question, two answers, nothing else on the screen.',
  platform: 'web',
  movesByItself: false,
  stillState: 'open',
  specimen: 'modal/Confirmation.tsx',
}

/** A variant of Modal. */
const CONFIRM_FILE: VariantFile = {
  path: 'variants/modal/modal--confirm.json',
  data: CONFIRM_DATA,
}

test('gives every entry the address Blume gives its file, by title', () => {
  // Arrange
  const input = {
    contentFiles: [...INDEX_FILES, MODAL_FILE, DRAWER_FILE],
    variantFiles: [],
  }

  // Act
  const catalog = buildCatalog(input)

  // Assert
  expect(
    catalog.entries.map((entry) => [entry.id, entry.title, entry.address]),
  ).toEqual([
    ['drawer', 'Drawer', '/atlas/components/drawer'],
    ['modal', 'Modal', '/atlas/components/modal'],
  ])
})

test('reads the definition from the description and keeps the file it came from', () => {
  // Arrange
  const input = {
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
  }

  // Act
  const drawer = buildCatalog(input).entries[0]

  // Assert
  expect([drawer?.definition, drawer?.file]).toEqual([
    'A drawer is a panel anchored to an edge of the screen.',
    'content/atlas/components/drawer.mdx',
  ])
})

test('leaves pages that are not entries out of the catalog', () => {
  // Arrange
  const input = {
    contentFiles: [...INDEX_FILES, HOME_FILE, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
  }

  // Act
  const catalog = buildCatalog(input)

  // Assert
  expect(catalog.entries.map((entry) => entry.id)).toEqual(['drawer', 'modal'])
})

test('shows no entry of an area that has none', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
  })

  // Act
  const titles = shownEntries(catalog, 'layout').map((entry) => entry.title)

  // Assert
  expect(titles).toEqual([])
})

test('counts an area live with its entries', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
  })

  // Act
  const areas = liveAreas(catalog)

  // Assert
  expect(areas).toEqual([
    {
      id: 'components',
      label: 'Components',
      address: '/atlas/components',
      entryCount: 2,
    },
  ])
})

test('says every area and the Atlas live once each of the fourteen areas has an entry, and the three pages of the About section live in every build, and no other section', () => {
  // Arrange
  const areaIds = [
    'components',
    'patterns',
    'interactions',
    'layout',
    'typography',
    'color',
    'motion',
    'effects',
    'styles',
    'pages',
    'ux',
    'accessibility',
    'devices',
    'systems',
  ] as const
  const entryFiles: ContentFile[] = areaIds.map((area) => ({
    path: `content/atlas/${area}/${area}-sample.mdx`,
    frontmatter: {
      ...MODAL_FILE.frontmatter,
      title: `Sample of ${area}`,
      area,
      // Modal's other name stays Modal's: a name leads to one entry (DW1210)
      otherNames: [],
      notTheSameAs: [{ entry: 'modal', difference: 'is another entry' }],
      search: {
        keywords: [
          'popup',
          'blocks',
          'page',
          '後ろを操作できなくする箱',
          '真ん中に出る確認',
        ],
      },
    },
  }))
  const indexFiles: ContentFile[] = areaIds.map((area) => ({
    path: `content/atlas/${area}/index.mdx`,
    frontmatter: { title: `Index of ${area}` },
  }))
  const catalog = buildCatalog({
    contentFiles: [
      { path: 'content/atlas/index.mdx', frontmatter: { title: 'Atlas' } },
      ...indexFiles,
      DRAWER_FILE,
      MODAL_FILE,
      ...entryFiles,
    ],
    variantFiles: [],
  })
  const sectionsAndAreas = [
    '/decisions',
    '/atlas',
    '/variants',
    '/systems',
    '/galleries',
    '/exhibitions',
    '/about',
    '/agents',
    '/changelog',
    '/atlas/components',
    '/atlas/patterns',
    '/atlas/interactions',
    '/atlas/layout',
    '/atlas/typography',
    '/atlas/color',
    '/atlas/motion',
    '/atlas/effects',
    '/atlas/styles',
    '/atlas/pages',
    '/atlas/ux',
    '/atlas/accessibility',
    '/atlas/devices',
    '/atlas/systems',
  ]

  // Act
  const liveAddresses = sectionsAndAreas.filter((address) =>
    isLive(catalog, address),
  )

  // Assert
  expect(liveAddresses).toEqual([
    '/atlas',
    '/about',
    '/agents',
    '/changelog',
    '/atlas/components',
    '/atlas/patterns',
    '/atlas/interactions',
    '/atlas/layout',
    '/atlas/typography',
    '/atlas/color',
    '/atlas/motion',
    '/atlas/effects',
    '/atlas/styles',
    '/atlas/pages',
    '/atlas/ux',
    '/atlas/accessibility',
    '/atlas/devices',
    '/atlas/systems',
  ])
})

test('takes an address that is neither a section’s nor an area’s for not live: an entry’s page, the home page, a page outside the Atlas', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
  })

  // Act
  const liveness = [
    '/atlas/components/modal',
    '/',
    '/licence',
    '/atlas/components/',
    '/atlas/nowhere',
  ].map((address) => `${address}: ${isLive(catalog, address)}`)

  // Assert
  expect(liveness).toEqual([
    '/atlas/components/modal: false',
    '/: false',
    '/licence: false',
    '/atlas/components/: false',
    '/atlas/nowhere: false',
  ])
})

test('leaves out the Atlas index and every area index while the site has no entry', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, HOME_FILE],
    variantFiles: [],
  })

  // Act
  const excludedPages = unpublishedIndexPages(catalog)

  // Assert
  expect(excludedPages).toEqual([
    'atlas/index.{md,mdx}',
    'atlas/a-z.{md,mdx}',
    'atlas/components/index.{md,mdx}',
    'atlas/patterns/index.{md,mdx}',
    'atlas/interactions/index.{md,mdx}',
    'atlas/layout/index.{md,mdx}',
    'atlas/typography/index.{md,mdx}',
    'atlas/color/index.{md,mdx}',
    'atlas/motion/index.{md,mdx}',
    'atlas/effects/index.{md,mdx}',
    'atlas/styles/index.{md,mdx}',
    'atlas/pages/index.{md,mdx}',
    'atlas/ux/index.{md,mdx}',
    'atlas/accessibility/index.{md,mdx}',
    'atlas/devices/index.{md,mdx}',
    'atlas/systems/index.{md,mdx}',
    'exhibitions/index.{md,mdx}',
    'systems/index.{md,mdx}',
    'decisions/index.{md,mdx}',
    'variants.{md,mdx}',
  ])
})

test('keeps the Atlas index and the index of every live area', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
  })

  // Act
  const excludedPages = unpublishedIndexPages(catalog)

  // Assert
  expect(excludedPages).toEqual([
    'atlas/patterns/index.{md,mdx}',
    'atlas/interactions/index.{md,mdx}',
    'atlas/layout/index.{md,mdx}',
    'atlas/typography/index.{md,mdx}',
    'atlas/color/index.{md,mdx}',
    'atlas/motion/index.{md,mdx}',
    'atlas/effects/index.{md,mdx}',
    'atlas/styles/index.{md,mdx}',
    'atlas/pages/index.{md,mdx}',
    'atlas/ux/index.{md,mdx}',
    'atlas/accessibility/index.{md,mdx}',
    'atlas/devices/index.{md,mdx}',
    'atlas/systems/index.{md,mdx}',
    'exhibitions/index.{md,mdx}',
    'systems/index.{md,mdx}',
    'decisions/index.{md,mdx}',
    'variants.{md,mdx}',
  ])
})

test('links a near entry whose page is in the build', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
  })
  const drawer = entryTitled(catalog, 'Drawer')

  // Act
  const near = drawer ? nearEntries(catalog, drawer) : []

  // Assert
  expect(near).toEqual([
    {
      title: 'Modal',
      difference: 'blocks the page behind it until it is closed',
      address: '/atlas/components/modal',
    },
  ])
})

test('skips a near entry that the catalog does not hold', () => {
  // Arrange
  const reviewCatalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
  })
  const catalogWithoutModal: Catalog = {
    ...reviewCatalog,
    entries: reviewCatalog.entries.filter((entry) => entry.id !== 'modal'),
  }
  const drawer = entryTitled(catalogWithoutModal, 'Drawer')

  // Act
  const near = drawer ? nearEntries(catalogWithoutModal, drawer) : ['no drawer']

  // Assert
  expect(near).toEqual([])
})

test('finds an entry by its page address, with or without a trailing slash or a query', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
  })
  const addresses = [
    '/atlas/components/drawer',
    '/atlas/components/drawer/',
    '/atlas/components/drawer?variant=drawer--push',
    '/atlas/components',
  ]

  // Act
  const foundIds = addresses.map(
    (address) => entryAtAddress(catalog, address)?.id,
  )

  // Assert
  expect(foundIds).toEqual(['drawer', 'drawer', 'drawer', undefined])
})

test('finds an entry by its title, and none by a title no entry has', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
  })

  // Act
  const foundIds = ['Modal', 'Popover'].map(
    (title) => entryTitled(catalog, title)?.id,
  )

  // Assert
  expect(foundIds).toEqual(['modal', undefined])
})

test('fails on an entry outside content/atlas/<area>/, naming the file', () => {
  // Arrange
  const misplacedFile: ContentFile = {
    ...DRAWER_FILE,
    path: 'content/drawer.mdx',
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, misplacedFile, MODAL_FILE],
      variantFiles: [],
    })

  // Assert
  expect(build).toThrow(
    '- content/drawer.mdx, type: a page with type: term lives at content/atlas/<area>/<entry-id>.mdx, its file name the entry id. (DW1201)',
  )
})

test('fails on an entry in a folder that is no area', () => {
  // Arrange
  const misplacedFile: ContentFile = {
    ...DRAWER_FILE,
    path: 'content/atlas/widgets/drawer.mdx',
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, misplacedFile, MODAL_FILE],
      variantFiles: [],
    })

  // Assert
  expect(build).toThrow('content/atlas/widgets/drawer.mdx, type:')
})

test('fails on an entry in an index file, which is the area page', () => {
  // Arrange
  const indexFile: ContentFile = {
    ...DRAWER_FILE,
    path: 'content/atlas/components/index.mdx',
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, indexFile, MODAL_FILE],
      variantFiles: [],
    })

  // Assert
  expect(build).toThrow('content/atlas/components/index.mdx, type:')
})

test('fails on an entry whose area key differs from its folder', () => {
  // Arrange
  const disagreeingFile: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: { ...DRAWER_FILE.frontmatter, area: 'layout' },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, disagreeingFile, MODAL_FILE],
      variantFiles: [],
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/drawer.mdx, area: is "layout", but the file is in the "components" folder. (DW1202)',
  )
})

test('fails on an entry that sets a slug, which would move its page', () => {
  // Arrange
  const sluggedFile: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: { ...DRAWER_FILE.frontmatter, slug: 'drawers' },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, sluggedFile, MODAL_FILE],
      variantFiles: [],
    })

  // Assert
  expect(build).toThrow(
    "- content/atlas/components/drawer.mdx, slug: an entry's address comes from its file; remove slug. (DW1203)",
  )
})

test('fails on a missing key, naming the file and the key', () => {
  // Arrange
  const frontmatterWithoutUsedFor = Object.fromEntries(
    Object.entries(DRAWER_FILE.frontmatter).filter(
      ([key]) => key !== 'usedFor',
    ),
  )
  const fileWithoutUsedFor: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: frontmatterWithoutUsedFor,
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, fileWithoutUsedFor, MODAL_FILE],
      variantFiles: [],
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/drawer.mdx, usedFor: is missing: add it (expected string). (DW1101)',
  )
})

test('fails on a nested key, naming its place in the list', () => {
  // Arrange
  const fileWithEmptyDifference: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: {
      ...DRAWER_FILE.frontmatter,
      notTheSameAs: [{ entry: 'modal', difference: '' }],
    },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, fileWithEmptyDifference, MODAL_FILE],
      variantFiles: [],
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/drawer.mdx, notTheSameAs[0].difference:',
  )
})

test('fails on an unknown key in a source, naming that key', () => {
  // Arrange
  const fileWithUnknownKey: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: {
      ...DRAWER_FILE.frontmatter,
      read: [{ ...SIDE_SHEETS_SOURCE, author: 'Someone' }],
    },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, fileWithUnknownKey, MODAL_FILE],
      variantFiles: [],
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/drawer.mdx, read[0].author: is not a key this file can have: remove it, or declare it in lib/schemas.ts. (DW1102)',
  )
})

test('fails on search keywords that differ from the derived ones, giving the right ones', () => {
  // Arrange
  const fileWithStaleKeywords: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: {
      ...DRAWER_FILE.frontmatter,
      search: { keywords: ['drawer'] },
    },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, fileWithStaleKeywords, MODAL_FILE],
      variantFiles: [],
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/drawer.mdx, search.keywords: must be ["side panel","slides","right","右から出てくるパネル","横から開く板"], the words derived from otherNames, kinds, namesJa, describedAs and describedAsJa: run `pnpm keywords:fix`, which writes them. (DW1204)',
  )
})

test('fails on two entries with the same title', () => {
  // Arrange
  const secondDrawerFile: ContentFile = {
    ...MODAL_FILE,
    frontmatter: { ...MODAL_FILE.frontmatter, title: 'Drawer' },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, secondDrawerFile],
      variantFiles: [],
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/modal.mdx, title: "Drawer" is also the title of content/atlas/components/drawer.mdx; entry titles are unique. (DW1206)',
  )
})

test('fails on an other name that is the title of another entry, so that one name leads to one entry (DW1209)', () => {
  // Arrange
  const modalCalledDrawer: ContentFile = {
    ...MODAL_FILE,
    frontmatter: {
      ...MODAL_FILE.frontmatter,
      otherNames: ['dialog', 'drawer'],
    },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, modalCalledDrawer],
      variantFiles: [],
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/modal.mdx, otherNames[1]: "drawer" is the name of the entry Drawer (content/atlas/components/drawer.mdx): a name leads to one entry, so remove it here, or name that entry under notTheSameAs. (DW1209)',
  )
})

test("fails on an other name that is the plural of another entry's title, which the A to Z index would list beside it (DW1209)", () => {
  // Arrange
  const modalCalledDrawers: ContentFile = {
    ...MODAL_FILE,
    frontmatter: { ...MODAL_FILE.frontmatter, otherNames: ['Drawers'] },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, modalCalledDrawers],
      variantFiles: [],
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/modal.mdx, otherNames[0]: "Drawers" is the name of the entry Drawer (content/atlas/components/drawer.mdx): a name leads to one entry, so remove it here, or name that entry under notTheSameAs. (DW1209)',
  )
})

test('fails on an other name that is the title of another entry with accents, which the A to Z index sorts as one name (DW1209)', () => {
  // Arrange
  const modalCalledDrawerWithAnAccent: ContentFile = {
    ...MODAL_FILE,
    frontmatter: { ...MODAL_FILE.frontmatter, otherNames: ['Dràwer'] },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [
        ...INDEX_FILES,
        DRAWER_FILE,
        modalCalledDrawerWithAnAccent,
      ],
      variantFiles: [],
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/modal.mdx, otherNames[0]: "Dràwer" is the name of the entry Drawer (content/atlas/components/drawer.mdx): a name leads to one entry, so remove it here, or name that entry under notTheSameAs. (DW1209)',
  )
})

test('fails on an other name that two entries hold, in any letters or as its plural, which the A to Z index would list under both (DW1210)', () => {
  // Arrange
  const drawerCalledDialogs: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: {
      ...DRAWER_FILE.frontmatter,
      otherNames: ['side panel', 'Dialogs'],
      search: {
        keywords: [
          'side panel',
          'dialogs',
          'slides',
          'right',
          '右から出てくるパネル',
          '横から開く板',
        ],
      },
    },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, drawerCalledDialogs, MODAL_FILE],
      variantFiles: [],
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/drawer.mdx, otherNames[1]: "Dialogs" is also an other name or a kind of the entry Modal (content/atlas/components/modal.mdx): a name leads to one entry, so keep it on the entry whose sources call the thing by it, remove it from the other, and name that entry under notTheSameAs where readers confuse the two. (DW1210)',
  )
  expect(build).toThrow(
    '- content/atlas/components/modal.mdx, otherNames[0]: "dialog" is also an other name or a kind of the entry Drawer (content/atlas/components/drawer.mdx): a name leads to one entry, so keep it on the entry whose sources call the thing by it, remove it from the other, and name that entry under notTheSameAs where readers confuse the two. (DW1210)',
  )
})

test('fails on a kind of one entry that is an other name of another, which the A to Z index would list under both (DW1210)', () => {
  // Arrange
  const drawerOfTheDialogKind: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: {
      ...DRAWER_FILE.frontmatter,
      kinds: ['Dialog'],
      search: {
        keywords: [
          'side panel',
          'dialog',
          'slides',
          'right',
          '右から出てくるパネル',
          '横から開く板',
        ],
      },
    },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, drawerOfTheDialogKind, MODAL_FILE],
      variantFiles: [],
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/drawer.mdx, kinds[0]: "Dialog" is also an other name or a kind of the entry Modal (content/atlas/components/modal.mdx): a name leads to one entry, so keep it on the entry whose sources call the thing by it, remove it from the other, and name that entry under notTheSameAs where readers confuse the two. (DW1210)',
  )
})

test('fails on a kind that is the title of another entry, which the A to Z index would point to two entries (DW1211)', () => {
  // Arrange
  const modalOfTheDrawerKind: ContentFile = {
    ...MODAL_FILE,
    frontmatter: {
      ...MODAL_FILE.frontmatter,
      kinds: ['Drawers'],
      search: {
        keywords: [
          'dialog',
          'drawers',
          'popup',
          'blocks',
          'page',
          '後ろを操作できなくする箱',
          '真ん中に出る確認',
        ],
      },
    },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, modalOfTheDrawerKind],
      variantFiles: [],
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/modal.mdx, kinds[0]: "Drawers" is the name of the entry Drawer (content/atlas/components/drawer.mdx): a name leads to one entry, so remove it here, or name that entry under notTheSameAs. (DW1211)',
  )
})

test('fails on an other name that is the title of another entry with other spaces or hyphens, which a reader takes for the same name (DW1209)', () => {
  // Arrange
  const modalCalledDrawer: ContentFile = {
    ...MODAL_FILE,
    frontmatter: {
      ...MODAL_FILE.frontmatter,
      otherNames: ['Dra-wer'],
      search: {
        keywords: [
          'dra-wer',
          'popup',
          'blocks',
          'page',
          '後ろを操作できなくする箱',
          '真ん中に出る確認',
        ],
      },
    },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, modalCalledDrawer],
      variantFiles: [],
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/modal.mdx, otherNames[0]: "Dra-wer" is the name of the entry Drawer (content/atlas/components/drawer.mdx): a name leads to one entry, so remove it here, or name that entry under notTheSameAs. (DW1209)',
  )
})

test('builds an entry whose other name is its own title in other letters, which leads to no other entry', () => {
  // Arrange
  const drawerCalledDrawers: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: {
      ...DRAWER_FILE.frontmatter,
      otherNames: ['side panel', 'Drawers'],
    },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, drawerCalledDrawers, MODAL_FILE],
      variantFiles: [],
    })

  // Assert
  expect(build).not.toThrow(/DW1209/u)
})

test('fails on an entry whose title is in Title Case, naming the file, the key and the sentence case to write', () => {
  // Arrange
  const titleCaseFile: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: { ...DRAWER_FILE.frontmatter, title: 'Side Drawer' },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, titleCaseFile, MODAL_FILE],
      variantFiles: [],
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/drawer.mdx, title: is "Side Drawer": write "Side drawer".',
  )
})

test('fails on a curly apostrophe in a check and in the body of a page, naming the key and the line', () => {
  // Arrange
  const curlyFile: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: {
      ...DRAWER_FILE.frontmatter,
      checks: [
        'Escape closes the drawer.',
        'Focus returns to the control that opened the drawer.',
        'The person’s place is kept.',
      ],
    },
    body: 'One line.\n\nThe drawer’s page.\n',
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, curlyFile, MODAL_FILE],
      variantFiles: [],
    })

  // Assert
  expect(build).toThrow(
    /- content\/atlas\/components\/drawer\.mdx, checks\[2\]: holds ’ in "The person’s place is kept\."[^\n]*\(DW3102\)\n- content\/atlas\/components\/drawer\.mdx, body, line 3: holds ’ in "The drawer’s page\."/u,
  )
})

test('fails on an American spelling in a check and in a variant of the entry, but not in the entry’s title, which is a name', () => {
  // Arrange
  const colorFile: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: {
      ...DRAWER_FILE.frontmatter,
      title: 'Drawer color',
      checks: [
        'Escape closes the drawer.',
        'Focus returns to the control that opened the drawer.',
        'The panel color has enough contrast.',
      ],
    },
  }
  const variantFile: VariantFile = {
    path: 'variants/drawer/drawer--overlay.json',
    data: {
      id: 'drawer--overlay',
      entry: 'drawer',
      title: 'Overlay',
      origin: 'original',
      credit: 'Made for this site, December 2026',
      added: '2026-12-05',
      keptBecause: 'The panel is centered.',
      platform: 'web',
      movesByItself: false,
      stillState: 'open',
      specimen: 'drawer/Overlay.tsx',
    },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, colorFile, MODAL_FILE],
      variantFiles: [variantFile],
    })

  // Assert
  expect(build).toThrow(
    /- content\/atlas\/components\/drawer\.mdx, checks\[2\]: holds "color" in "The panel color has enough contrast\."[^\n]*\(DW3103\)\n- variants\/drawer\/drawer--overlay\.json, keptBecause: holds "centered" in "The panel is centered\."/u,
  )
})

test('fails on two entries with the same id in different areas', () => {
  // Arrange
  const layoutDrawerFile: ContentFile = {
    path: 'content/atlas/layout/drawer.mdx',
    frontmatter: {
      ...DRAWER_FILE.frontmatter,
      title: 'Layout drawer',
      area: 'layout',
    },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, layoutDrawerFile, MODAL_FILE],
      variantFiles: [],
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/layout/drawer.mdx, type: the entry id "drawer" is also the id of content/atlas/components/drawer.mdx; entry ids are unique across areas. (DW1205)',
  )
})

test('fails on a near entry that does not exist, naming the file and the key', () => {
  // Arrange
  const fileWithTypo: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: {
      ...DRAWER_FILE.frontmatter,
      notTheSameAs: [{ entry: 'modl', difference: 'blocks the page' }],
    },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, fileWithTypo, MODAL_FILE],
      variantFiles: [],
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/drawer.mdx, notTheSameAs[0].entry: no entry "modl" exists: an entry id is the name of its file under content/atlas/<area>/. (DW1208)',
  )
})

test('fails on an entry that names itself as a near entry', () => {
  // Arrange
  const selfNamingFile: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: {
      ...DRAWER_FILE.frontmatter,
      notTheSameAs: [{ entry: 'drawer', difference: 'is itself' }],
    },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, selfNamingFile, MODAL_FILE],
      variantFiles: [],
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/drawer.mdx, notTheSameAs[0].entry: names the entry itself: name another entry, or remove the line. (DW1207)',
  )
})

test('fails on a variant of an entry that does not exist, naming the file and the key', () => {
  // Arrange
  const orphanFile: VariantFile = {
    path: 'variants/popover/popover--anchored.json',
    data: {
      id: 'popover--anchored',
      entry: 'popover',
      title: 'Anchored',
      origin: 'original',
      credit: 'Made for this site, November 2026',
      added: '2026-12-05',
      keptBecause: 'It stays beside the control that opened it.',
      platform: 'web',
      movesByItself: false,
      stillState: 'open',
      specimen: 'popover/Anchored.tsx',
    },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
      variantFiles: [orphanFile],
    })

  // Assert
  expect(build).toThrow(
    '- variants/popover/popover--anchored.json, entry: no entry "popover" exists: an entry id is the name of its file under content/atlas/<area>/. (DW1304)',
  )
})

test('fails on a variant whose file name differs from its id', () => {
  // Arrange
  const renamedFile: VariantFile = {
    ...OVERLAY_FILE,
    path: 'variants/drawer/drawer--dimmed.json',
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
      variantFiles: [renamedFile],
    })

  // Assert
  expect(build).toThrow(
    '- variants/drawer/drawer--dimmed.json, id: is "drawer--overlay", but the file is named "drawer--dimmed.json". (DW1302)',
  )
})

test('fails on a variant in the folder of another entry', () => {
  // Arrange
  const strayFile: VariantFile = {
    ...OVERLAY_FILE,
    path: 'variants/modal/drawer--overlay.json',
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
      variantFiles: [strayFile],
    })

  // Assert
  expect(build).toThrow(
    '- variants/modal/drawer--overlay.json, entry: is "drawer", but the file is in the "modal" folder. (DW1303)',
  )
})

test('fails on a variant file outside a folder of its entry', () => {
  // Arrange
  const looseFile: VariantFile = {
    ...OVERLAY_FILE,
    path: 'variants/drawer--overlay.json',
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
      variantFiles: [looseFile],
    })

  // Assert
  expect(build).toThrow(
    '- variants/drawer--overlay.json, id: a variant file lives at variants/<entry-id>/<variant-id>.json. (DW1301)',
  )
})

test('fails on a variant that breaks its schema, naming the key', () => {
  // Arrange
  const badPlatformFile: VariantFile = {
    ...OVERLAY_FILE,
    data: { ...OVERLAY_DATA, platform: 'watch' },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
      variantFiles: [badPlatformFile],
    })

  // Assert
  expect(build).toThrow(
    '- variants/drawer/drawer--overlay.json, platform: is "watch": Invalid option: expected one of "web"|"desktop"|"mobile"|"terminal" (DW1103)',
  )
})

test('reports every problem of a build at once', () => {
  // Arrange
  const fileWithTypo: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: {
      ...DRAWER_FILE.frontmatter,
      notTheSameAs: [{ entry: 'modl', difference: 'blocks the page' }],
    },
  }
  const renamedFile: VariantFile = {
    ...OVERLAY_FILE,
    path: 'variants/drawer/drawer--dimmed.json',
  }
  let thrown: unknown

  // Act
  try {
    buildCatalog({
      contentFiles: [...INDEX_FILES, fileWithTypo, MODAL_FILE],
      variantFiles: [renamedFile],
    })
  } catch (error) {
    thrown = error
  }

  // Assert
  expect(thrown instanceof CatalogError ? thrown.message : thrown).toBe(
    [
      'The content has 2 problems:',
      '- content/atlas/components/drawer.mdx, notTheSameAs[0].entry: no entry "modl" exists: an entry id is the name of its file under content/atlas/<area>/. (DW1208)',
      '- variants/drawer/drawer--dimmed.json, id: is "drawer--overlay", but the file is named "drawer--dimmed.json". (DW1302)',
      'ERRORS.md explains each code under a heading of its own: ERRORS.md#dw1208, ERRORS.md#dw1302',
    ].join('\n'),
  )
})

test('writes a single problem as "a problem"', () => {
  // Arrange
  const error = new CatalogError([
    {
      code: 'DW1302',
      file: 'variants/drawer/x.json',
      key: 'id',
      message: 'is wrong.',
    },
  ])

  // Act
  const message = error.message

  // Assert
  expect(message).toBe(
    [
      'The content has a problem:',
      '- variants/drawer/x.json, id: is wrong. (DW1302)',
      'ERRORS.md explains each code under a heading of its own: ERRORS.md#dw1302',
    ].join('\n'),
  )
})

test('builds the address of an entry and of its area', () => {
  // Arrange
  const area = 'components'

  // Act
  const addresses = [entryAddress(area, 'drawer'), areaAddress(area)]

  // Assert
  expect(addresses).toEqual(['/atlas/components/drawer', '/atlas/components'])
})

test('builds the address of an entry shown on one variant', () => {
  // Arrange
  const entry = { address: '/atlas/components/drawer' } as const

  // Act
  const address = entryOnVariantAddress(entry, 'drawer--push')

  // Assert
  expect(address).toBe('/atlas/components/drawer?variant=drawer--push')
})

test("builds the address of a variant's own page without a trailing slash", () => {
  // Arrange
  const variantId = 'drawer--push'

  // Act
  const address = specimenAddress(variantId)

  // Assert
  expect(address).toBe('/specimens/drawer--push')
})

test('builds the address of the Markdown copy of the home page and of any other page', () => {
  // Arrange
  const pageAddresses = ['/', '/atlas/components/drawer']

  // Act
  const copyAddresses = pageAddresses.map(markdownCopyAddress)

  // Assert
  expect(copyAddresses).toEqual(['/index.md', '/atlas/components/drawer.md'])
})

test('makes an address absolute once the site has a base address', () => {
  // Arrange
  const siteUrl = 'https://design-world.example'

  // Act
  const address = absoluteAddress('/atlas/components/drawer', siteUrl)

  // Assert
  expect(address).toBe('https://design-world.example/atlas/components/drawer')
})

test('keeps an address root-relative while the site has no base address', () => {
  // Arrange
  const siteUrl = null

  // Act
  const address = absoluteAddress('/atlas/components/drawer', siteUrl)

  // Assert
  expect(address).toBe('/atlas/components/drawer')
})

test('reads frontmatter the way Blume does, an unquoted day becoming a date', () => {
  // Arrange
  const text = '---\ntitle: Drawer\nlastModified: 2026-11-24\n---\n\nBody\n'

  // Act
  const frontmatter = readFrontmatter('content/x.mdx', text)

  // Assert
  expect(frontmatter).toEqual({
    title: 'Drawer',
    lastModified: new Date('2026-11-24T00:00:00.000Z'),
  })
})

test('fails on frontmatter that is not YAML, naming the file', () => {
  // Arrange
  const text = '---\ntitle: [unclosed\n---\n'

  // Act
  const read = () => readFrontmatter('content/broken.mdx', text)

  // Assert
  expect(read).toThrow('- content/broken.mdx, frontmatter: is not valid YAML:')
  expect(read).toThrow('(DW1002)')
})

test('reads a variant file as JSON', () => {
  // Arrange
  const text = '{ "id": "drawer--push" }'

  // Act
  const file = parseVariantFile('variants/drawer/drawer--push.json', text)

  // Assert
  expect(file).toEqual({
    path: 'variants/drawer/drawer--push.json',
    data: { id: 'drawer--push' },
  })
})

test('fails on a variant file that is not JSON, naming the file', () => {
  // Arrange
  const text = '{ id: drawer--push }'

  // Act
  const read = () => parseVariantFile('variants/drawer/drawer--push.json', text)

  // Assert
  expect(read).toThrow(
    '- variants/drawer/drawer--push.json, (whole file): is not valid JSON:',
  )
  expect(read).toThrow('(DW1003)')
})

test('fails on a variant file whose JSON is not an object, naming the whole file', () => {
  // Arrange
  const listFile: VariantFile = {
    path: 'variants/drawer/drawer--overlay.json',
    data: ['drawer--overlay'],
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
      variantFiles: [listFile],
    })

  // Assert
  expect(build).toThrow(
    '- variants/drawer/drawer--overlay.json, (whole file): is ["drawer--overlay"]: Invalid input: expected object, received array (DW1103)',
  )
})

test('reads no files from a folder without content or variants, rather than failing', () => {
  // Arrange
  const folderWithoutContent = fileURLToPath(new URL('./', import.meta.url))

  // Act
  const files = readCatalogFiles(folderWithoutContent)

  // Assert
  expect(files).toEqual({
    contentFiles: [],
    variantFiles: [],
    exhibitionSpecimens: [],
  })
})

/** The JSON of the variant of Drawer that pushes the list. */
const PUSH_DATA = {
  ...OVERLAY_DATA,
  id: 'drawer--push',
  title: 'Push',
  keptBecause: 'The list stays readable and usable while one row is edited.',
}

/** The variant of Drawer that pushes the list, in its file. */
const PUSH_FILE: VariantFile = {
  path: 'variants/drawer/drawer--push.json',
  data: PUSH_DATA,
}

/** The JSON of a draft variant of Drawer that is part of the layout. */
const INLINE_DATA = {
  ...OVERLAY_DATA,
  id: 'drawer--inline',
  title: 'Inline',
  keptBecause: 'Nothing moves over the content.',
}

/** A draft variant of Drawer that is part of the layout, in its file. */
const INLINE_FILE: VariantFile = {
  path: 'variants/drawer/drawer--inline.json',
  data: INLINE_DATA,
}

test("shows an entry's variants by their positions, the first being the stage's default", () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [
      { ...INLINE_FILE, data: { ...INLINE_DATA, position: 3 } },
      { ...OVERLAY_FILE, data: { ...OVERLAY_DATA, position: 1 } },
      { ...PUSH_FILE, data: { ...PUSH_DATA, position: 2 } },
    ],
  })
  const drawer = entryTitled(catalog, 'Drawer')

  // Act
  const variantIds = drawer
    ? shownVariantsOf(catalog, drawer).map((variant) => variant.id)
    : []

  // Assert
  expect(variantIds).toEqual([
    'drawer--overlay',
    'drawer--push',
    'drawer--inline',
  ])
})

test('shows the variants without a position after those that have one, by title', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [
      OVERLAY_FILE,
      INLINE_FILE,
      { ...PUSH_FILE, data: { ...PUSH_DATA, position: 1 } },
    ],
  })
  const drawer = entryTitled(catalog, 'Drawer')

  // Act
  const variantIds = drawer
    ? shownVariantsOf(catalog, drawer).map((variant) => variant.id)
    : []

  // Assert
  expect(variantIds).toEqual([
    'drawer--push',
    'drawer--inline',
    'drawer--overlay',
  ])
})

test('opens an entry on its own variant when positions do not say, before a find or a trial that sorts first by title', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [
      {
        ...INLINE_FILE,
        data: {
          ...INLINE_DATA,
          title: 'A corner badge',
          origin: 'found',
          sourceHash: 'a'.repeat(64),
        },
      },
      {
        ...PUSH_FILE,
        data: {
          ...PUSH_DATA,
          title: 'Another idea',
          origin: 'trial',
          sourceHash: 'b'.repeat(64),
        },
      },
      OVERLAY_FILE,
    ],
  })
  const drawer = entryTitled(catalog, 'Drawer')

  // Act
  const variantIds = drawer
    ? shownVariantsOf(catalog, drawer).map((variant) => variant.id)
    : []

  // Assert
  expect(variantIds).toEqual([
    'drawer--overlay',
    'drawer--inline',
    'drawer--push',
  ])
})

test("lets a position put a find before the entry's own variant", () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [
      OVERLAY_FILE,
      {
        ...INLINE_FILE,
        data: {
          ...INLINE_DATA,
          origin: 'found',
          sourceHash: 'a'.repeat(64),
          position: 1,
        },
      },
    ],
  })
  const drawer = entryTitled(catalog, 'Drawer')

  // Act
  const variantIds = drawer
    ? shownVariantsOf(catalog, drawer).map((variant) => variant.id)
    : []

  // Assert
  expect(variantIds).toEqual(['drawer--inline', 'drawer--overlay'])
})

test('fails on two variants of an entry at the same place, naming the second file and the first', () => {
  // Arrange
  const variantFiles: VariantFile[] = [
    { ...OVERLAY_FILE, data: { ...OVERLAY_DATA, position: 1 } },
    { ...PUSH_FILE, data: { ...PUSH_DATA, position: 1 } },
  ]

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
      variantFiles,
    })

  // Assert
  expect(build).toThrow(
    [
      'The content has a problem:',
      '- variants/drawer/drawer--push.json, position: is 1, which variants/drawer/drawer--overlay.json has too: give each variant of an entry a place of its own. (DW1305)',
    ].join('\n'),
  )
})

test('lets variants of two entries have the same position', () => {
  // Arrange
  const variantFiles: VariantFile[] = [
    { ...OVERLAY_FILE, data: { ...OVERLAY_DATA, position: 1 } },
    { ...CONFIRM_FILE, data: { ...CONFIRM_DATA, position: 1 } },
  ]

  // Act
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles,
  })

  // Assert
  expect(shownVariants(catalog).map(({ variant }) => variant.id)).toEqual([
    'drawer--overlay',
    'modal--confirm',
  ])
})

test('fails on a first entry of an area whose index page is missing, naming the page to add', () => {
  // Arrange
  const atlasIndexOnly: ContentFile[] = [
    { path: 'content/atlas/index.mdx', frontmatter: { title: 'Atlas' } },
  ]

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...atlasIndexOnly, DRAWER_FILE, MODAL_FILE],
      variantFiles: [],
    })

  // Assert
  expect(build).toThrow(
    [
      'The content has a problem:',
      '- content/atlas/components/index.mdx, (whole file): is missing, and the site links to it because its folder holds an entry: copy the index page of another area. (DW1401)',
    ].join('\n'),
  )
})

test('asks for no index page while there is no entry', () => {
  // Arrange
  const pages: ContentFile[] = [HOME_FILE]

  // Act
  const catalog = buildCatalog({
    contentFiles: pages,
    variantFiles: [],
  })

  // Assert
  expect(catalog.entries).toEqual([])
})

test('refuses an entry that writes the same check twice, naming the file and the key of the second, which the page would show twice', () => {
  // Arrange
  const fileWithRepeat: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: {
      ...DRAWER_FILE.frontmatter,
      checks: [
        'Escape closes the drawer.',
        'Focus returns to the control that opened the drawer.',
        'The drawer has a visible close button with an accessible name.',
        'Escape closes the drawer.',
      ],
    },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, fileWithRepeat, MODAL_FILE],
      variantFiles: [],
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/drawer.mdx, checks[3]: repeats the check "Escape closes the drawer.": write each check once. (DW1104)',
  )
})

test('refuses a variant whose id does not start with its entry id, quoting both', () => {
  // Arrange
  const fileOfAnotherEntry: VariantFile = {
    path: 'variants/drawer/modal--overlay.json',
    data: { ...OVERLAY_DATA, id: 'modal--overlay' },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
      variantFiles: [fileOfAnotherEntry],
    })

  // Assert
  expect(build).toThrow(
    '- variants/drawer/modal--overlay.json, id: is "modal--overlay", but its entry is "drawer": a variant id is its entry id, two hyphens and a slug. (DW1106)',
  )
})

test('refuses a find without the hash of its source, naming the file, the key and the code', () => {
  // Arrange
  const foundFile: VariantFile = {
    ...OVERLAY_FILE,
    data: { ...OVERLAY_DATA, origin: 'found' },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
      variantFiles: [foundFile],
    })

  // Assert
  expect(build).toThrow(
    '- variants/drawer/drawer--overlay.json, sourceHash: is missing, and the variant\'s origin is "found": a find or a trial names the capture or the session it came from by its SHA-256, 64 characters of 0-9 and a-f. (DW1108)',
  )
})

test('refuses the hash of a source on a variant made for this site, naming the file, the key and the code', () => {
  // Arrange
  const hashedFile: VariantFile = {
    ...OVERLAY_FILE,
    data: {
      ...OVERLAY_DATA,
      sourceHash:
        '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
    },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
      variantFiles: [hashedFile],
    })

  // Assert
  expect(build).toThrow(
    '- variants/drawer/drawer--overlay.json, sourceHash: is set, but the variant\'s origin is "original": only a find or a trial came from a source to name. Remove sourceHash. (DW1109)',
  )
})

test('refuses a variant made for this site that says whether it was chosen, which only a trial decides', () => {
  // Arrange
  const chosenFile: VariantFile = {
    ...OVERLAY_FILE,
    data: { ...OVERLAY_DATA, chosen: true },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
      variantFiles: [chosenFile],
    })

  // Assert
  expect(build).toThrow(
    '- variants/drawer/drawer--overlay.json, chosen: is set, but the variant\'s origin is "original": only a variant from a trial says whether it was chosen. Remove chosen. (DW1107)',
  )
})

test('lists every variant, entry by entry, with its entry', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [PUSH_FILE, CONFIRM_FILE, OVERLAY_FILE],
  })

  // Act
  const shown = shownVariants(catalog).map(({ entry, variant }) => [
    entry.id,
    variant.id,
  ])

  // Assert
  expect(shown).toEqual([
    ['drawer', 'drawer--overlay'],
    ['drawer', 'drawer--push'],
    ['modal', 'modal--confirm'],
  ])
})

test('keeps whether a variant has a still and its committed accessibility tree, and assumes neither when not given', () => {
  // Arrange
  const recordedOverlayFile: VariantFile = {
    ...OVERLAY_FILE,
    hasStill: true,
    accessibilityTree: '- button "Close"\n',
  }

  // Act
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [recordedOverlayFile, CONFIRM_FILE],
  })

  // Assert
  expect(
    catalog.variants.map((variant) => [
      variant.id,
      variant.hasStill,
      variant.accessibilityTree,
    ]),
  ).toEqual([
    ['drawer--overlay', true, '- button "Close"\n'],
    ['modal--confirm', false, null],
  ])
})

test("builds the address of a variant's still and of its JSON file", () => {
  // Arrange
  const variantId = 'drawer--push'

  // Act
  const addresses = [stillAddress(variantId), variantDataAddress(variantId)]

  // Assert
  expect(addresses).toEqual([
    '/stills/drawer--push.png',
    '/variants/drawer--push.json',
  ])
})

test("keeps a variant's still and accessibility tree beside its file", () => {
  // Arrange
  const variant = { file: 'variants/drawer/drawer--push.json' }

  // Act
  const paths = [stillFile(variant), accessibilityTreeFile(variant)]

  // Assert
  expect(paths).toEqual([
    'variants/drawer/drawer--push.png',
    'variants/drawer/drawer--push.aria.yml',
  ])
})

test("reads the still and the accessibility tree committed beside Overlay's file", () => {
  // Arrange
  const projectRoot = fileURLToPath(new URL('..', import.meta.url))

  // Act
  const overlay = readCatalogFiles(projectRoot).variantFiles.find(
    (file) => file.path === 'variants/drawer/drawer--overlay.json',
  )

  // Assert
  expect([
    overlay?.hasStill,
    overlay?.accessibilityTree?.startsWith('- dialog "Release notes":\n'),
  ]).toEqual([true, true])
})

test("reads a still's bytes as a PNG file", () => {
  // Arrange
  const projectRoot = fileURLToPath(new URL('..', import.meta.url))

  // Act
  const bytes = readStill(projectRoot, {
    file: 'variants/drawer/drawer--overlay.json',
  })

  // Assert
  expect(new TextDecoder().decode(bytes.subarray(1, 4))).toBe('PNG')
})

test('refuses a still swapped for a symbolic link or placed under a linked folder when reopening it after discovery (DW1001)', () => {
  // Arrange
  const root = mkdtempSync(join(tmpdir(), 'design-world-still-link-'))
  onTestFinished(() => {
    rmSync(root, { recursive: true, force: true })
  })
  const outsideFile = join(root, 'secret.png')
  writeFileSync(outsideFile, 'outside-bytes')
  const checkout = join(root, 'checkout')
  mkdirSync(join(checkout, 'variants/drawer'), { recursive: true })
  symlinkSync(
    outsideFile,
    join(checkout, 'variants/drawer/drawer--overlay.png'),
  )
  const linkedDirCheckout = join(root, 'linked-dir-checkout')
  const outsideDir = join(root, 'outside-dir')
  mkdirSync(outsideDir, { recursive: true })
  writeFileSync(join(outsideDir, 'drawer--overlay.png'), 'outside-dir-bytes')
  mkdirSync(join(linkedDirCheckout, 'variants'), { recursive: true })
  symlinkSync(outsideDir, join(linkedDirCheckout, 'variants/drawer'))

  // Act
  const readLinkedStill = (): Uint8Array =>
    readStill(checkout, { file: 'variants/drawer/drawer--overlay.json' })
  const readLinkedFolder = (): Uint8Array =>
    readStill(linkedDirCheckout, {
      file: 'variants/drawer/drawer--overlay.json',
    })

  // Assert
  expect(readLinkedStill).toThrow('DW1001')
  expect(readLinkedFolder).toThrow('DW1001')
})

test('a build reads the content once, however many pages ask for it; the dev server reads it again each time', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-catalog-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'content/atlas/components'), { recursive: true })
  mkdirSync(join(projectRoot, 'variants'))
  writeFileSync(
    join(projectRoot, 'content/index.mdx'),
    '---\ntitle: Design World\n---\n',
  )
  writeFileSync(
    join(projectRoot, 'content/atlas/index.mdx'),
    '---\ntitle: Atlas\n---\n',
  )
  const blume = '/project/node_modules/blume/bin/blume.mjs'
  const build = ['node', blume, 'build']
  const dev = ['node', blume, 'dev']

  // Act
  const firstOfBuild = loadCatalog({ projectRoot, argv: build })
  const secondOfBuild = loadCatalog({ projectRoot, argv: build })
  const firstOfDev = loadCatalog({ projectRoot, argv: dev })
  const secondOfDev = loadCatalog({ projectRoot, argv: dev })

  // Assert
  expect([secondOfBuild === firstOfBuild, secondOfDev === firstOfDev]).toEqual([
    true,
    false,
  ])
})

test('a page in the Atlas that is no entry fails every command: nothing would check its keys, and Blume would publish it', () => {
  // Arrange
  const contentFiles: ContentFile[] = [
    { path: 'content/index.mdx', frontmatter: { title: 'Design World' } },
    { path: 'content/atlas/index.mdx', frontmatter: { title: 'Atlas' } },
    {
      path: 'content/atlas/components/index.mdx',
      frontmatter: { title: 'Components' },
    },
    {
      path: 'content/atlas/components/toast.mdx',
      frontmatter: { title: 'Toast' },
    },
    { path: 'content/atlas/toast.mdx', frontmatter: { title: 'Toast' } },
  ]

  // Act
  const build = (): Catalog => buildCatalog({ contentFiles, variantFiles: [] })

  // Assert
  expect(build).toThrow(
    'content/atlas/components/toast.mdx, type: is missing: a page in the Atlas is an entry',
  )
  expect(build).toThrow(
    '- content/atlas/toast.mdx, type: is missing: a page in the Atlas is an entry, and only type: term has its keys checked. Without it the page would be published unchecked. (DW1403)',
  )
})

test('a page that says draft: true fails every command, whatever kind of page it is: what is written is published, and Blume would leave the page out without a word', () => {
  // Arrange
  const pages: ContentFile[] = [
    {
      ...DRAWER_FILE,
      frontmatter: { ...DRAWER_FILE.frontmatter, draft: true },
    },
    {
      path: 'content/licence.mdx',
      frontmatter: { title: 'Licence', draft: true },
    },
    {
      path: 'content/atlas/components/index.mdx',
      frontmatter: { title: 'Components', draft: true },
    },
  ]

  // Act
  const failures = pages.map((page) => {
    const others = [...INDEX_FILES, DRAWER_FILE, MODAL_FILE].filter(
      ({ path }) => path !== page.path,
    )
    try {
      buildCatalog({ contentFiles: [...others, page], variantFiles: [] })
      return 'the build passed'
    } catch (error) {
      return error instanceof CatalogError
        ? error.problems.map(
            ({ file, key, code }) => `${file}, ${key} (${code})`,
          )
        : String(error)
    }
  })

  // Assert
  expect(failures).toEqual([
    ['content/atlas/components/drawer.mdx, draft (DW1405)'],
    ['content/licence.mdx, draft (DW1405)'],
    ['content/atlas/components/index.mdx, draft (DW1405)'],
  ])
})

test('a page outside the Atlas and the decisions, and every index page, are taken as they are: only an entry and a decision have keys of their own to check', () => {
  // Arrange
  const contentFiles: ContentFile[] = [
    ...INDEX_FILES,
    HOME_FILE,
    DRAWER_FILE,
    MODAL_FILE,
    { path: 'content/licence.mdx', frontmatter: { title: 'Licence' } },
    { path: 'content/about/index.mdx', frontmatter: { title: 'About' } },
  ]

  // Act
  const catalog = buildCatalog({ contentFiles, variantFiles: [] })

  // Assert
  expect(catalog.entries.map(({ id }) => id)).toEqual(['drawer', 'modal'])
})

test('fails on a variant whose specimen file is not there, naming the variant, the key and where the file belongs', () => {
  // Arrange
  const withoutItsFile: VariantFile = { ...OVERLAY_FILE, hasSpecimen: false }
  const withItsFile: VariantFile = { ...OVERLAY_FILE, hasSpecimen: true }

  // Act
  const build = (variantFile: VariantFile) => (): Catalog =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
      variantFiles: [variantFile],
    })

  // Assert
  expect(build(withoutItsFile)).toThrow(
    '- variants/drawer/drawer--overlay.json, specimen: is "drawer/Overlay.tsx", and specimens/drawer/Overlay.tsx does not exist: write the specimen there, or name the file that holds it. (DW1308)',
  )
  expect(build(withItsFile)).not.toThrow()
})

test('a variant’s specimen is the file it names under specimens/: a React component runs with behaviour, a fragment of markup is static', () => {
  // Arrange
  const variants = [
    { specimen: 'drawer/Overlay.tsx' },
    { specimen: 'badge/dot.html' },
  ]

  // Act
  const files = variants.map((variant) => [
    specimenFile(variant),
    isStaticSpecimen(variant),
  ])

  // Assert
  expect(files).toEqual([
    ['specimens/drawer/Overlay.tsx', false],
    ['specimens/badge/dot.html', true],
  ])
})

test('every variant on disk names a specimen file that is there, so that each specimen page runs one', () => {
  // Arrange
  const projectRoot = fileURLToPath(new URL('..', import.meta.url))

  // Act
  const withoutSpecimen = readCatalogFiles(projectRoot)
    .variantFiles.filter(({ hasSpecimen }) => hasSpecimen !== true)
    .map(({ path }) => path)

  // Assert
  expect(withoutSpecimen).toEqual([])
})

test('an entry gets each source it names whole, as its page writes it: the address, the title, the publisher, the kind and what to look for', () => {
  // Arrange
  const input = {
    contentFiles: [...INDEX_FILES, DRAWER_WITH_A_SOURCE, MODAL_FILE],
    variantFiles: [],
  }

  // Act
  const drawer = buildCatalog(input).entries.find(({ id }) => id === 'drawer')

  // Assert
  expect(drawer?.read).toEqual([
    {
      title: 'Side sheets',
      url: 'https://m3.material.io/components/side-sheets/overview',
      publisher: 'Material Design 3',
      kind: 'Guidelines',
      lookFor: 'the two kinds of side sheet',
    },
  ])
})

test('an entry may name no near entry, and may say what it runs on and how often a person meets it', () => {
  // Arrange
  const { notTheSameAs, ...withoutNearEntries } = DRAWER_FILE.frontmatter
  const drawer: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: { ...withoutNearEntries, platform: 'mobile', tier: 1 },
  }
  const modal: ContentFile = {
    ...MODAL_FILE,
    frontmatter: { ...MODAL_FILE.frontmatter, notTheSameAs: [] },
  }

  // Act
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, drawer, modal],
    variantFiles: [],
  })
  const read = catalog.entries.map((entry) => [
    entry.id,
    entry.notTheSameAs,
    entry.platform,
    entry.tier,
    entry.describedAsJa,
  ])

  // Assert
  expect(notTheSameAs).toEqual([
    {
      entry: 'modal',
      difference: 'blocks the page behind it until it is closed',
    },
  ])
  expect(read).toEqual([
    ['drawer', [], 'mobile', 1, ['右から出てくるパネル', '横から開く板']],
    [
      'modal',
      [],
      undefined,
      undefined,
      ['後ろを操作できなくする箱', '真ん中に出る確認'],
    ],
  ])
})

test('a folder of no area in the Atlas has no index page of its own', () => {
  // Arrange
  const contentFiles: ContentFile[] = [
    {
      path: 'content/atlas/widgets/index.mdx',
      frontmatter: { title: 'Widgets' },
    },
  ]

  // Act
  const build = (): Catalog => buildCatalog({ contentFiles, variantFiles: [] })

  // Assert
  expect(build).toThrow('content/atlas/widgets/index.mdx, type: is missing')
})

test('a link among the content or the variants fails every command: it would publish a file of the machine that builds the site', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-links-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'content'))
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  writeFileSync(join(projectRoot, 'private.png'), 'private')
  symlinkSync(
    join(projectRoot, 'private.png'),
    join(projectRoot, 'variants/drawer/drawer--push.png'),
  )
  symlinkSync(
    join(projectRoot, 'private.png'),
    join(projectRoot, 'content/index.mdx'),
  )

  // Act
  const read = (): unknown => readCatalogFiles(projectRoot)

  // Assert
  expect(read).toThrow(
    '- content/index.mdx, (whole file): is a link: put the file itself there. (DW1001)',
  )
  rmSync(join(projectRoot, 'content/index.mdx'))
  expect(read).toThrow(
    'variants/drawer/drawer--push.png, (whole file): is a link',
  )
})

test('a content or variants folder that is a link is refused as well', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-links-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'content'))
  mkdirSync(join(projectRoot, 'elsewhere'))
  symlinkSync(join(projectRoot, 'elsewhere'), join(projectRoot, 'variants'))

  // Act
  const read = (): unknown => readCatalogFiles(projectRoot)

  // Assert
  expect(read).toThrow('variants, (whole file): is a link')
})

/** The four sources a decision names, each written whole. */
const DECISION_SOURCES: Source[] = [
  {
    title: 'React Drawer',
    url: 'https://fluent2.microsoft.design/components/web/react/core/drawer/usage',
    publisher: 'Microsoft Fluent 2',
    kind: 'Guidelines',
    lookFor: 'when to use an inline drawer',
  },
  {
    title: 'Side sheets',
    url: 'https://m3.material.io/components/side-sheets/guidelines',
    publisher: 'Material Design 3',
    kind: 'Guidelines',
    lookFor: 'what the body area does',
  },
  {
    title: 'Drawer',
    url: 'https://atlassian.design/components/drawer/usage',
    publisher: 'Atlassian Design System',
    kind: 'Guidelines',
    lookFor: 'the section on covered UI',
  },
  {
    title: 'inert',
    url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inert',
    publisher: 'MDN',
    kind: 'Reference',
    lookFor: 'what inert takes away',
  },
]

/** A decision as its file reads: it compares two variants of Drawer on one question. */
const DECISION_FILE: ContentFile = {
  path: 'content/decisions/drawer-over-or-beside.mdx',
  frontmatter: {
    title: 'A drawer over the page or beside it?',
    description:
      'An overlay drawer takes the page away while it is open and a push drawer leaves it in use.',
    type: 'decision',
    date: '2026-12-03',
    question:
      'Does the page behind the drawer stay usable while the drawer is open?',
    variants: [
      {
        id: 'drawer--overlay',
        chooseWhen: 'The details are one task to finish or put away.',
      },
      {
        id: 'drawer--push',
        chooseWhen:
          'The reader goes back and forth between the list and the details.',
      },
    ],
    read: DECISION_SOURCES,
    checks: [
      'Escape closes the drawer.',
      'Focus returns to the row that opened the drawer.',
      'The drawer has a visible close button with an accessible name.',
      'No part of the list lies under the drawer unless the list is dimmed.',
      'In a window 390px wide the drawer is inside the window.',
    ],
  },
}

test('reads a decision at content/decisions/<slug>.mdx: its address, its question, the variants it compares with when to choose each, its sources whole and its checks', () => {
  // Arrange
  const input = {
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE, DECISION_FILE],
    variantFiles: [OVERLAY_FILE, PUSH_FILE],
  }

  // Act
  const { decisions } = buildCatalog(input)

  // Assert
  expect(decisions).toEqual([
    {
      id: 'drawer-over-or-beside',
      address: '/decisions/drawer-over-or-beside',
      file: 'content/decisions/drawer-over-or-beside.mdx',
      title: 'A drawer over the page or beside it?',
      description:
        'An overlay drawer takes the page away while it is open and a push drawer leaves it in use.',
      date: '2026-12-03',
      question:
        'Does the page behind the drawer stay usable while the drawer is open?',
      variants: [
        {
          id: 'drawer--overlay',
          chooseWhen: 'The details are one task to finish or put away.',
        },
        {
          id: 'drawer--push',
          chooseWhen:
            'The reader goes back and forth between the list and the details.',
        },
      ],
      read: [
        {
          title: 'React Drawer',
          url: 'https://fluent2.microsoft.design/components/web/react/core/drawer/usage',
          publisher: 'Microsoft Fluent 2',
          kind: 'Guidelines',
          lookFor: 'when to use an inline drawer',
        },
        {
          title: 'Side sheets',
          url: 'https://m3.material.io/components/side-sheets/guidelines',
          publisher: 'Material Design 3',
          kind: 'Guidelines',
          lookFor: 'what the body area does',
        },
        {
          title: 'Drawer',
          url: 'https://atlassian.design/components/drawer/usage',
          publisher: 'Atlassian Design System',
          kind: 'Guidelines',
          lookFor: 'the section on covered UI',
        },
        {
          title: 'inert',
          url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inert',
          publisher: 'MDN',
          kind: 'Reference',
          lookFor: 'what inert takes away',
        },
      ],
      checks: [
        'Escape closes the drawer.',
        'Focus returns to the row that opened the drawer.',
        'The drawer has a visible close button with an accessible name.',
        'No part of the list lies under the drawer unless the list is dimmed.',
        'In a window 390px wide the drawer is inside the window.',
      ],
    },
  ])
})

test('builds the address of a decision from its id', () => {
  // Arrange
  const id = 'drawer-over-or-beside'

  // Act
  const address = decisionAddress(id)

  // Assert
  expect(address).toBe('/decisions/drawer-over-or-beside')
})

test("builds the address of a later layout of a page decision under the decision's own address, named by the variant", () => {
  // Arrange
  const id = 'contents-beside-or-sections-folded'
  const variantId = 'accordion--help-list'

  // Act
  const address = decisionLayoutAddress(id, variantId)

  // Assert
  expect(address).toBe(
    '/decisions/contents-beside-or-sections-folded/accordion--help-list',
  )
})

test('a content without decisions has none, and a find needs none: a variant belongs to its entry alone, with no question to decide', () => {
  // Arrange
  const foundFile: VariantFile = {
    ...OVERLAY_FILE,
    data: {
      ...OVERLAY_DATA,
      origin: 'found',
      credit: 'Seen in a mail application, November 2026',
      sourceHash:
        '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
    },
  }

  // Act
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [foundFile],
  })

  // Assert
  expect([
    catalog.decisions,
    catalog.variants.map(({ id, origin }) => [id, origin]),
  ]).toEqual([[], [['drawer--overlay', 'found']]])
})

test('fails on a decision without its question or without when to choose a variant, naming the file and each key', () => {
  // Arrange
  const { question: _question, ...frontmatter } = DECISION_FILE.frontmatter
  const fileWithoutThem: ContentFile = {
    path: DECISION_FILE.path,
    frontmatter: {
      ...frontmatter,
      variants: [
        {
          id: 'drawer--overlay',
          chooseWhen: 'The details are one task to finish or put away.',
        },
        { id: 'drawer--push' },
      ],
    },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE, fileWithoutThem],
      variantFiles: [OVERLAY_FILE, PUSH_FILE],
    })

  // Assert
  expect(build).toThrow(
    [
      'The content has 2 problems:',
      '- content/decisions/drawer-over-or-beside.mdx, question: is missing: add it (expected string). (DW1101)',
      '- content/decisions/drawer-over-or-beside.mdx, variants[1].chooseWhen: is missing: add it (expected string). (DW1101)',
      'ERRORS.md explains each code under a heading of its own: ERRORS.md#dw1101',
    ].join('\n'),
  )
})

test('fails on a page with type: decision that is not at content/decisions/<slug>.mdx, naming the file', () => {
  // Arrange
  const misplacedFile: ContentFile = {
    ...DECISION_FILE,
    path: 'content/atlas/components/drawer-over-or-beside.mdx',
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE, misplacedFile],
      variantFiles: [OVERLAY_FILE, PUSH_FILE],
    })

  // Assert
  expect(build).toThrow(
    "- content/atlas/components/drawer-over-or-beside.mdx, type: a page with type: decision lives at content/decisions/<slug>.mdx, its file name the decision's id: lowercase words joined by single hyphens. (DW1601)",
  )
})

test("fails on a page in the decisions' folder that is no decision, which Blume would publish as it is", () => {
  // Arrange
  const plainPage: ContentFile = {
    path: 'content/decisions/notes.mdx',
    frontmatter: { title: 'Notes', draft: true },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE, plainPage],
      variantFiles: [],
    })

  // Assert
  expect(build).toThrow(
    "- content/decisions/notes.mdx, type: is missing: a page in the decisions' folder is a decision, and only type: decision has its keys checked. (DW1605)",
  )
})

test('fails on a decision that names a variant that does not exist, naming the file and the key and saying where an id comes from', () => {
  // Arrange
  const input = {
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE, DECISION_FILE],
    variantFiles: [OVERLAY_FILE],
  }

  // Act
  const build = () => buildCatalog(input)

  // Assert
  expect(build).toThrow(
    '- content/decisions/drawer-over-or-beside.mdx, variants[1].id: no variant "drawer--push" exists: a variant id is the name of its file under variants/<entry-id>/. (DW1602)',
  )
})

test('fails on a decision that compares a variant with itself, naming the second place', () => {
  // Arrange
  const fileWithRepeat: ContentFile = {
    ...DECISION_FILE,
    frontmatter: {
      ...DECISION_FILE.frontmatter,
      variants: [
        {
          id: 'drawer--overlay',
          chooseWhen: 'The details are one task to finish or put away.',
        },
        {
          id: 'drawer--overlay',
          chooseWhen: 'The reader goes back and forth.',
        },
      ],
    },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE, fileWithRepeat],
      variantFiles: [OVERLAY_FILE, PUSH_FILE],
    })

  // Assert
  expect(build).toThrow(
    '- content/decisions/drawer-over-or-beside.mdx, variants[1].id: is "drawer--overlay" again: a decision compares each variant once. (DW1603)',
  )
})

test('fails on a decision that sets a slug, which would move its page', () => {
  // Arrange
  const fileWithSlug: ContentFile = {
    ...DECISION_FILE,
    frontmatter: { ...DECISION_FILE.frontmatter, slug: 'drawer' },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE, fileWithSlug],
      variantFiles: [OVERLAY_FILE, PUSH_FILE],
    })

  // Assert
  expect(build).toThrow(
    "- content/decisions/drawer-over-or-beside.mdx, slug: a decision's address comes from its file; remove slug. (DW1203)",
  )
})

test('finds an entry by its id, and none for an id no entry has', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
  })

  // Act
  const found = ['drawer', 'modal', 'popover'].map(
    (id) => entryById(catalog, id)?.title,
  )

  // Assert
  expect(found).toEqual(['Drawer', 'Modal', undefined])
})

test('finds the entries a name leads to: a title, one of the other names or one of the kinds, whatever the case of its letters and the spaces around it', () => {
  // Arrange
  const drawerWithAKind: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: {
      ...DRAWER_FILE.frontmatter,
      kinds: ['Push drawer'],
      search: {
        keywords: [
          'side panel',
          'push drawer',
          'slides',
          'right',
          '右から出てくるパネル',
          '横から開く板',
        ],
      },
    },
  }
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, drawerWithAKind, MODAL_FILE],
    variantFiles: [],
  })

  // Act
  const found = [
    'Drawer',
    ' side panel ',
    'DIALOG',
    'push drawer',
    'sheet',
  ].map((name) => entriesNamed(catalog, name).map(({ id }) => id))

  // Assert
  expect(found).toEqual([['drawer'], ['drawer'], ['modal'], ['drawer'], []])
})

test('lists what leads to an entry: the entries that name it as a near entry and the decisions that compare one of its variants', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE, DECISION_FILE],
    variantFiles: [OVERLAY_FILE, PUSH_FILE, CONFIRM_FILE],
  })
  const drawer = entryById(catalog, 'drawer')
  const modal = entryById(catalog, 'modal')
  // Both entries are in the fixture
  if (drawer === undefined || modal === undefined) {
    throw new Error('The fixture lost an entry.')
  }

  // Act
  const backlinks = [drawer, modal].map((entry) => {
    const { nearEntries: near, decisions } = backlinksOf(catalog, entry)
    return {
      entry: entry.id,
      namedAsNearBy: near.map(({ id }) => id),
      comparedIn: decisions.map(({ id }) => id),
    }
  })

  // Assert
  expect(backlinks).toEqual([
    {
      entry: 'drawer',
      namedAsNearBy: ['modal'],
      comparedIn: ['drawer-over-or-beside'],
    },
    { entry: 'modal', namedAsNearBy: ['drawer'], comparedIn: [] },
  ])
})

test('every decision written is shown: the route builds a page for each', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE, DECISION_FILE],
    variantFiles: [OVERLAY_FILE, PUSH_FILE],
  })

  // Act
  const shown = shownDecisions(catalog).map((decision) => decision.id)

  // Assert
  expect(shown).toEqual(['drawer-over-or-beside'])
})

test('finds a decision by its page address, with or without a trailing slash or a query, and none at another address', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE, DECISION_FILE],
    variantFiles: [OVERLAY_FILE, PUSH_FILE],
  })

  // Act
  const found = [
    '/decisions/drawer-over-or-beside',
    '/decisions/drawer-over-or-beside/',
    '/decisions/drawer-over-or-beside?variant=drawer--push',
    '/decisions/drawer-over-or-beside#check',
    '/decisions',
    '/atlas/components/drawer',
  ].map((address) => decisionAtAddress(catalog, address)?.id)

  // Assert
  expect(found).toEqual([
    'drawer-over-or-beside',
    'drawer-over-or-beside',
    'drawer-over-or-beside',
    'drawer-over-or-beside',
    undefined,
    undefined,
  ])
})

test('finds a decision by its title, and none by a title no decision has', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE, DECISION_FILE],
    variantFiles: [OVERLAY_FILE, PUSH_FILE],
  })

  // Act
  const found = ['A drawer over the page or beside it?', 'Drawer'].map(
    (title) => decisionTitled(catalog, title)?.id,
  )

  // Assert
  expect(found).toEqual(['drawer-over-or-beside', undefined])
})

test('gives the variants a decision compares, in the decision’s order, each with its entry and when to choose it', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE, DECISION_FILE],
    variantFiles: [PUSH_FILE, OVERLAY_FILE],
  })
  const [decision] = catalog.decisions

  // Act
  const compared = decision
    ? comparedVariantsOf(catalog, decision).map(
        ({ variant, entry, chooseWhen }) => ({
          variant: variant.id,
          entry: entry.title,
          chooseWhen,
        }),
      )
    : []

  // Assert
  expect(compared).toEqual([
    {
      variant: 'drawer--overlay',
      entry: 'Drawer',
      chooseWhen: 'The details are one task to finish or put away.',
    },
    {
      variant: 'drawer--push',
      entry: 'Drawer',
      chooseWhen:
        'The reader goes back and forth between the list and the details.',
    },
  ])
})

test('gives the entries a decision’s variants belong to, each once, in the order their first variant comes', () => {
  // Arrange
  const catalogOfOneEntry = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE, DECISION_FILE],
    variantFiles: [PUSH_FILE, OVERLAY_FILE],
  })
  const decisionOverTwoEntries: ContentFile = {
    ...DECISION_FILE,
    frontmatter: {
      ...DECISION_FILE.frontmatter,
      variants: [
        {
          id: 'modal--confirm',
          chooseWhen: 'The reader has to answer before anything else.',
        },
        {
          id: 'drawer--overlay',
          chooseWhen: 'The details are one task to finish or put away.',
        },
        {
          id: 'drawer--push',
          chooseWhen:
            'The reader goes back and forth between the list and the details.',
        },
      ],
    },
  }
  const catalogOfTwoEntries = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      DRAWER_FILE,
      MODAL_FILE,
      decisionOverTwoEntries,
    ],
    variantFiles: [PUSH_FILE, OVERLAY_FILE, CONFIRM_FILE],
  })
  const [decisionOfOneEntry] = catalogOfOneEntry.decisions
  const [decisionOfTwoEntries] = catalogOfTwoEntries.decisions

  // Act
  const ofOne = decisionOfOneEntry
    ? comparedEntriesOf(catalogOfOneEntry, decisionOfOneEntry).map(
        ({ id }) => id,
      )
    : []
  const ofTwo = decisionOfTwoEntries
    ? comparedEntriesOf(catalogOfTwoEntries, decisionOfTwoEntries).map(
        ({ id }) => id,
      )
    : []

  // Assert
  expect([ofOne, ofTwo]).toEqual([['drawer'], ['modal', 'drawer']])
})

test('fails on two decisions with one title, naming the second file and the first: the Markdown copy finds a decision by its title', () => {
  // Arrange
  const sameTitleElsewhere: ContentFile = {
    ...DECISION_FILE,
    path: 'content/decisions/drawer-covering-or-pushing.mdx',
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [
        ...INDEX_FILES,
        DRAWER_FILE,
        MODAL_FILE,
        DECISION_FILE,
        sameTitleElsewhere,
      ],
      variantFiles: [OVERLAY_FILE, PUSH_FILE],
    })

  // Assert
  expect(build).toThrow(
    [
      'The content has a problem:',
      '- content/decisions/drawer-covering-or-pushing.mdx, title: "A drawer over the page or beside it?" is also the title of content/decisions/drawer-over-or-beside.mdx; decision titles are unique. (DW1606)',
      'ERRORS.md explains each code under a heading of its own: ERRORS.md#dw1606',
    ].join('\n'),
  )
})

test('makes the Decisions index live while a decision is written, and not before', () => {
  // Arrange
  const withDecision = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE, DECISION_FILE],
    variantFiles: [OVERLAY_FILE, PUSH_FILE],
  })
  const withoutDecision = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [OVERLAY_FILE, PUSH_FILE],
  })

  // Act
  const liveness = [withDecision, withoutDecision].map((catalog) =>
    isLive(catalog, DECISIONS_ADDRESS),
  )

  // Assert
  expect([DECISIONS_ADDRESS, liveness]).toEqual(['/decisions', [true, false]])
})

test('makes the Variants index live while a variant is written, and not before', () => {
  // Arrange
  const withVariant = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [OVERLAY_FILE],
  })
  const withoutVariant = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
  })

  // Act
  const liveness = [withVariant, withoutVariant].map((catalog) =>
    isLive(catalog, VARIANTS_ADDRESS),
  )

  // Assert
  expect([VARIANTS_ADDRESS, liveness]).toEqual(['/variants', [true, false]])
})

test('makes the A to Z index live while an entry is written, under the Atlas, and not before', () => {
  // Arrange
  const withEntries = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
  })
  const withoutEntries = buildCatalog({
    contentFiles: [HOME_FILE],
    variantFiles: [],
  })

  // Act
  const liveness = [withEntries, withoutEntries].map((catalog) =>
    isLive(catalog, A_TO_Z_ADDRESS),
  )

  // Assert
  expect([A_TO_Z_ADDRESS, liveness]).toEqual(['/atlas/a-z', [true, false]])
})

test('lists the variants newest first by the day each was added, and keeps the order of a day by entry and position', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [
      { ...OVERLAY_FILE, data: { ...OVERLAY_DATA, added: '2026-12-02' } },
      { ...PUSH_FILE, data: { ...PUSH_DATA, added: '2026-12-05' } },
      { ...CONFIRM_FILE, data: { ...CONFIRM_DATA, added: '2026-12-05' } },
      { ...INLINE_FILE, data: { ...INLINE_DATA, added: '2026-12-04' } },
    ],
  })

  // Act
  const ids = variantsNewestFirst(catalog).map(({ variant }) => variant.id)

  // Assert
  expect(ids).toEqual([
    'drawer--push',
    'modal--confirm',
    'drawer--inline',
    'drawer--overlay',
  ])
})

test('fails on a variant file that names no day it was added, so that no variant can stand out of the newest-first order', () => {
  // Arrange
  const pushWithoutDay = Object.fromEntries(
    Object.entries(PUSH_DATA).filter(([key]) => key !== 'added'),
  )

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
      variantFiles: [
        { ...OVERLAY_FILE, data: { ...OVERLAY_DATA, added: '2026-12-05' } },
        { ...PUSH_FILE, data: pushWithoutDay },
      ],
    })

  // Assert
  expect(build).toThrow(
    '- variants/drawer/drawer--push.json, added: is missing: add the day as YYYY-MM-DD, such as 2026-12-05. (DW1101)',
  )
})

test('lists the decisions newest first, and the decisions of one day by title', () => {
  // Arrange
  const sameDayFile: ContentFile = {
    ...DECISION_FILE,
    path: 'content/decisions/drawer-covering-or-pushing.mdx',
    frontmatter: {
      ...DECISION_FILE.frontmatter,
      title: 'Cover the page or push it?',
      date: '2026-12-03',
    },
  }
  const olderFile: ContentFile = {
    ...DECISION_FILE,
    path: 'content/decisions/drawer-older.mdx',
    frontmatter: {
      ...DECISION_FILE.frontmatter,
      title: 'An older drawer decision?',
      date: '2026-11-20',
    },
  }
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      DRAWER_FILE,
      MODAL_FILE,
      sameDayFile,
      olderFile,
      DECISION_FILE,
    ],
    variantFiles: [OVERLAY_FILE, PUSH_FILE],
  })

  // Act
  const ids = decisionsNewestFirst(catalog).map((decision) => decision.id)

  // Assert
  expect(ids).toEqual([
    'drawer-over-or-beside',
    'drawer-covering-or-pushing',
    'drawer-older',
  ])
})

test('fails on a decision that names no day it was published, so that no decision can stand out of the newest-first order', () => {
  // Arrange
  const frontmatterWithoutDay = Object.fromEntries(
    Object.entries(DECISION_FILE.frontmatter).filter(([key]) => key !== 'date'),
  )
  const undatedFile: ContentFile = {
    ...DECISION_FILE,
    frontmatter: frontmatterWithoutDay,
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE, undatedFile],
      variantFiles: [OVERLAY_FILE, PUSH_FILE],
    })

  // Assert
  expect(build).toThrow(
    '- content/decisions/drawer-over-or-beside.mdx, date: is missing: add the day as YYYY-MM-DD, such as 2026-12-05. (DW1101)',
  )
})

test('lists every published non-entry page by address and leaves out empty index pages and entries', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [
      {
        path: 'content/index.mdx',
        frontmatter: { title: 'Design World', description: 'Home.' },
      },
      {
        path: 'content/about.mdx',
        frontmatter: { title: 'Principles', description: 'About the site.' },
      },
      {
        path: 'content/atlas/motion/index.mdx',
        frontmatter: { title: 'Motion', description: 'Empty area.' },
      },
      ...INDEX_FILES,
      DRAWER_FILE,
      MODAL_FILE,
    ],
    variantFiles: [],
  })

  // Act
  const addresses = shownPages(catalog).map((page) => page.address)

  // Assert
  expect(addresses).toContain('/')
  expect(addresses).toContain('/about')
  expect(addresses).toContain('/atlas')
  expect(addresses).toContain('/atlas/components')
  // Empty area index and Atlas entries are excluded
  expect(addresses).not.toContain('/atlas/motion')
  expect(addresses).not.toContain('/atlas/components/drawer')
})
