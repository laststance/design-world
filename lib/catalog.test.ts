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
  absoluteAddress,
  accessibilityTreeFile,
  areaAddress,
  backlinksOf,
  buildCatalog,
  comparedVariantsOf,
  decisionAtAddress,
  decisionTitled,
  CatalogError,
  decisionAddress,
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
  nearEntries,
  parseCheckedVariantsFile,
  parseSourceFile,
  parseVariantFile,
  readCatalogFiles,
  readFrontmatter,
  readStill,
  showDraftsFrom,
  shownDecisions,
  shownEntries,
  shownVariants,
  shownVariantsOf,
  specimenAddress,
  stillAddress,
  stillFile,
  unpublishedIndexPages,
  variantDataAddress,
  variantFileReviewHash,
} from './catalog.ts'
import type {
  Catalog,
  ContentFile,
  SourceFile,
  VariantFile,
} from './catalog.ts'
import { useReviewHash, variantReviewHash } from './review-hash.ts'

/** Drawer as its file reads: a draft entry of the Components area that names Modal as a near entry. */
const DRAWER_FILE: ContentFile = {
  path: 'content/atlas/components/drawer.mdx',
  frontmatter: {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    type: 'term',
    mode: 'wide',
    draft: true,
    area: 'components',
    otherNames: ['side panel'],
    describedAs: [
      'panel that slides in from the right',
      'slides in from the right',
    ],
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
    search: { keywords: ['side panel', 'slides', 'right'] },
  },
}

/** Modal as its file reads: a published entry of the Components area that names Drawer as a near entry. */
const MODAL_FILE: ContentFile = {
  path: 'content/atlas/components/modal.mdx',
  frontmatter: {
    title: 'Modal',
    description: 'A modal is a dialog that blocks the page behind it.',
    type: 'term',
    mode: 'wide',
    draft: false,
    area: 'components',
    otherNames: ['dialog'],
    describedAs: ['popup that blocks the page', 'blocks the page'],
    notTheSameAs: [
      {
        entry: 'drawer',
        difference: 'is anchored to an edge and can leave the page usable',
      },
    ],
    prompt: 'Ask for the confirmation in a modal dialog centred on the screen.',
    checks: [
      'With the dialog open, Tab never reaches the page behind it.',
      'Escape closes the dialog.',
      'Focus returns to the control that opened the dialog.',
    ],
    read: [],
    see: [],
    search: { keywords: ['dialog', 'popup', 'blocks', 'page'] },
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

/** Material Design 3's page on side sheets, as its source file reads. */
const SIDE_SHEETS_SOURCE: SourceFile = {
  path: 'content/sources/m3-side-sheets-overview.yaml',
  data: {
    title: 'Side sheets',
    url: 'https://m3.material.io/components/side-sheets/overview',
    publisher: 'Material Design 3',
    kind: 'Guidelines',
  },
}

/** Drawer with one source to read, named by its id, which the owner has opened. */
const DRAWER_WITH_A_SOURCE: ContentFile = {
  ...DRAWER_FILE,
  frontmatter: {
    ...DRAWER_FILE.frontmatter,
    read: [
      {
        source: 'm3-side-sheets-overview',
        lookFor: 'the two kinds of side sheet',
        lastSeen: '2026-11-24',
        reviewHash: useReviewHash({
          url: 'https://m3.material.io/components/side-sheets/overview',
          lookFor: 'the two kinds of side sheet',
        }),
      },
    ],
  },
}

/** The JSON of a draft variant of Drawer. */
const OVERLAY_DATA = {
  id: 'drawer--overlay',
  entry: 'drawer',
  title: 'Overlay',
  origin: 'original',
  credit: 'Made for this site, November 2026',
  keptBecause: 'The page stays in view but dimmed.',
  prompt: 'Open the details in a drawer from the right that dims the rest.',
  platform: 'web',
  movesByItself: false,
  stillState: 'open',
  status: 'draft',
}

/** A draft variant of Drawer, in its file. */
const OVERLAY_FILE: VariantFile = {
  path: 'variants/drawer/drawer--overlay.json',
  data: OVERLAY_DATA,
}

/**
 * Gives a variant's JSON as the review helper leaves it once the owner has checked the variant: the status, and the
 * hash of the variant as it stands (a fixture has no code of its own).
 *
 * @param data - The variant's JSON.
 * @returns The JSON of the checked variant.
 */
function checkedByTheOwner<Data extends object>(
  data: Data,
): Data & { status: 'checked'; reviewHash: string } {
  return {
    ...data,
    status: 'checked',
    reviewHash: variantReviewHash({ data, code: '' }),
  }
}

/** The JSON of Modal's checked variant. */
const CONFIRM_DATA = checkedByTheOwner({
  id: 'modal--confirm',
  entry: 'modal',
  title: 'Confirmation',
  origin: 'original',
  credit: 'Made for this site, November 2026',
  keptBecause: 'One question, two answers, nothing else on the screen.',
  prompt: 'Ask for the confirmation in a modal dialog with two buttons.',
  platform: 'web',
  movesByItself: false,
  stillState: 'open',
})

/** A checked variant of Modal. */
const CONFIRM_FILE: VariantFile = {
  path: 'variants/modal/modal--confirm.json',
  data: CONFIRM_DATA,
}

test('gives every entry the address Blume gives its file, by title', () => {
  // Arrange
  const input = {
    contentFiles: [...INDEX_FILES, MODAL_FILE, DRAWER_FILE],
    variantFiles: [],
    showDrafts: true,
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
    showDrafts: true,
  }

  // Act
  const drawer = buildCatalog(input).entries[0]

  // Assert
  expect([drawer?.definition, drawer?.file, drawer?.draft]).toEqual([
    'A drawer is a panel anchored to an edge of the screen.',
    'content/atlas/components/drawer.mdx',
    true,
  ])
})

test('leaves pages that are not entries out of the catalog', () => {
  // Arrange
  const input = {
    contentFiles: [...INDEX_FILES, HOME_FILE, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: true,
  }

  // Act
  const catalog = buildCatalog(input)

  // Assert
  expect(catalog.entries.map((entry) => entry.id)).toEqual(['drawer', 'modal'])
})

test('shows only published entries in the production build', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: false,
  })

  // Act
  const titles = shownEntries(catalog).map((entry) => entry.title)

  // Assert
  expect(titles).toEqual(['Modal'])
})

test('shows draft entries in the review build', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: true,
  })

  // Act
  const titles = shownEntries(catalog, 'components').map((entry) => entry.title)

  // Assert
  expect(titles).toEqual(['Drawer', 'Modal'])
})

test('shows no entry of an area that has none', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: true,
  })

  // Act
  const titles = shownEntries(catalog, 'layout').map((entry) => entry.title)

  // Assert
  expect(titles).toEqual([])
})

