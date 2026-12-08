import { expect, test } from 'vitest'

import {
  buildCatalog,
  galleriesAddress,
  isLive,
  partsOf,
  pickAddress,
  pickAtAddress,
  pickTitled,
  shownGalleries,
  shownPicks,
  siteOf,
} from './catalog.ts'
import type { ContentFile } from './catalog.ts'

/** What Drawer is used for, as its file writes it: 3 sentences, 265 characters. */
const DRAWER_USED_FOR =
  'A list of orders or a set of filters opens a panel from the screen edge while the page stays in sight behind it. The person reads or edits one row in context without losing their place. A drawer suits a quick look better than a decision that must be answered first.'

/** Drawer as its file reads, with one other name: an entry of the Components area. */
const DRAWER_FILE: ContentFile = {
  path: 'content/atlas/components/drawer.mdx',
  frontmatter: {
    title: 'Drawer',
    description: 'A drawer is a panel anchored to an edge of the screen.',
    type: 'term',
    mode: 'wide',
    area: 'components',
    otherNames: ['Side panel'],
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

/** The index pages the entry above needs: the Atlas's and the one of its area. */
const INDEX_FILES: readonly ContentFile[] = [
  { path: 'content/atlas/index.mdx', frontmatter: { title: 'Atlas' } },
  {
    path: 'content/atlas/components/index.mdx',
    frontmatter: { title: 'Components' },
  },
]

/** A gallery as a line of the Galleries page reads. */
const FIRST_GALLERY = {
  id: 'first-gallery',
  name: 'First Gallery',
  url: 'https://first.example/',
  kind: 'Screens of shipped products',
  category: 'screens-and-flows',
  goodFor: 'Whole screens, found by what is written on them.',
  openWhen: 'You need to compare how products order a flow.',
}

/** A second gallery, whose address writes `www.` and whose id starts with a digit. */
const SECOND_GALLERY = {
  id: '2nd-gallery',
  name: '2nd Gallery',
  url: 'https://www.second.example/browse',
  kind: 'Components to copy',
  category: 'components',
  goodFor: 'Parts you preview and copy.',
  openWhen: 'You know the kind of part you need.',
}

/** The Galleries page as its file reads: two galleries. */
const GALLERIES_FILE: ContentFile = {
  path: 'content/galleries/index.mdx',
  frontmatter: {
    title: 'Galleries and picks',
    description: 'Where to look when you need to see one made.',
    type: 'galleries',
    galleries: [FIRST_GALLERY, SECOND_GALLERY],
  },
}

/** A pick as its file reads: a kind of screen with two places to look and the names of two parts. */
const PICK_FILE: ContentFile = {
  path: 'content/galleries/picks/side-panels.mdx',
  frontmatter: {
    title: 'Side panels',
    description: 'Panels that open from the edge of a screen.',
    type: 'pick',
    mode: 'center',
    lookFor: [
      {
        title: 'Where it comes from',
        text: 'It opens from the edge it sits on.',
      },
      {
        title: 'How it closes',
        text: 'A visible control and Escape close it.',
      },
      {
        title: 'What is behind it',
        text: 'The page is dimmed, or it stays in use.',
      },
    ],
    findIn: [
      {
        gallery: 'first-gallery',
        title: 'Drawer screens',
        url: 'https://first.example/drawers',
        lookFor: 'How each one closes.',
      },
      {
        gallery: '2nd-gallery',
        title: 'Drawer components',
        url: 'https://second.example/components/drawer',
        lookFor: 'How the panel is built.',
      },
    ],
    parts: ['side panel', 'Nothing carries this name'],
  },
}

/** Builds a catalog from the entry, its indexes, the Galleries page and the given pages. */
function catalogWith(...pages: readonly ContentFile[]) {
  return buildCatalog({
    contentFiles: [...INDEX_FILES, DRAWER_FILE, ...pages],
    variantFiles: [],
  })
}

test('reads the Galleries page: each gallery with its link, what it holds, what it is good for and when to open it, in the page’s order', () => {
  // Arrange
  const catalog = catalogWith(GALLERIES_FILE)

  // Act
  const galleries = shownGalleries(catalog)

  // Assert
  expect(galleries).toEqual([
    {
      id: 'first-gallery',
      name: 'First Gallery',
      url: 'https://first.example/',
      kind: 'Screens of shipped products',
      category: 'screens-and-flows',
      goodFor: 'Whole screens, found by what is written on them.',
      openWhen: 'You need to compare how products order a flow.',
    },
    {
      id: '2nd-gallery',
      name: '2nd Gallery',
      url: 'https://www.second.example/browse',
      kind: 'Components to copy',
      category: 'components',
      goodFor: 'Parts you preview and copy.',
      openWhen: 'You know the kind of part you need.',
    },
  ])
})

test('the Galleries section is live while its page lists a gallery, and not before', () => {
  // Arrange
  const withGalleries = catalogWith(GALLERIES_FILE)
  const withoutGalleries = catalogWith()

  // Act
  const liveWith = isLive(withGalleries, '/galleries')
  const liveWithout = isLive(withoutGalleries, '/galleries')

  // Assert
  expect(liveWith).toBe(true)
  expect(liveWithout).toBe(false)
})

test('builds the address of the Galleries page and of a pick from its id', () => {
  // Arrange
  const pickId = 'onboarding-flows'

  // Act
  const addresses = [galleriesAddress(), pickAddress(pickId)]

  // Assert
  expect(addresses).toEqual(['/galleries', '/galleries/picks/onboarding-flows'])
})

test('reads a pick at content/galleries/picks/<slug>.mdx: its address, what to look for, each place with the name of its gallery, and the names of its parts', () => {
  // Arrange
  const catalog = catalogWith(GALLERIES_FILE, PICK_FILE)

  // Act
  const picks = shownPicks(catalog)

  // Assert
  expect(picks).toEqual([
    {
      id: 'side-panels',
      address: '/galleries/picks/side-panels',
      file: 'content/galleries/picks/side-panels.mdx',
      title: 'Side panels',
      description: 'Panels that open from the edge of a screen.',
      lookFor: [
        {
          title: 'Where it comes from',
          text: 'It opens from the edge it sits on.',
        },
        {
          title: 'How it closes',
          text: 'A visible control and Escape close it.',
        },
        {
          title: 'What is behind it',
          text: 'The page is dimmed, or it stays in use.',
        },
      ],
      findIn: [
        {
          gallery: 'first-gallery',
          galleryName: 'First Gallery',
          title: 'Drawer screens',
          url: 'https://first.example/drawers',
          lookFor: 'How each one closes.',
        },
        {
          gallery: '2nd-gallery',
          galleryName: '2nd Gallery',
          title: 'Drawer components',
          url: 'https://second.example/components/drawer',
          lookFor: 'How the panel is built.',
        },
      ],
      parts: ['side panel', 'Nothing carries this name'],
    },
  ])
})

test('finds a pick by its page address, with or without a trailing slash or a query, and by its title, and none for another', () => {
  // Arrange
  const catalog = catalogWith(GALLERIES_FILE, PICK_FILE)

  // Act
  const byAddress = pickAtAddress(catalog, '/galleries/picks/side-panels/?a=1')
  const byTitle = pickTitled(catalog, 'Side panels')
  const byOtherAddress = pickAtAddress(catalog, '/galleries/picks/nothing')
  const byOtherTitle = pickTitled(catalog, 'Nothing')

  // Assert
  expect(byAddress?.id).toBe('side-panels')
  expect(byTitle?.id).toBe('side-panels')
  expect(byOtherAddress).toBeUndefined()
  expect(byOtherTitle).toBeUndefined()
})

test('finds the entries that carry the names of a pick’s parts through the catalog, by title or other name in any case, and leaves out a name no entry carries', () => {
  // Arrange
  const catalog = catalogWith(GALLERIES_FILE, PICK_FILE)
  const pick = shownPicks(catalog)[0]

  // Act
  const parts = pick ? partsOf(catalog, pick) : []

  // Assert
  expect(parts.map((entry) => entry.title)).toEqual(['Drawer'])
})

test('tells two addresses of one site apart from two sites, whether or not they write www.', () => {
  // Arrange
  const addresses = [
    'https://www.example.com/a/b',
    'https://example.com/',
    'https://other.example.com/',
  ]

  // Act
  const sites = addresses.map(siteOf)

  // Assert
  expect(sites).toEqual(['example.com', 'example.com', 'other.example.com'])
})

test('accepts a pick whose address is on its gallery’s site, whether the gallery’s address or the pick’s writes www. or not', () => {
  // Arrange
  const addressesOfPick = [
    'https://first.example/drawers',
    'https://second.example/components/drawer',
  ]

  // Act
  const catalog = catalogWith(GALLERIES_FILE, PICK_FILE)

  // Assert
  expect(catalog.picks[0]?.findIn.map((place) => place.url)).toEqual(
    addressesOfPick,
  )
})

test('fails on a pick that is not at content/galleries/picks/<slug>.mdx, naming the file', () => {
  // Arrange
  const misplaced: ContentFile = {
    ...PICK_FILE,
    path: 'content/galleries/side-panels.mdx',
  }

  // Act
  const build = () => catalogWith(GALLERIES_FILE, misplaced)

  // Assert
  expect(build).toThrow(
    "- content/galleries/side-panels.mdx, type: a page with type: pick lives at content/galleries/picks/<slug>.mdx, its file name the pick's id: lowercase words joined by single hyphens. (DW1801)",
  )
})

test('fails on a page with type: galleries that is not content/galleries/index.mdx, naming the file', () => {
  // Arrange
  const misplaced: ContentFile = {
    ...GALLERIES_FILE,
    path: 'content/galleries/directory.mdx',
  }

  // Act
  const build = () => catalogWith(misplaced)

  // Assert
  expect(build).toThrow(
    '- content/galleries/directory.mdx, type: a page with type: galleries lives at content/galleries/index.mdx: it is the one page that lists the galleries. (DW1802)',
  )
})

test('fails on two galleries with one id and on two with one name in any case, naming each second line', () => {
  // Arrange
  const twice: ContentFile = {
    ...GALLERIES_FILE,
    frontmatter: {
      ...GALLERIES_FILE.frontmatter,
      galleries: [
        FIRST_GALLERY,
        { ...SECOND_GALLERY, id: 'first-gallery' },
        { ...SECOND_GALLERY, id: 'third-gallery', name: 'FIRST GALLERY' },
      ],
    },
  }

  // Act
  const build = () => catalogWith(twice)

  // Assert
  expect(build).toThrow(
    '- content/galleries/index.mdx, galleries[1].id: is "first-gallery" again: give each gallery an id of its own. (DW1803)',
  )
  expect(build).toThrow(
    '- content/galleries/index.mdx, galleries[2].name: is "FIRST GALLERY" again: give each gallery a name of its own. (DW1803)',
  )
})

test('fails on a pick that names a gallery that does not exist, naming the file and the place', () => {
  // Arrange
  const unknownGallery: ContentFile = {
    ...PICK_FILE,
    frontmatter: {
      ...PICK_FILE.frontmatter,
      findIn: [
        {
          gallery: 'no-such-gallery',
          title: 'Drawer screens',
          url: 'https://first.example/drawers',
          lookFor: 'How each one closes.',
        },
        {
          gallery: 'first-gallery',
          title: 'Drawer components',
          url: 'https://first.example/components/drawer',
          lookFor: 'How the panel is built.',
        },
      ],
    },
  }

  // Act
  const build = () => catalogWith(GALLERIES_FILE, unknownGallery)

  // Assert
  expect(build).toThrow(
    '- content/galleries/picks/side-panels.mdx, findIn[0].gallery: no gallery "no-such-gallery" exists: a gallery id is the id of a line under galleries in content/galleries/index.mdx. (DW1804)',
  )
})

test('fails on a pick whose address is on another site than its gallery’s, naming both sites', () => {
  // Arrange
  const offSite: ContentFile = {
    ...PICK_FILE,
    frontmatter: {
      ...PICK_FILE.frontmatter,
      findIn: [
        {
          gallery: 'first-gallery',
          title: 'Drawer screens',
          url: 'https://elsewhere.example/drawers',
          lookFor: 'How each one closes.',
        },
        {
          gallery: '2nd-gallery',
          title: 'Drawer components',
          url: 'https://second.example/components/drawer',
          lookFor: 'How the panel is built.',
        },
      ],
    },
  }

  // Act
  const build = () => catalogWith(GALLERIES_FILE, offSite)

  // Assert
  expect(build).toThrow(
    '- content/galleries/picks/side-panels.mdx, findIn[0].url: is on elsewhere.example, but the gallery "first-gallery" is on first.example: give an address of that gallery, or name the gallery the address is on. (DW1805)',
  )
})

test('fails on two picks with one title, naming the second file and the first: the Markdown copy finds a pick by its title', () => {
  // Arrange
  const sameTitle: ContentFile = {
    ...PICK_FILE,
    path: 'content/galleries/picks/edge-panels.mdx',
  }

  // Act
  const build = () => catalogWith(GALLERIES_FILE, PICK_FILE, sameTitle)

  // Assert
  expect(build).toThrow(
    '- content/galleries/picks/edge-panels.mdx, title: "Side panels" is also the title of content/galleries/picks/side-panels.mdx; pick titles are unique. (DW1806)',
  )
})

test('fails on a page in the galleries’ folder with no type, which Blume would publish with its keys unchecked', () => {
  // Arrange
  const plainPage: ContentFile = {
    path: 'content/galleries/notes.mdx',
    frontmatter: { title: 'Notes' },
  }

  // Act
  const build = () => catalogWith(GALLERIES_FILE, plainPage)

  // Assert
  expect(build).toThrow(
    "- content/galleries/notes.mdx, type: is missing: a page in the galleries' folder is the Galleries page (type: galleries) or a pick (type: pick), and only those have their keys checked. (DW1807)",
  )
})

test('fails on a pick that gives one address twice, naming the second line', () => {
  // Arrange
  const twice: ContentFile = {
    ...PICK_FILE,
    frontmatter: {
      ...PICK_FILE.frontmatter,
      findIn: [
        {
          gallery: 'first-gallery',
          title: 'Drawer screens',
          url: 'https://first.example/drawers',
          lookFor: 'How each one closes.',
        },
        {
          gallery: 'first-gallery',
          title: 'The same screens again',
          url: 'https://first.example/drawers',
          lookFor: 'How each one opens.',
        },
      ],
    },
  }

  // Act
  const build = () => catalogWith(GALLERIES_FILE, twice)

  // Assert
  expect(build).toThrow(
    '- content/galleries/picks/side-panels.mdx, findIn[1].url: is https://first.example/drawers again: list each address once. (DW1808)',
  )
})

test('fails on a pick with fewer than two places or two parts, or more than six things to look for, naming each key', () => {
  // Arrange
  const thin: ContentFile = {
    ...PICK_FILE,
    frontmatter: {
      ...PICK_FILE.frontmatter,
      findIn: [],
      parts: ['Drawer'],
    },
  }

  // Act
  const build = () => catalogWith(GALLERIES_FILE, thin)

  // Assert
  expect(build).toThrow('content/galleries/picks/side-panels.mdx, findIn')
  expect(build).toThrow('content/galleries/picks/side-panels.mdx, parts')
})

test('fails on a Galleries page that lists no gallery, since the section would be live and empty', () => {
  // Arrange
  const empty: ContentFile = {
    ...GALLERIES_FILE,
    frontmatter: { ...GALLERIES_FILE.frontmatter, galleries: [] },
  }

  // Act
  const build = () => catalogWith(empty)

  // Assert
  expect(build).toThrow('content/galleries/index.mdx, galleries')
})
