import { fileURLToPath } from 'node:url'

import { expect, test } from 'vitest'

import {
  absoluteAddress,
  areaAddress,
  buildCatalog,
  CatalogError,
  entryAddress,
  entryAtAddress,
  entryOnVariantAddress,
  entryTitled,
  liveAreas,
  liveSectionPaths,
  markdownCopyAddress,
  nearEntries,
  parseVariantFile,
  readCatalogFiles,
  readFrontmatter,
  showDraftsFrom,
  shownEntries,
  shownVariantsOf,
  specimenAddress,
  unpublishedIndexPages,
} from './catalog.ts'
import type { Catalog, ContentFile, VariantFile } from './catalog.ts'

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
    describedAs: ['panel that slides in from the right'],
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
    area: 'components',
    otherNames: ['dialog'],
    describedAs: ['popup that blocks the page'],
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

/** The home page: a page of the site, but no entry. */
const HOME_FILE: ContentFile = {
  path: 'content/index.mdx',
  frontmatter: { title: 'Design World', description: 'The home page.' },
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

/** A checked variant of Modal. */
const CONFIRM_FILE: VariantFile = {
  path: 'variants/modal/modal--confirm.json',
  data: {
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
    status: 'checked',
  },
}

test('gives every entry the address Blume gives its file, by title', () => {
  // Arrange
  const input = {
    contentFiles: [MODAL_FILE, DRAWER_FILE],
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
    contentFiles: [DRAWER_FILE, MODAL_FILE],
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
    contentFiles: [HOME_FILE, DRAWER_FILE, MODAL_FILE],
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
    contentFiles: [DRAWER_FILE, MODAL_FILE],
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
    contentFiles: [DRAWER_FILE, MODAL_FILE],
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
    contentFiles: [DRAWER_FILE, MODAL_FILE],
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
    contentFiles: [DRAWER_FILE, MODAL_FILE],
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
    contentFiles: [publishedDrawerFile, MODAL_FILE],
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
    data: { ...OVERLAY_DATA, status: 'checked' },
  }
  const catalog = buildCatalog({
    contentFiles: [DRAWER_FILE, MODAL_FILE],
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
    contentFiles: [DRAWER_FILE, MODAL_FILE],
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
    contentFiles: [DRAWER_FILE, MODAL_FILE],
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
    contentFiles: [DRAWER_FILE, MODAL_FILE],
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

test('makes the Atlas a live section once one of its entries is published', () => {
  // Arrange
  const catalog = buildCatalog({
    contentFiles: [DRAWER_FILE, MODAL_FILE],
    variantFiles: [],
    showDrafts: false,
  })

  // Act
  const livePaths = liveSectionPaths(catalog)

  // Assert
  expect([...livePaths]).toEqual(['/atlas'])
})

test('leaves every section unlinked while every entry is a draft', () => {
  // Arrange
  const draftModalFile: ContentFile = {
    ...MODAL_FILE,
    frontmatter: { ...MODAL_FILE.frontmatter, draft: true },
  }
  const catalog = buildCatalog({
    contentFiles: [DRAWER_FILE, draftModalFile],
    variantFiles: [],
    showDrafts: false,
  })

  // Act
  const livePaths = liveSectionPaths(catalog)

  // Assert
  expect([...livePaths]).toEqual([])
})

test('leaves out the Atlas index and every area index while nothing is published', () => {
  // Arrange
  const draftModalFile: ContentFile = {
    ...MODAL_FILE,
    frontmatter: { ...MODAL_FILE.frontmatter, draft: true },
  }
  const catalog = buildCatalog({
    contentFiles: [DRAWER_FILE, draftModalFile],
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
    contentFiles: [DRAWER_FILE, MODAL_FILE],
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
    contentFiles: [DRAWER_FILE, MODAL_FILE],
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
    contentFiles: [DRAWER_FILE, MODAL_FILE],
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
    contentFiles: [DRAWER_FILE, MODAL_FILE],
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
    contentFiles: [DRAWER_FILE, MODAL_FILE],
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
    contentFiles: [DRAWER_FILE, MODAL_FILE],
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
      contentFiles: [misplacedFile, MODAL_FILE],
      variantFiles: [],
      showDrafts: true,
    })

  // Assert
  expect(build).toThrow(
    '- content/drawer.mdx, type: a page with type: term lives at content/atlas/<area>/<entry-id>.mdx, its file name the entry id.',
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
      contentFiles: [misplacedFile, MODAL_FILE],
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
      contentFiles: [indexFile, MODAL_FILE],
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
      contentFiles: [disagreeingFile, MODAL_FILE],
      variantFiles: [],
      showDrafts: true,
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/drawer.mdx, area: is "layout", but the file is in the "components" folder.',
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
      contentFiles: [sluggedFile, MODAL_FILE],
      variantFiles: [],
      showDrafts: true,
    })

  // Assert
  expect(build).toThrow(
    "- content/atlas/components/drawer.mdx, slug: an entry's address comes from its file; remove slug.",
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
      contentFiles: [fileWithoutPrompt, MODAL_FILE],
      variantFiles: [],
      showDrafts: true,
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/drawer.mdx, prompt: Invalid input: expected string, received undefined',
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
      contentFiles: [fileWithEmptyDifference, MODAL_FILE],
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
          title: 'Side sheets',
          url: 'https://m3.material.io/components/side-sheets/overview',
          publisher: 'Material Design 3',
          kind: 'Guidelines',
          lookFor: 'the two kinds of side sheet',
          author: 'Someone',
        },
      ],
    },
  }

  // Act
  const build = () =>
    buildCatalog({
      contentFiles: [fileWithUnknownKey, MODAL_FILE],
      variantFiles: [],
      showDrafts: true,
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/drawer.mdx, read[0].author: is not a key this file can have.',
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
      contentFiles: [fileWithStaleKeywords, MODAL_FILE],
      variantFiles: [],
      showDrafts: true,
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/drawer.mdx, search.keywords: must be ["side panel","slides","right"], the words derived from otherNames and describedAs.',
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
      contentFiles: [DRAWER_FILE, secondDrawerFile],
      variantFiles: [],
      showDrafts: true,
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/modal.mdx, title: "Drawer" is also the title of content/atlas/components/drawer.mdx; entry titles are unique.',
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
      contentFiles: [DRAWER_FILE, layoutDrawerFile, MODAL_FILE],
      variantFiles: [],
      showDrafts: true,
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/layout/drawer.mdx, type: the entry id "drawer" is also the id of content/atlas/components/drawer.mdx; entry ids are unique across areas.',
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
      contentFiles: [fileWithTypo, MODAL_FILE],
      variantFiles: [],
      showDrafts: true,
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/drawer.mdx, notTheSameAs[0].entry: no entry "modl" exists.',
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
      contentFiles: [selfNamingFile, MODAL_FILE],
      variantFiles: [],
      showDrafts: true,
    })

  // Assert
  expect(build).toThrow(
    '- content/atlas/components/drawer.mdx, notTheSameAs[0].entry: names the entry itself.',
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
      contentFiles: [DRAWER_FILE, MODAL_FILE],
      variantFiles: [orphanFile],
      showDrafts: true,
    })

  // Assert
  expect(build).toThrow(
    '- variants/popover/popover--anchored.json, entry: no entry "popover" exists.',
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
      contentFiles: [DRAWER_FILE, MODAL_FILE],
      variantFiles: [renamedFile],
      showDrafts: true,
    })

  // Assert
  expect(build).toThrow(
    '- variants/drawer/drawer--dimmed.json, id: is "drawer--overlay", but the file is named "drawer--dimmed.json".',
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
      contentFiles: [DRAWER_FILE, MODAL_FILE],
      variantFiles: [strayFile],
      showDrafts: true,
    })

  // Assert
  expect(build).toThrow(
    '- variants/modal/drawer--overlay.json, entry: is "drawer", but the file is in the "modal" folder.',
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
      contentFiles: [DRAWER_FILE, MODAL_FILE],
      variantFiles: [looseFile],
      showDrafts: true,
    })

  // Assert
  expect(build).toThrow(
    '- variants/drawer--overlay.json, id: a variant file lives at variants/<entry-id>/<variant-id>.json.',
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
      contentFiles: [DRAWER_FILE, MODAL_FILE],
      variantFiles: [badPlatformFile],
      showDrafts: true,
    })

  // Assert
  expect(build).toThrow('- variants/drawer/drawer--overlay.json, platform:')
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
      contentFiles: [fileWithTypo, MODAL_FILE],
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
      '- content/atlas/components/drawer.mdx, notTheSameAs[0].entry: no entry "modl" exists.',
      '- variants/drawer/drawer--dimmed.json, id: is "drawer--overlay", but the file is named "drawer--dimmed.json".',
    ].join('\n'),
  )
})

test('writes a single problem as "a problem"', () => {
  // Arrange
  const error = new CatalogError([
    { file: 'variants/drawer/x.json', key: 'id', message: 'is wrong.' },
  ])

  // Act
  const message = error.message

  // Assert
  expect(message).toBe(
    'The content has a problem:\n- variants/drawer/x.json, id: is wrong.',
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
      contentFiles: [DRAWER_FILE, MODAL_FILE],
      variantFiles: [listFile],
      showDrafts: true,
    })

  // Assert
  expect(build).toThrow(
    '- variants/drawer/drawer--overlay.json, (whole file): Invalid input: expected object, received array',
  )
})

test('reads no files from a folder without content or variants, rather than failing', () => {
  // Arrange
  const folderWithoutContent = fileURLToPath(new URL('.', import.meta.url))

  // Act
  const files = readCatalogFiles(folderWithoutContent)

  // Assert
  expect(files).toEqual({ contentFiles: [], variantFiles: [] })
})