test('shows a checked variant of a published entry in the production build', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [OVERLAY_FILE, CONFIRM_FILE],
    showDrafts: false,
  })
  const modal = entryTitled(catalog, 'Modal')

  // Act
  const variantIds = modal
    ? shownVariantsOf(catalog, modal).map((variant) => variant.id)
    : []

  // Assert
  expect(variantIds).toEqual(['modal--confirm'])
})

test('hides a draft variant in the production build', () => {
  // Arrange
  const publishedDrawerFile: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: { ...DRAWER_FILE.frontmatter, draft: false },
  }
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, publishedDrawerFile, MODAL_FILE],
    variantFiles: [OVERLAY_FILE],
    showDrafts: false,
  })
  const drawer = entryTitled(catalog, 'Drawer')

  // Act
  const variantIds = drawer
    ? shownVariantsOf(catalog, drawer).map((variant) => variant.id)
    : ['no drawer']

  // Assert
  expect(variantIds).toEqual([])
})

test('hides even a checked variant while its entry is a draft', () => {
  // Arrange
  const checkedOverlayFile: VariantFile = {
    ...OVERLAY_FILE,
    data: checkedByTheOwner(OVERLAY_DATA),
  }
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [checkedOverlayFile],
    showDrafts: false,
  })
  const drawer = entryTitled(catalog, 'Drawer')

  // Act
  const variantIds = drawer
    ? shownVariantsOf(catalog, drawer).map((variant) => variant.id)
    : ['no drawer']

  // Assert
  expect(variantIds).toEqual([])
})

test('shows draft variants in the review build', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [OVERLAY_FILE, CONFIRM_FILE],
    showDrafts: true,
  })
  const drawer = entryTitled(catalog, 'Drawer')

  // Act
  const variantIds = drawer
    ? shownVariantsOf(catalog, drawer).map((variant) => variant.id)
    : []

  // Assert
  expect(variantIds).toEqual(['drawer--overlay'])
})

test('counts an area live with the entries the review build shows', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: true,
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

test('counts only published entries towards a live area in the production build', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: false,
  })

  // Act
  const areas = liveAreas(catalog)

  // Assert
  expect(areas).toEqual([
    {
      id: 'components',
      label: 'Components',
      address: '/atlas/components',
      entryCount: 1,
    },
  ])
})

test('says every area and the Atlas live once each of the twelve areas has an entry the build shows, and no other section', () => {
  // Arrange
  const areaIds = [
    'components',
    'patterns',
    'layout',
    'typography',
    'color',
    'motion',
    'effects',
    'styles',
    'pages',
    'ux',
    'accessibility',
    'systems',
  ] as const
  const entryFiles: ContentFile[] = areaIds.map((area) => ({
    path: `content/atlas/${area}/${area}-sample.mdx`,
    frontmatter: {
      ...MODAL_FILE.frontmatter,
      title: `Sample of ${area}`,
      area,
      notTheSameAs: [{ entry: 'modal', difference: 'is another entry' }],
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
    showDrafts: false,
  })
  const sectionsAndAreas = [
    '/decisions',
    '/atlas',
    '/variants',
    '/systems',
    '/galleries',
    '/exhibitions',
    '/about',
    '/atlas/components',
    '/atlas/patterns',
    '/atlas/layout',
    '/atlas/typography',
    '/atlas/color',
    '/atlas/motion',
    '/atlas/effects',
    '/atlas/styles',
    '/atlas/pages',
    '/atlas/ux',
    '/atlas/accessibility',
    '/atlas/systems',
  ]

  // Act
  const liveAddresses = sectionsAndAreas.filter((address) =>
    isLive(catalog, address),
  )

  // Assert
  expect(liveAddresses).toEqual([
    '/atlas',
    '/atlas/components',
    '/atlas/patterns',
    '/atlas/layout',
    '/atlas/typography',
    '/atlas/color',
    '/atlas/motion',
    '/atlas/effects',
    '/atlas/styles',
    '/atlas/pages',
    '/atlas/ux',
    '/atlas/accessibility',
    '/atlas/systems',
  ])
})

test('says the Atlas and the one area with a published entry live in the production build, and no area whose entries are all drafts', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: false,
  })

  // Act
  const liveness = [
    '/atlas',
    '/atlas/components',
    '/atlas/patterns',
    '/atlas/systems',
  ].map((address) => `${address}: ${isLive(catalog, address)}`)

  // Assert
  expect(liveness).toEqual([
    '/atlas: true',
    '/atlas/components: true',
    '/atlas/patterns: false',
    '/atlas/systems: false',
  ])
})

test('says no section and no area live while every entry is a draft', () => {
  // Arrange
  const draftModalFile: ContentFile = {
    ...MODAL_FILE,
    frontmatter: { ...MODAL_FILE.frontmatter, draft: true },
  }
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, draftModalFile],
    variantFiles: [],
    showDrafts: false,
  })
  const sectionsAndAreas = [
    '/decisions',
    '/atlas',
    '/variants',
    '/systems',
    '/galleries',
    '/exhibitions',
    '/about',
    '/atlas/components',
    '/atlas/patterns',
    '/atlas/layout',
    '/atlas/typography',
    '/atlas/color',
    '/atlas/motion',
    '/atlas/effects',
    '/atlas/styles',
    '/atlas/pages',
    '/atlas/ux',
    '/atlas/accessibility',
    '/atlas/systems',
  ]

  // Act
  const liveAddresses = sectionsAndAreas.filter((address) =>
    isLive(catalog, address),
  )

  // Assert
  expect(liveAddresses).toEqual([])
})

test('takes an address that is neither a section’s nor an area’s for not live: an entry’s page, the home page, a page outside the Atlas', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: true,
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

test('leaves out the Atlas index and every area index while nothing is published', () => {
  // Arrange
  const draftModalFile: ContentFile = {
    ...MODAL_FILE,
    frontmatter: { ...MODAL_FILE.frontmatter, draft: true },
  }
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, draftModalFile],
    variantFiles: [],
    showDrafts: false,
  })

  // Act
  const excludedPages = unpublishedIndexPages(catalog)

  // Assert
  expect(excludedPages).toEqual([
    'atlas/index.{md,mdx}',
    'atlas/components/index.{md,mdx}',
    'atlas/patterns/index.{md,mdx}',
    'atlas/layout/index.{md,mdx}',
    'atlas/typography/index.{md,mdx}',
    'atlas/color/index.{md,mdx}',
    'atlas/motion/index.{md,mdx}',
    'atlas/effects/index.{md,mdx}',
    'atlas/styles/index.{md,mdx}',
    'atlas/pages/index.{md,mdx}',
    'atlas/ux/index.{md,mdx}',
    'atlas/accessibility/index.{md,mdx}',
    'atlas/systems/index.{md,mdx}',
  ])
})

test('keeps the Atlas index and the index of every live area', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: true,
  })

  // Act
  const excludedPages = unpublishedIndexPages(catalog)

  // Assert
  expect(excludedPages).toEqual([
    'atlas/patterns/index.{md,mdx}',
    'atlas/layout/index.{md,mdx}',
    'atlas/typography/index.{md,mdx}',
    'atlas/color/index.{md,mdx}',
    'atlas/motion/index.{md,mdx}',
    'atlas/effects/index.{md,mdx}',
    'atlas/styles/index.{md,mdx}',
    'atlas/pages/index.{md,mdx}',
    'atlas/ux/index.{md,mdx}',
    'atlas/accessibility/index.{md,mdx}',
    'atlas/systems/index.{md,mdx}',
  ])
})

test('links a near entry whose page is in the build', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: true,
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

test('names a near entry without a link while its page is a draft the build leaves out', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: false,
  })
  const modal = entryTitled(catalog, 'Modal')

  // Act
  const near = modal ? nearEntries(catalog, modal) : []

  // Assert
  expect(near).toEqual([
    {
      title: 'Drawer',
      difference: 'is anchored to an edge and can leave the page usable',
      address: null,
    },
  ])
})

test('skips a near entry that the catalog does not hold', () => {
  // Arrange
  const reviewCatalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: true,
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
    showDrafts: true,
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
    showDrafts: true,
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
      showDrafts: true,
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
      showDrafts: true,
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
      showDrafts: true,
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
      showDrafts: true,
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
      showDrafts: true,
    })

  // Assert
  expect(build).toThrow(
    "- content/atlas/components/drawer.mdx, slug: an entry's address comes from its file; remove slug. (DW1203)",
  )
})

test('fails on a missing key, naming the file and the key', () => {
  // Arrange
  const frontmatterWithoutPrompt = Object.fromEntries(
    Object.entries(DRAWER_FILE.frontmatter).filter(([key]) => key !== 'prompt'),
  )
  const fileWithoutPrompt: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: frontmatterWithoutPrompt,
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, fileWithoutPrompt, MODAL_FILE],
      variantFiles: [],
      showDrafts: true,
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/drawer.mdx, prompt: is missing: add it (expected string). (DW1101)',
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
      showDrafts: true,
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
      read: [
        {
          source: 'm3-side-sheets-overview',
          lookFor: 'the two kinds of side sheet',
          author: 'Someone',
        },
      ],
    },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, fileWithUnknownKey, MODAL_FILE],
      sourceFiles: [SIDE_SHEETS_SOURCE],
      variantFiles: [],
      showDrafts: true,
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
      showDrafts: true,
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/drawer.mdx, search.keywords: must be ["side panel","slides","right"], the words derived from otherNames and describedAs. (DW1204)',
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
      showDrafts: true,
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/modal.mdx, title: "Drawer" is also the title of content/atlas/components/drawer.mdx; entry titles are unique. (DW1206)',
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
      showDrafts: true,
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
      showDrafts: true,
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
      showDrafts: true,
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
      keptBecause: 'It stays beside the control that opened it.',
      prompt: 'Show the details in a popover anchored to the button.',
      platform: 'web',
      movesByItself: false,
      stillState: 'open',
      status: 'draft',
    },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
      variantFiles: [orphanFile],
      showDrafts: true,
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
      showDrafts: true,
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
      showDrafts: true,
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
      showDrafts: true,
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
      showDrafts: true,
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
      showDrafts: true,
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

test('shows drafts only when DESIGN_WORLD_SHOW_DRAFTS is 1', () => {
  // Arrange
  const environments = [
    { DESIGN_WORLD_SHOW_DRAFTS: '1' },
    { DESIGN_WORLD_SHOW_DRAFTS: '0' },
    {},
  ]

  // Act
  const results = environments.map(showDraftsFrom)

  // Assert
  expect(results).toEqual([true, false, false])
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

test("an entry gets each source it names whole: the source's own file with what the entry looks for there and the day the owner last saw it", () => {
  // Arrange
  const input = {
    contentFiles: [...INDEX_FILES, DRAWER_WITH_A_SOURCE, MODAL_FILE],
    sourceFiles: [SIDE_SHEETS_SOURCE],
    variantFiles: [],
    showDrafts: true,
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
      lastSeen: '2026-11-24',
    },
  ])
})

test('two entries that name one source share its file, each with what it looks for there', () => {
  // Arrange
  const modalWithTheSource: ContentFile = {
    ...MODAL_FILE,
    frontmatter: {
      ...MODAL_FILE.frontmatter,
      see: [
        {
          source: 'm3-side-sheets-overview',
          lookFor: 'when a modal side sheet is the wrong choice',
        },
      ],
    },
  }

  // Act
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_WITH_A_SOURCE, modalWithTheSource],
    sourceFiles: [SIDE_SHEETS_SOURCE],
    variantFiles: [],
    showDrafts: true,
  })

  // Assert
  expect(
    catalog.entries.map((entry) => [
      entry.id,
      [...entry.read, ...entry.see].map(
        (source) => `${source.url}: ${source.lookFor}`,
      ),
    ]),
  ).toEqual([
    [
      'drawer',
      [
        'https://m3.material.io/components/side-sheets/overview: the two kinds of side sheet',
      ],
    ],
    [
      'modal',
      [
        'https://m3.material.io/components/side-sheets/overview: when a modal side sheet is the wrong choice',
      ],
    ],
  ])
})

test('fails on a use of a source that has no file, naming the file and the key and saying where an id comes from', () => {
  // Arrange
  const input = {
    contentFiles: [...INDEX_FILES, DRAWER_WITH_A_SOURCE, MODAL_FILE],
    sourceFiles: [],
    variantFiles: [],
    showDrafts: true,
  }

  // Act
  const build = () => buildCatalog(input)

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/drawer.mdx, read[0].source: no source "m3-side-sheets-overview" exists: a source id is the name of its file under content/sources/. (DW1502)',
  )
})

test('fails on a source file that is not at content/sources/<id>.yaml: in a folder of its own, with another ending, or with a name that is no id', () => {
  // Arrange
  const misplacedFiles: SourceFile[] = [
    'content/sources/guidelines/m3-side-sheets-overview.yaml',
    'content/sources/m3-side-sheets-overview.yml',
    'content/sources/M3 Side Sheets.yaml',
  ].map((path) => ({ ...SIDE_SHEETS_SOURCE, path }))

  // Act
  const messages = misplacedFiles.map((file) => {
    try {
      buildCatalog({
        contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
        sourceFiles: [file],
        variantFiles: [],
        showDrafts: true,
      })
      return 'no problem'
    } catch (error) {
      return error instanceof CatalogError ? error.message : String(error)
    }
  })

  // Assert
  expect(messages).toEqual([
    [
      'The content has a problem:',
      '- content/sources/guidelines/m3-side-sheets-overview.yaml, (whole file): a source file lives at content/sources/<id>.yaml, its name the source id: lowercase words and numbers joined by single hyphens. (DW1501)',
      'ERRORS.md explains each code under a heading of its own: ERRORS.md#dw1501',
    ].join('\n'),
    [
      'The content has a problem:',
      '- content/sources/m3-side-sheets-overview.yml, (whole file): a source file lives at content/sources/<id>.yaml, its name the source id: lowercase words and numbers joined by single hyphens. (DW1501)',
      'ERRORS.md explains each code under a heading of its own: ERRORS.md#dw1501',
    ].join('\n'),
    [
      'The content has a problem:',
      '- content/sources/M3 Side Sheets.yaml, (whole file): a source file lives at content/sources/<id>.yaml, its name the source id: lowercase words and numbers joined by single hyphens. (DW1501)',
      'ERRORS.md explains each code under a heading of its own: ERRORS.md#dw1501',
    ].join('\n'),
  ])
})

test('fails on a source file that lacks a key or has one of a use, naming the file and the key', () => {
  // Arrange
  const fileOfAUse: SourceFile = {
    path: 'content/sources/m3-side-sheets-overview.yaml',
    data: {
      title: 'Side sheets',
      url: 'https://m3.material.io/components/side-sheets/overview',
      kind: 'Guidelines',
      lookFor: 'the two kinds of side sheet',
    },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
      sourceFiles: [fileOfAUse],
      variantFiles: [],
      showDrafts: true,
    })

  // Assert
  expect(build).toThrow(
    [
      'The content has 2 problems:',
      '- content/sources/m3-side-sheets-overview.yaml, publisher: is missing: add it (expected string). (DW1101)',
      '- content/sources/m3-side-sheets-overview.yaml, lookFor: is not a key this file can have: remove it, or declare it in lib/schemas.ts. (DW1102)',
      'ERRORS.md explains each code under a heading of its own: ERRORS.md#dw1101, ERRORS.md#dw1102',
    ].join('\n'),
  )
})

test('fails on two source files with one address, naming the second file and the first', () => {
  // Arrange
  const sameAddressFile: SourceFile = {
    path: 'content/sources/side-sheets.yaml',
    data: {
      title: 'Side sheets, overview',
      url: 'https://m3.material.io/components/side-sheets/overview',
      publisher: 'Material Design 3',
      kind: 'Guidelines',
    },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
      sourceFiles: [SIDE_SHEETS_SOURCE, sameAddressFile],
      variantFiles: [],
      showDrafts: true,
    })

  // Assert
  expect(build).toThrow(
    '- content/sources/side-sheets.yaml, url: is "https://m3.material.io/components/side-sheets/overview", which content/sources/m3-side-sheets-overview.yaml has too: one source has one file. (DW1503)',
  )
})

test('reads a source file as YAML', () => {
  // Arrange
  const text = [
    'title: Side sheets',
    'url: https://m3.material.io/components/side-sheets/overview',
    'publisher: Material Design 3',
    'kind: Guidelines',
    '',
  ].join('\n')

  // Act
  const file = parseSourceFile(
    'content/sources/m3-side-sheets-overview.yaml',
    text,
  )

  // Assert
  expect(file).toEqual({
    path: 'content/sources/m3-side-sheets-overview.yaml',
    data: {
      title: 'Side sheets',
      url: 'https://m3.material.io/components/side-sheets/overview',
      publisher: 'Material Design 3',
      kind: 'Guidelines',
    },
  })
})

test('fails on a source file that is not YAML, naming the file', () => {
  // Arrange
  const text = 'title: "Side sheets\nurl: https://m3.material.io\n'

  // Act
  const read = () =>
    parseSourceFile('content/sources/m3-side-sheets-overview.yaml', text)

  // Assert
  expect(read).toThrow(
    '- content/sources/m3-side-sheets-overview.yaml, (whole file): is not valid YAML:',
  )
  expect(read).toThrow('(DW1004)')
})

test('reads the source files of content/sources beside the pages, and takes no source file for a page', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-sources-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'content/sources'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'content/index.mdx'),
    '---\ntitle: Design World\n---\n',
  )
  writeFileSync(
    join(projectRoot, 'content/sources/mdn-dialog-element.yaml'),
    'title: The Dialog element\nurl: https://developer.mozilla.org/en-US/docs/Web/HTML/Element/dialog\npublisher: MDN\nkind: Reference\n',
  )

  // Act
  const files = readCatalogFiles(projectRoot)

  // Assert
  expect(files).toEqual({
    contentFiles: [
      { path: 'content/index.mdx', frontmatter: { title: 'Design World' } },
    ],
    sourceFiles: [
      {
        path: 'content/sources/mdn-dialog-element.yaml',
        data: {
          title: 'The Dialog element',
          url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Element/dialog',
          publisher: 'MDN',
          kind: 'Reference',
        },
      },
    ],
    variantFiles: [],
    checkedVariantsFile: { path: 'content/checked-variants.json', data: [] },
  })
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
      showDrafts: true,
    })

  // Assert
  expect(build).toThrow(
    '- variants/drawer/drawer--overlay.json, (whole file): is ["drawer--overlay"]: Invalid input: expected object, received array (DW1103)',
  )
})

test('reads no files from a folder without content or variants, rather than failing', () => {
  // Arrange
  const folderWithoutContent = fileURLToPath(new URL('.', import.meta.url))

  // Act
  const files = readCatalogFiles(folderWithoutContent)

  // Assert
  expect(files).toEqual({
    checkedVariantsFile: { path: 'content/checked-variants.json', data: [] },
    contentFiles: [],
    sourceFiles: [],
    variantFiles: [],
  })
})

/** The JSON of a draft variant of Drawer that pushes the list. */
const PUSH_DATA = {
  ...OVERLAY_DATA,
  id: 'drawer--push',
  title: 'Push',
  keptBecause: 'The list stays readable and usable while one row is edited.',
  prompt: 'Open the details in a drawer that pushes the list narrower.',
}

/** A draft variant of Drawer that pushes the list, in its file. */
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
  prompt: 'Show the details in a panel that is part of the layout.',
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
    showDrafts: true,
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
    showDrafts: true,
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
      showDrafts: true,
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
    showDrafts: true,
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
      showDrafts: false,
    })

  // Assert
  expect(build).toThrow(
    [
      'The content has a problem:',
      '- content/atlas/components/index.mdx, (whole file): is missing, and the site links to it because its folder holds an entry: copy the index page of another area. (DW1401)',
    ].join('\n'),
  )
})

test('fails on an index page that is a draft, which a published entry would leave without its index', () => {
  // Arrange
  const pages: ContentFile[] = [
    {
      path: 'content/atlas/index.mdx',
      frontmatter: { title: 'Atlas', draft: true },
    },
    {
      path: 'content/atlas/components/index.md',
      frontmatter: { title: 'Components' },
    },
  ]

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...pages, DRAWER_FILE, MODAL_FILE],
      variantFiles: [],
      showDrafts: false,
    })

  // Assert
  expect(build).toThrow(
    [
      'The content has a problem:',
      '- content/atlas/index.mdx, draft: is not for an index page: a build that shows none of its entries leaves the page out by itself. (DW1402)',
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
    showDrafts: false,
  })

  // Assert
  expect(catalog.entries).toEqual([])
})

test('refuses an entry that does not say whether it is a draft, which Blume would publish', () => {
  // Arrange
  const { draft: _left, ...frontmatterWithoutDraft } = DRAWER_FILE.frontmatter
  const fileWithoutDraft: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: frontmatterWithoutDraft,
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, fileWithoutDraft, MODAL_FILE],
      variantFiles: [],
      showDrafts: false,
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/drawer.mdx, draft: does not say whether the entry is published: write `draft: true`. Only the owner publishes an entry, by writing `draft: false`. (DW1101)',
  )
})

test('refuses an entry that writes the same check twice, naming the file and the key of the second, which the copied Prompt would say twice', () => {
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
      showDrafts: false,
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/drawer.mdx, checks[3]: repeats the check "Escape closes the drawer.": write each check once. (DW1104)',
  )
})

test('refuses a source last seen on a day that has not come, quoting the day and naming the file and the key', () => {
  // Arrange
  const fileSeenInTheFuture: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: {
      ...DRAWER_FILE.frontmatter,
      read: [
        {
          source: 'm3-side-sheets-overview',
          lookFor: 'the two kinds of side sheet',
          lastSeen: '2999-01-01',
          reviewHash: useReviewHash({
            url: 'https://m3.material.io/components/side-sheets/overview',
            lookFor: 'the two kinds of side sheet',
          }),
        },
      ],
    },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, fileSeenInTheFuture, MODAL_FILE],
      sourceFiles: [SIDE_SHEETS_SOURCE],
      variantFiles: [],
      showDrafts: false,
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/drawer.mdx, read[0].lastSeen: is "2999-01-01", a day later than tomorrow (UTC): write the day the source was last opened. (DW1105)',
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
      showDrafts: true,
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
      showDrafts: true,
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
      showDrafts: true,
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
      showDrafts: true,
    })

  // Assert
  expect(build).toThrow(
    '- variants/drawer/drawer--overlay.json, chosen: is set, but the variant\'s origin is "original": only a variant from a trial says whether it was chosen. Remove chosen. (DW1107)',
  )
})

test('lists every variant the review build shows, entry by entry, with its entry', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [PUSH_FILE, CONFIRM_FILE, OVERLAY_FILE],
    showDrafts: true,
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

test('lists only the checked variants of published entries in the production build', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [PUSH_FILE, CONFIRM_FILE, OVERLAY_FILE],
    showDrafts: false,
  })

  // Act
  const shown = shownVariants(catalog).map(({ variant }) => variant.id)

  // Assert
  expect(shown).toEqual(['modal--confirm'])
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
    showDrafts: true,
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

test('loads nothing for a production build with the draft variable set: it would ship the specimens of drafts', () => {
  // Arrange
  const argv = ['node', '/project/node_modules/blume/bin/blume.mjs', 'build']

  // Act
  const load = () =>
    loadCatalog({ environment: { DESIGN_WORLD_SHOW_DRAFTS: '1' }, argv })

  // Assert
  expect(load).toThrow(
    'DESIGN_WORLD_SHOW_DRAFTS=1 is set, but this command leaves draft pages out',
  )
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
    '---\ntitle: Design World\ndraft: false\n---\n',
  )
  writeFileSync(
    join(projectRoot, 'content/atlas/index.mdx'),
    '---\ntitle: Atlas\ndraft: false\n---\n',
  )
  const blume = '/project/node_modules/blume/bin/blume.mjs'
  const build = ['node', blume, 'build']
  const dev = ['node', blume, 'dev']

  // Act
  const firstOfBuild = loadCatalog({
    projectRoot,
    argv: build,
    environment: {},
  })
  const secondOfBuild = loadCatalog({
    projectRoot,
    argv: build,
    environment: {},
  })
  const drafts = { DESIGN_WORLD_SHOW_DRAFTS: '1' }
  const firstOfDev = loadCatalog({
    projectRoot,
    argv: dev,
    environment: drafts,
  })
  const secondOfDev = loadCatalog({
    projectRoot,
    argv: dev,
    environment: drafts,
  })

  // Assert
  expect([
    secondOfBuild === firstOfBuild,
    secondOfDev === firstOfDev,
    firstOfBuild.showDrafts,
    firstOfDev.showDrafts,
  ]).toEqual([true, false, false, true])
})

test('a page in the Atlas that says neither type: term nor draft fails every command: Blume would publish it as it is', () => {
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
    {
      path: 'content/atlas/toast.mdx',
      frontmatter: { title: 'Toast', draft: true },
    },
  ]

  // Act
  const build = (): Catalog =>
    buildCatalog({ contentFiles, variantFiles: [], showDrafts: false })

  // Assert
  expect(build).toThrow(
    'content/atlas/components/toast.mdx, type: is missing: a page in the Atlas is an entry',
  )
  expect(build).toThrow(
    '- content/atlas/toast.mdx, type: is missing: a page in the Atlas is an entry, and only type: term has its keys checked. Without it the page would be published as it is. (DW1403)',
  )
})

test('a page outside the Atlas, and an index of no area, say whether they are drafts', () => {
  // Arrange
  const contentFiles: ContentFile[] = [
    { path: 'content/index.mdx', frontmatter: { title: 'Design World' } },
    { path: 'content/about.mdx', frontmatter: { title: 'About' } },
    { path: 'content/showroom/index.md', frontmatter: { title: 'Showroom' } },
  ]

  // Act
  const build = (): Catalog =>
    buildCatalog({ contentFiles, variantFiles: [], showDrafts: false })

  // Assert
  expect(build).toThrow(
    '- content/about.mdx, draft: is missing: write draft: true. A page that does not say so is published. (DW1404)',
  )
  expect(build).toThrow('content/showroom/index.md, draft: is missing')
})

test('a page outside the Atlas that says whether it is a draft is taken, and so is every index page', () => {
  // Arrange
  const contentFiles: ContentFile[] = [
    { path: 'content/index.mdx', frontmatter: { title: 'Design World' } },
    { path: 'content/atlas/index.mdx', frontmatter: { title: 'Atlas' } },
    {
      path: 'content/atlas/layout/index.mdx',
      frontmatter: { title: 'Layout' },
    },
    { path: 'content/about.mdx', frontmatter: { title: 'About', draft: true } },
    {
      path: 'content/imprint.md',
      frontmatter: { title: 'Imprint', draft: false },
    },
  ]

  // Act
  const catalog = buildCatalog({
    contentFiles,
    variantFiles: [],
    showDrafts: false,
  })

  // Assert
  expect(catalog.entries).toEqual([])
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
  const build = (): Catalog =>
    buildCatalog({ contentFiles, variantFiles: [], showDrafts: false })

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

/** The files of four sources a decision names, beside Material Design 3's page on side sheets. */
const DECISION_SOURCES: SourceFile[] = [
  {
    path: 'content/sources/fluent2-drawer-usage.yaml',
    data: {
      title: 'React Drawer',
      url: 'https://fluent2.microsoft.design/components/web/react/core/drawer/usage',
      publisher: 'Microsoft Fluent 2',
      kind: 'Guidelines',
    },
  },
  {
    path: 'content/sources/m3-side-sheets-guidelines.yaml',
    data: {
      title: 'Side sheets',
      url: 'https://m3.material.io/components/side-sheets/guidelines',
      publisher: 'Material Design 3',
      kind: 'Guidelines',
    },
  },
  {
    path: 'content/sources/atlassian-drawer-usage.yaml',
    data: {
      title: 'Drawer',
      url: 'https://atlassian.design/components/drawer/usage',
      publisher: 'Atlassian Design System',
      kind: 'Guidelines',
    },
  },
  {
    path: 'content/sources/mdn-inert.yaml',
    data: {
      title: 'inert',
      url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inert',
      publisher: 'MDN',
      kind: 'Reference',
    },
  },
]

/** A draft decision as its file reads: it compares two variants of Drawer on one question. */
const DECISION_FILE: ContentFile = {
  path: 'content/decisions/drawer-over-or-beside.mdx',
  frontmatter: {
    title: 'A drawer over the page or beside it?',
    description:
      'An overlay drawer takes the page away while it is open and a push drawer leaves it in use.',
    type: 'decision',
    draft: true,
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
        source: 'fluent2-drawer-usage',
        lookFor: 'when to use an inline drawer',
      },
      {
        source: 'm3-side-sheets-guidelines',
        lookFor: 'what the body area does',
      },
      {
        source: 'atlassian-drawer-usage',
        lookFor: 'the section on covered UI',
      },
      { source: 'mdn-inert', lookFor: 'what inert takes away' },
    ],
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
    sourceFiles: DECISION_SOURCES,
    variantFiles: [OVERLAY_FILE, PUSH_FILE],
    showDrafts: true,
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
      draft: true,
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
    showDrafts: true,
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
      sourceFiles: DECISION_SOURCES,
      variantFiles: [OVERLAY_FILE, PUSH_FILE],
      showDrafts: true,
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
      sourceFiles: DECISION_SOURCES,
      variantFiles: [OVERLAY_FILE, PUSH_FILE],
      showDrafts: true,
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
      showDrafts: true,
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
    sourceFiles: DECISION_SOURCES,
    variantFiles: [OVERLAY_FILE],
    showDrafts: true,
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
      sourceFiles: DECISION_SOURCES,
      variantFiles: [OVERLAY_FILE, PUSH_FILE],
      showDrafts: true,
    })

  // Assert
  expect(build).toThrow(
    '- content/decisions/drawer-over-or-beside.mdx, variants[1].id: is "drawer--overlay" again: a decision compares each variant once. (DW1603)',
  )
})

test('fails on a published decision that compares a draft variant, naming the decision and the variant', () => {
  // Arrange
  const publishedDecision: ContentFile = {
    ...DECISION_FILE,
    frontmatter: { ...DECISION_FILE.frontmatter, draft: false },
  }
  const publishedDrawer: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: { ...DRAWER_FILE.frontmatter, draft: false },
  }
  const checkedOverlay: VariantFile = {
    ...OVERLAY_FILE,
    data: checkedByTheOwner(OVERLAY_DATA),
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [
        ...INDEX_FILES,
        publishedDrawer,
        MODAL_FILE,
        publishedDecision,
      ],
      sourceFiles: DECISION_SOURCES,
      variantFiles: [checkedOverlay, PUSH_FILE],
      showDrafts: false,
    })

  // Assert
  expect(build).toThrow(
    [
      'The content has a problem:',
      '- content/decisions/drawer-over-or-beside.mdx, draft: is false, but its variant "drawer--push" is a draft: a decision is published only once the owner has checked every variant it compares. (DW1604)',
      'ERRORS.md explains each code under a heading of its own: ERRORS.md#dw1604',
    ].join('\n'),
  )
})

test('fails on a published decision that compares a checked variant of a draft entry, naming the decision, the variant and the entry', () => {
  // Arrange
  const publishedDecision: ContentFile = {
    ...DECISION_FILE,
    frontmatter: { ...DECISION_FILE.frontmatter, draft: false },
  }
  const checkedOverlay: VariantFile = {
    ...OVERLAY_FILE,
    data: checkedByTheOwner(OVERLAY_DATA),
  }
  const checkedPush: VariantFile = {
    ...PUSH_FILE,
    data: checkedByTheOwner(PUSH_DATA),
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [
        ...INDEX_FILES,
        DRAWER_FILE,
        MODAL_FILE,
        publishedDecision,
      ],
      sourceFiles: DECISION_SOURCES,
      variantFiles: [checkedOverlay, checkedPush],
      showDrafts: false,
    })

  // Assert
  expect(build).toThrow(
    [
      'The content has 2 problems:',
      '- content/decisions/drawer-over-or-beside.mdx, draft: is false, but its variant "drawer--overlay" belongs to the entry "drawer", which is a draft: a decision is published only once every variant it compares is. (DW1604)',
      '- content/decisions/drawer-over-or-beside.mdx, draft: is false, but its variant "drawer--push" belongs to the entry "drawer", which is a draft: a decision is published only once every variant it compares is. (DW1604)',
      'ERRORS.md explains each code under a heading of its own: ERRORS.md#dw1604',
    ].join('\n'),
  )
})

test('takes a published decision whose variants are all checked and of a published entry', () => {
  // Arrange
  const publishedDecision: ContentFile = {
    ...DECISION_FILE,
    frontmatter: { ...DECISION_FILE.frontmatter, draft: false },
  }
  const publishedDrawer: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: { ...DRAWER_FILE.frontmatter, draft: false },
  }
  const checkedOverlay: VariantFile = {
    ...OVERLAY_FILE,
    data: checkedByTheOwner(OVERLAY_DATA),
  }
  const checkedPush: VariantFile = {
    ...PUSH_FILE,
    data: checkedByTheOwner(PUSH_DATA),
  }

  // Act
  const catalog = buildCatalog({
    contentFiles: [
      ...INDEX_FILES,
      publishedDrawer,
      MODAL_FILE,
      publishedDecision,
    ],
    sourceFiles: DECISION_SOURCES,
    variantFiles: [checkedOverlay, checkedPush],
    showDrafts: false,
  })

  // Assert
  expect(catalog.decisions.map(({ id, draft }) => [id, draft])).toEqual([
    ['drawer-over-or-beside', false],
  ])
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
      sourceFiles: DECISION_SOURCES,
      variantFiles: [OVERLAY_FILE, PUSH_FILE],
      showDrafts: true,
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
    showDrafts: true,
  })

  // Act
  const found = ['drawer', 'modal', 'popover'].map(
    (id) => entryById(catalog, id)?.title,
  )

  // Assert
  expect(found).toEqual(['Drawer', 'Modal', undefined])
})

test('finds the entries a name leads to: a title or one of the other names, whatever the case of its letters and the spaces around it', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: true,
  })

  // Act
  const found = ['Drawer', ' side panel ', 'DIALOG', 'sheet'].map((name) =>
    entriesNamed(catalog, name).map(({ id }) => id),
  )

  // Assert
  expect(found).toEqual([['drawer'], ['drawer'], ['modal'], []])
})

test('a name leads to no entry this build leaves out: a draft has no page to lead to in production', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: false,
  })

  // Act
  const found = ['side panel', 'dialog'].map((name) =>
    entriesNamed(catalog, name).map(({ id }) => id),
  )

  // Assert
  expect(found).toEqual([[], ['modal']])
})

test('lists what leads to an entry: the entries that name it as a near entry and the decisions that compare one of its variants', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE, DECISION_FILE],
    sourceFiles: DECISION_SOURCES,
    variantFiles: [OVERLAY_FILE, PUSH_FILE, CONFIRM_FILE],
    showDrafts: true,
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

test('what leads to an entry holds nothing this build leaves out: a draft entry and a draft decision lead nowhere in production', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE, DECISION_FILE],
    sourceFiles: DECISION_SOURCES,
    variantFiles: [OVERLAY_FILE, PUSH_FILE, CONFIRM_FILE],
    showDrafts: false,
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
    { entry: 'drawer', namedAsNearBy: ['modal'], comparedIn: [] },
    { entry: 'modal', namedAsNearBy: [], comparedIn: [] },
  ])
})

test('fails on a checked variant that the list of checked variants does not hold, saying where to add its id', () => {
  // Arrange
  const input = {
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [CONFIRM_FILE],
    checkedVariantsFile: { path: 'content/checked-variants.json', data: [] },
    showDrafts: false,
  }

  // Act
  const build = () => buildCatalog(input)

  // Assert
  expect(build).toThrow(
    '- variants/modal/modal--confirm.json, status: is "checked", but content/checked-variants.json does not hold "modal--confirm": add the id there, so that it is kept from now on. (DW1306)',
  )
})

test('refuses to rename a variant that was checked: once its id is in the list of checked variants, a build without a variant of that id fails, naming the id', () => {
  // Arrange
  // The variant under its new name, a draft again: a draft carries no hash of a review
  const { reviewHash: hashOfTheReview, ...confirmData } = CONFIRM_DATA
  const renamedFile: VariantFile = {
    path: 'variants/modal/modal--ask.json',
    data: { ...confirmData, id: 'modal--ask', status: 'draft' },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
      variantFiles: [renamedFile],
      checkedVariantsFile: {
        path: 'content/checked-variants.json',
        data: ['modal--confirm'],
      },
      showDrafts: true,
    })

  // Assert
  expect(build).toThrow(
    [
      'The content has a problem:',
      '- content/checked-variants.json, [0]: is "modal--confirm", and no variant has that id any more: a variant\'s id never changes once it is checked. Give the variant its id back, or take the id off this list where the variant is withdrawn for good. (DW1307)',
      'ERRORS.md explains each code under a heading of its own: ERRORS.md#dw1307',
    ].join('\n'),
  )
})

test('takes a checked variant whose id the list holds, and a variant on the list that is a draft again', () => {
  // Arrange
  const draftAgainFile: VariantFile = {
    ...OVERLAY_FILE,
    data: { ...OVERLAY_DATA, status: 'draft' },
  }

  // Act
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
    variantFiles: [CONFIRM_FILE, draftAgainFile],
    checkedVariantsFile: {
      path: 'content/checked-variants.json',
      data: ['drawer--overlay', 'modal--confirm'],
    },
    showDrafts: true,
  })

  // Assert
  expect(catalog.variants.map(({ id, status }) => [id, status])).toEqual([
    ['drawer--overlay', 'draft'],
    ['modal--confirm', 'checked'],
  ])
})

test('fails on a list of checked variants that is no list of variant ids, naming the place and quoting the value', () => {
  // Arrange
  const lists = [['modal--confirm', 'Modal, confirmation'], { modal: true }]

  // Act
  const messages = lists.map((data) => {
    try {
      buildCatalog({
        contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE],
        variantFiles: [CONFIRM_FILE],
        checkedVariantsFile: { path: 'content/checked-variants.json', data },
        showDrafts: true,
      })
      return 'no problem'
    } catch (error) {
      return error instanceof CatalogError ? error.message : String(error)
    }
  })

  // Assert
  expect(messages).toEqual([
    [
      'The content has a problem:',
      '- content/checked-variants.json, [1]: is "Modal, confirmation": A variant id is the entry id, two hyphens and a slug of lowercase words joined by single hyphens. (DW1103)',
      'ERRORS.md explains each code under a heading of its own: ERRORS.md#dw1103',
    ].join('\n'),
    [
      'The content has a problem:',
      '- content/checked-variants.json, (whole file): is {"modal":true}: Invalid input: expected array, received object (DW1103)',
      'ERRORS.md explains each code under a heading of its own: ERRORS.md#dw1103',
    ].join('\n'),
  ])
})

test('reads the list of checked variants as JSON, and fails on one that is not, naming the file', () => {
  // Arrange
  const texts = ['["modal--confirm"]\n', '[modal--confirm]']

  // Act
  const results = texts.map((text) => {
    try {
      return parseCheckedVariantsFile('content/checked-variants.json', text)
    } catch (error) {
      return error instanceof CatalogError
        ? error.message.split('\n')[1]?.replace(/JSON:.*\(/u, 'JSON: … (')
        : String(error)
    }
  })

  // Assert
  expect(results).toEqual([
    { path: 'content/checked-variants.json', data: ['modal--confirm'] },
    '- content/checked-variants.json, (whole file): is not valid JSON: … (DW1005)',
  ])
})

test('reads the list of checked variants from content/checked-variants.json, and judges the files on disk by it', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-checked-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'content'))
  writeFileSync(
    join(projectRoot, 'content/index.mdx'),
    '---\ntitle: Design World\n---\n',
  )
  writeFileSync(
    join(projectRoot, 'content/checked-variants.json'),
    '["modal--confirm"]\n',
  )

  // Act
  const files = readCatalogFiles(projectRoot)
  const build = () => buildCatalog({ ...files, showDrafts: false })

  // Assert
  expect(files.checkedVariantsFile).toEqual({
    path: 'content/checked-variants.json',
    data: ['modal--confirm'],
  })
  expect(build).toThrow(
    '- content/checked-variants.json, [0]: is "modal--confirm", and no variant has that id any more',
  )
})

test('lists the decisions a build shows: every one in the review build, and none that is a draft in the production build', () => {
  // Arrange
  const files = {
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE, DECISION_FILE],
    sourceFiles: DECISION_SOURCES,
    variantFiles: [OVERLAY_FILE, PUSH_FILE],
  }

  // Act
  const shown = [true, false].map((showDrafts) =>
    shownDecisions(buildCatalog({ ...files, showDrafts })).map(
      (decision) => decision.id,
    ),
  )

  // Assert
  expect(shown).toEqual([['drawer-over-or-beside'], []])
})

test('finds a decision by its page address, with or without a trailing slash or a query, and none at another address', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, MODAL_FILE, DECISION_FILE],
    sourceFiles: DECISION_SOURCES,
    variantFiles: [OVERLAY_FILE, PUSH_FILE],
    showDrafts: true,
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
    sourceFiles: DECISION_SOURCES,
    variantFiles: [OVERLAY_FILE, PUSH_FILE],
    showDrafts: true,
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
    sourceFiles: DECISION_SOURCES,
    variantFiles: [PUSH_FILE, OVERLAY_FILE],
    showDrafts: true,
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
      sourceFiles: DECISION_SOURCES,
      variantFiles: [OVERLAY_FILE, PUSH_FILE],
      showDrafts: true,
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

test('the day of a review counts for what the owner looked at: a use whose address or what to look for changed since has no day and waits again, and one that still matches keeps its day', () => {
  // Arrange
  const reviewHash = useReviewHash({
    url: 'https://m3.material.io/components/side-sheets/overview',
    lookFor: 'the two kinds of side sheet',
  })
  const drawer: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: {
      ...DRAWER_FILE.frontmatter,
      read: [
        {
          source: 'm3-side-sheets-overview',
          lookFor: 'the two kinds of side sheet',
          lastSeen: '2026-11-24',
          reviewHash,
        },
        {
          source: 'm3-side-sheets-overview',
          lookFor: 'when a side sheet is modal',
          lastSeen: '2026-11-24',
          reviewHash,
        },
      ],
    },
  }
  const movedSource: SourceFile = {
    ...SIDE_SHEETS_SOURCE,
    data: {
      title: 'Side sheets',
      url: 'https://m3.material.io/components/side-sheets/guidelines',
      publisher: 'Material Design 3',
      kind: 'Guidelines',
    },
  }

  // Act
  const states = [SIDE_SHEETS_SOURCE, movedSource].map((sourceFile) =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, drawer, MODAL_FILE],
      sourceFiles: [sourceFile],
      variantFiles: [],
      showDrafts: true,
    })
      .entries.find(({ id }) => id === 'drawer')
      ?.read.map((source) => [source.lastSeen, source.changedSinceReview]),
  )

  // Assert
  expect(states).toEqual([
    [
      ['2026-11-24', undefined],
      [undefined, true],
    ],
    [
      [undefined, true],
      [undefined, true],
    ],
  ])
})

test('a checked variant whose own text or code changed since its review is a draft again, whatever its file says: production shows it only as it was reviewed, and a new place among the variants changes nothing', () => {
  // Arrange
  const publishedDrawer: ContentFile = {
    ...DRAWER_FILE,
    frontmatter: { ...DRAWER_FILE.frontmatter, draft: false },
  }
  const reviewedCode = 'export default function Overlay() {\n  return null\n}\n'
  const reviewed = {
    ...OVERLAY_DATA,
    status: 'checked',
    reviewHash: variantReviewHash({ data: OVERLAY_DATA, code: reviewedCode }),
  }
  const variantFiles: VariantFile[] = [
    { ...OVERLAY_FILE, data: reviewed, ownCode: reviewedCode },
    {
      ...OVERLAY_FILE,
      data: reviewed,
      ownCode: `${reviewedCode}// one line more\n`,
    },
    {
      ...OVERLAY_FILE,
      data: { ...reviewed, prompt: 'Open the details over the page.' },
      ownCode: reviewedCode,
    },
    {
      ...OVERLAY_FILE,
      data: { ...reviewed, position: 2 },
      ownCode: reviewedCode,
    },
  ]

  // Act
  const catalogs = variantFiles.map((variantFile) =>
    buildCatalog({
      contentFiles: [...INDEX_FILES, publishedDrawer, MODAL_FILE],
      variantFiles: [variantFile],
      showDrafts: false,
    }),
  )
  const states = catalogs.map((catalog) => [
    shownVariants(catalog).map(({ variant }) => variant.id),
    catalog.variants[0]?.status,
    catalog.variants[0]?.changedSinceReview,
  ])

  // Assert
  expect(states).toEqual([
    [['drawer--overlay'], 'checked', undefined],
    [[], 'draft', true],
    [[], 'draft', true],
    [['drawer--overlay'], 'checked', undefined],
  ])
})

test('a change to the shell a family of specimens shares changes no variant’s hash: the catalog reads the variant’s own file of specimens/ and nothing it imports', () => {
  // Arrange
  const projectRoot = mkdtempSync(join(tmpdir(), 'design-world-own-code-'))
  onTestFinished(() => {
    rmSync(projectRoot, { recursive: true })
  })
  mkdirSync(join(projectRoot, 'content'))
  mkdirSync(join(projectRoot, 'variants/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'specimens/drawer'), { recursive: true })
  mkdirSync(join(projectRoot, 'specimens/shared'), { recursive: true })
  writeFileSync(
    join(projectRoot, 'content/index.mdx'),
    '---\ntitle: Design World\n---\n',
  )
  writeFileSync(
    join(projectRoot, 'variants/drawer/drawer--overlay.json'),
    JSON.stringify(OVERLAY_DATA),
  )
  writeFileSync(
    join(projectRoot, 'specimens/drawer/Overlay.tsx'),
    "import { AppScreen } from '../shared/AppScreen.tsx'\nimport { Panel } from './PanelParts.tsx'\n",
  )
  writeFileSync(
    join(projectRoot, 'specimens/drawer/PanelParts.tsx'),
    'export const Panel = () => null\n',
  )
  writeFileSync(
    join(projectRoot, 'specimens/shared/AppScreen.tsx'),
    'export const AppScreen = () => null\n',
  )
  const hashNow = (): string => {
    const [overlay] = readCatalogFiles(projectRoot).variantFiles
    return overlay === undefined ? 'no variant' : variantFileReviewHash(overlay)
  }
  const reviewed = hashNow()

  // Act
  writeFileSync(
    join(projectRoot, 'specimens/shared/AppScreen.tsx'),
    'export const AppScreen = () => "a wider sidebar"\n',
  )
  writeFileSync(
    join(projectRoot, 'specimens/drawer/PanelParts.tsx'),
    'export const Panel = () => "a taller head"\n',
  )
  const afterTheShellsChanged = hashNow()
  writeFileSync(
    join(projectRoot, 'specimens/drawer/Overlay.tsx'),
    "import { AppScreen } from '../shared/AppScreen.tsx'\n",
  )
  const afterItsOwnFileChanged = hashNow()

  // Assert
  expect([
    afterTheShellsChanged === reviewed,
    afterItsOwnFileChanged === reviewed,
  ]).toEqual([true, false])
})

test('every variant on disk has code of its own for a review to vouch for: the catalog reads the file its specimen runs from', () => {
  // Arrange
  const projectRoot = fileURLToPath(new URL('..', import.meta.url))

  // Act
  const variantsWithoutOwnCode = readCatalogFiles(projectRoot)
    .variantFiles.filter(({ ownCode }) => typeof ownCode !== 'string')
    .map(({ path }) => path)

  // Assert
  expect(variantsWithoutOwnCode).toEqual([])
})
