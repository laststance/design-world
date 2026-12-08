import { expect, test } from 'vitest'

import { loadCatalog, shownEntries } from './catalog.ts'
import type { Catalog } from './catalog.ts'
import {
  destinationsOf,
  entriesCalled,
  foldName,
  namesMatch,
  namesOf,
  parseInventory,
  readInventory,
  sourceCountOf,
  type InventoryRow,
} from './inventory.ts'

/** The catalog, read once for the whole file: a read of all the content takes seconds under coverage in CI. */
let catalogOfTheFile: Catalog | undefined

/**
 * Reads the catalog the first time a test of the file asks for it, and hands the same one to every test after.
 *
 * @returns The catalog.
 * @throws When the content has a problem, as {@link loadCatalog} does.
 *
 * @example
 * ```ts
 * catalogOnce().entries.length // => 461
 * ```
 */
function catalogOnce(): Catalog {
  catalogOfTheFile ??= loadCatalog()
  return catalogOfTheFile
}

/**
 * Writes an inventory file's text with one row, so that a test changes the one thing it is about.
 *
 * @param row - The row, as the file would write it.
 * @returns The file's text.
 */
function inventoryTextWith(row: unknown): string {
  return JSON.stringify({
    generatedOn: '2026-12-05',
    sources: [
      {
        id: 'mdn',
        label: 'MDN Web Docs',
        index: 'https://developer.mozilla.org/',
      },
    ],
    rows: [row],
  })
}

/** A row that is right, which a test of a wrong file spoils in one place. */
const RIGHT_ROW = {
  name: 'Accordion',
  category: 'components',
  spellings: ['Disclosure'],
  sources: [
    {
      source: 'mdn',
      url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/details',
    },
  ],
}

/** The 115 names NameThatUI lists in its llms.txt: 66 web elements, 35 macOS elements and 14 visual styles. */
const NAME_THAT_UI_LISTED = {
  web: [
    'The Three Dots (Overflow Menu)',
    'Drag & Drop',
    'Divider vs. Separator vs. Rule',
    'Progress Ring vs. Spinner vs. Progress Bar',
    'Toast (Snackbar)',
    'Modal Dialog vs. Drawer vs. Sheet',
    'Popover vs. Dropdown Menu vs. Tooltip',
    'Scrim (Backdrop / Overlay)',
    'Skeleton vs. Spinner',
    'Combobox (Autocomplete / Typeahead)',
    'Command Palette',
    'Accordion (Disclosure)',
    'Tabs',
    'Badge vs. Chip vs. Pill vs. Tag',
    'Breadcrumbs',
    'Sticky vs. Fixed Positioning',
    'Focus Ring (:focus-visible)',
    'Empty State',
    'Hover Card',
    'Switch vs. Checkbox vs. Radio',
    'Toggle Group (Segmented Control)',
    'Form Field',
    'Truncation (Ellipsis & Line Clamp)',
    'Hamburger Menu (Nav Drawer)',
    'Lightbox',
    'Marquee',
    'Bento Grid',
    'Masonry Layout (Pinterest Grid)',
    'Easing (Timing Function)',
    'Spring Animation',
    'Text Scramble (Decode Effect)',
    'Carousel',
    'Site Header vs. Navigation Bar',
    'Card',
    'Resize Handle (Size Grip)',
    'Sign-in Form',
    'Pagination',
    'Date Picker',
    'Parallax Scrolling',
    'Steps',
    'Avatar Group',
    'Multi-select',
    'Scrollspy',
    'Inline Alert vs. Callout vs. Banner',
    'Bottom Navigation (Tab Bar)',
    'Timeline',
    'Status Dot (Presence Indicator)',
    'Chat Bubble (Message Bubble)',
    'Data Table (Table View)',
    'Hover Highlight vs. Hover Lift vs. Cursor Spotlight',
    'Typewriter vs. Rotating Words vs. Text Shimmer',
    'Wheel Picker vs. Time Field vs. Clock Dial',
    'Pie Chart vs. Donut Chart',
    'Floating Action Button vs. Chat Launcher vs. Back-to-Top',
    'Scroll Reveal vs. Stacking Cards vs. Hide-on-Scroll Header',
    'Waffle Menu (App Launcher)',
    'Product Tour (Coach Marks)',
    'Submenu vs. Cascader vs. Drill-Down Menu',
    'One-Time Code Input (OTP Input)',
    'Account Menu (User Menu)',
    'Count-Up vs. Odometer vs. Flip Clock',
    'Bubble Menu vs. Bulk Action Bar',
    'Comparison Slider (Before-and-After Slider)',
    'Floating Navbar vs. Floating Toolbar',
    'Scroll-Edge Fade (Scroll Shadow)',
    'Choice Cards (Radio Cards)',
  ],
  macos: [
    'Menu Bar',
    'Context Menu',
    'Disclosure Triangle',
    'Dock Badge',
    'Dock',
    'Focus Ring',
    'Inspector',
    'Insertion Caret (Insertion Point)',
    'Menu Bar Extra (Status Item)',
    'Panel (Floating Window / HUD)',
    'Popover',
    'Pop-Up Button vs. Pull-Down Button vs. Combo Box',
    'Segmented Control',
    'Sheet',
    'Sidebar (Source List)',
    'Stepper',
    'Toolbar (Unified Title Bar)',
    'Traffic Lights (Window Controls)',
    'Visual Effect Material (Vibrancy)',
    'Mac Window',
    'Split View',
    'Scroll View (Scroller)',
    'Search Field',
    'Save Panel',
    'Token Field',
    'Combo Button',
    'Level Indicator',
    'Column View (Browser)',
    'Outline View',
    'Pointer (Cursor)',
    'Alert',
    'Slider',
    'Color Well',
    'Rule Editor (Predicate Editor)',
    'Path Bar vs. Status Bar',
  ],
  styles: [
    'Skeuomorphism',
    'Neumorphism',
    'Glassmorphism',
    'Liquid Glass',
    'Web Brutalism',
    'Neobrutalism',
    'Y2K Digital Aesthetic',
    'Frutiger Aero',
    'Flat Design',
    'Minimalism',
    'Claymorphism',
    'Vernacular Web',
    'Aqua',
    'Windows Aero',
  ],
} as const

test('every one of the 115 names NameThatUI lists, as its llms.txt writes it (66 web elements, 35 macOS elements, 14 visual styles), stands in a row with the page of its section', () => {
  // Arrange
  const inventory = readInventory()
  const pagesOfNameThatUI = inventory.rows.flatMap((row) =>
    row.sources
      .filter((mention) => mention.source === 'namethatui')
      .map((mention) => ({
        name: mention.name ?? row.name,
        url: mention.url,
      })),
  )

  // Act
  const missing = Object.entries(NAME_THAT_UI_LISTED).flatMap(
    ([section, names]) =>
      names
        .filter(
          (name) =>
            !pagesOfNameThatUI.some(
              (page) =>
                page.name === name &&
                page.url.startsWith(`https://namethatui.com/${section}/`),
            ),
        )
        .map((name) => `${section}: ${name}`),
  )

  // Assert
  expect(NAME_THAT_UI_LISTED.web).toHaveLength(66)
  expect(NAME_THAT_UI_LISTED.macos).toHaveLength(35)
  expect(NAME_THAT_UI_LISTED.styles).toHaveLength(14)
  expect(missing).toEqual([])
})

test('every one of the 115 names NameThatUI lists (66 web, 35 macOS, 14 visual styles) reaches at least one live entry in the Atlas', () => {
  // Arrange
  const catalog = catalogOnce()
  const inventory = readInventory()

  // Act
  const missingEntries = Object.entries(NAME_THAT_UI_LISTED).flatMap(
    ([section, names]) =>
      names
        .filter((name) => {
          const matchingRows = inventory.rows.filter((row) =>
            row.sources.some(
              (mention) =>
                mention.source === 'namethatui' &&
                (mention.name ?? row.name) === name &&
                mention.url.startsWith(`https://namethatui.com/${section}/`),
            ),
          )
          return !matchingRows.some(
            (row) => destinationsOf(catalog, row).length > 0,
          )
        })
        .map((name) => `${section}: ${name}`),
  )

  // Assert
  expect(missingEntries).toEqual([])
})

test('no two rows share a name or a spelling, whatever the letter case, the spaces and the punctuation, and no row repeats one of its own', () => {
  // Arrange
  const inventory = readInventory()
  const foldedNames = inventory.rows.flatMap((row) =>
    namesOf(row).map((name) => foldName(name)),
  )

  // Act
  const repeated = foldedNames.filter(
    (name, index) => foldedNames.indexOf(name) !== index,
  )

  // Assert
  expect(foldedNames).toHaveLength(7112)
  expect(repeated).toEqual([])
})

test('every row names at least one https page, each of a source the file lists', () => {
  // Arrange
  const inventory = readInventory()
  const listedSources = inventory.sources.map((source) => source.id)

  // Act
  const rowsWithoutAPage = inventory.rows.filter(
    (row) =>
      row.sources.length === 0 ||
      row.sources.some(
        (mention) =>
          !mention.url.startsWith('https://') ||
          !listedSources.includes(mention.source),
      ),
  )

  // Assert
  expect(listedSources).toEqual([
    'namethatui',
    'vocab-design',
    'component-gallery',
    'material-3',
    'apple-hig',
    'primer',
    'atlassian',
    'bootstrap',
    'wai-aria-apg',
    'laws-of-ux',
    'mdn',
    'wcag-2-2',
    'mobbin',
    'page-flows',
    'twenty-first-dev',
    'land-book',
    'layers',
    'v0-templates',
    'mui-storybook',
    'entries-cited',
  ])
  expect(rowsWithoutAPage).toEqual([])
})

test('the rows stand from the name most sources hold to the least, and by name among those the same number of sources hold', () => {
  // Arrange
  const inventory = readInventory()

  // Act
  const outOfOrder = inventory.rows.filter((row, index) => {
    const previous = inventory.rows[index - 1]
    // The first row has nothing before it to stand after
    if (previous === undefined) {
      return false
    }
    const previousCount = sourceCountOf(previous)
    const count = sourceCountOf(row)
    return (
      previousCount < count ||
      (previousCount === count &&
        previous.name.toLowerCase() > row.name.toLowerCase())
    )
  })

  // Assert
  expect(outOfOrder.map((row) => row.name)).toEqual([])
  expect(inventory.rows.slice(0, 3).map((row) => row.name)).toEqual([
    'Button',
    'Tooltip',
    'Checkbox',
  ])
})

test('every live entry of the Atlas is named by a row: its title or one of its other names is a name of some row', () => {
  // Arrange
  const catalog = catalogOnce()
  const inventory = readInventory()
  const entries = shownEntries(catalog)

  // Act
  const entriesNamedByARow = new Set(
    inventory.rows.flatMap((row) =>
      destinationsOf(catalog, row).map((entry) => entry.id),
    ),
  )
  const entriesNoRowNames = entries.filter(
    (entry) => !entriesNamedByARow.has(entry.id),
  )

  // Assert
  expect(entries.length).toBeGreaterThanOrEqual(86)
  expect(entriesNoRowNames.map((entry) => entry.id)).toEqual([])
})

test('the inventory holds 3175 rows, from the 3978 pages of 20 sources, exceeding the v99 target of 3000 rows', () => {
  // Arrange
  const inventory = readInventory()

  // Act
  const pages = inventory.rows.flatMap((row) => row.sources)

  // Assert
  expect(inventory.rows).toHaveLength(3175)
  expect(inventory.rows.length).toBeGreaterThanOrEqual(3000)
  expect(pages).toHaveLength(3978)
  expect(inventory.sources).toHaveLength(20)
})

test('the inventory holds this many rows of each of the goal’s thirteen kinds of name', () => {
  // Arrange
  const inventory = readInventory()

  // Act
  const rowsOfEachCategory = Object.fromEntries(
    [
      'techniques',
      'components',
      'patterns',
      'colour',
      'device-optimisation',
      'interaction-moments',
      'layout',
      'typography',
      'css-effects',
      'animation',
      'page-types',
      'ux-laws',
      'accessibility',
    ].map((category) => [
      category,
      inventory.rows.filter((row) => row.category === category).length,
    ]),
  )

  // Assert
  expect(rowsOfEachCategory).toEqual({
    techniques: 372,
    components: 649,
    patterns: 270,
    colour: 128,
    'device-optimisation': 84,
    'interaction-moments': 225,
    layout: 345,
    typography: 210,
    'css-effects': 97,
    animation: 157,
    'page-types': 317,
    'ux-laws': 33,
    accessibility: 288,
  })
})

test('the inventory holds 579 rows that have a destination in the Atlas, 20 of them with more than one entry', () => {
  // Arrange
  const catalog = catalogOnce()
  const inventory = readInventory()

  // Act
  const destinations = inventory.rows.map((row) => destinationsOf(catalog, row))

  // Assert
  expect(destinations.filter((entries) => entries.length > 0)).toHaveLength(579)
  expect(destinations.filter((entries) => entries.length > 1)).toHaveLength(20)
})

test('this many rows are held by one source, by two, and so on up to eleven', () => {
  // Arrange
  const inventory = readInventory()

  // Act
  const rowsBySourceCount: Record<number, number> = {}
  // Each row adds one to the count of rows held by as many sources as it has
  for (const row of inventory.rows) {
    const count = sourceCountOf(row)
    rowsBySourceCount[count] = (rowsBySourceCount[count] ?? 0) + 1
  }

  // Assert
  expect(rowsBySourceCount).toEqual({
    1: 2816,
    2: 222,
    3: 63,
    4: 25,
    5: 14,
    6: 11,
    7: 9,
    8: 9,
    9: 3,
    10: 1,
    11: 2,
  })
})

test('each source holds this many rows of the inventory: a source with two pages for one name counts the row once', () => {
  // Arrange
  const inventory = readInventory()

  // Act
  const rowsOfEachSource = Object.fromEntries(
    inventory.sources.map((source) => [
      source.id,
      inventory.rows.filter((row) =>
        row.sources.some((mention) => mention.source === source.id),
      ).length,
    ]),
  )

  // Assert
  expect(rowsOfEachSource).toEqual({
    namethatui: 148,
    'vocab-design': 1124,
    'component-gallery': 60,
    'material-3': 47,
    'apple-hig': 120,
    primer: 72,
    atlassian: 89,
    bootstrap: 76,
    'wai-aria-apg': 36,
    'laws-of-ux': 30,
    mdn: 1225,
    'wcag-2-2': 78,
    mobbin: 538,
    'page-flows': 39,
    'twenty-first-dev': 78,
    'land-book': 20,
    layers: 28,
    'v0-templates': 8,
    'mui-storybook': 41,
    'entries-cited': 22,
  })
})

test('accounts for every one of the twelve galleries on /galleries as either a read source or an unreadable source with concrete evidence (#44)', () => {
  // Arrange
  const catalog = catalogOnce()
  const inventory = readInventory()
  const readHosts = new Set(
    inventory.sources.map((source) => new URL(source.index).hostname),
  )
  const unreadableHosts = new Set(
    inventory.unreadableSources.map((source) => new URL(source.url).hostname),
  )

  // Act
  const unaccounted = catalog.galleries
    .filter((gallery) => {
      const host = new URL(gallery.url).hostname
      return !readHosts.has(host) && !unreadableHosts.has(host)
    })
    .map((gallery) => gallery.id)
  const unreadableIds = inventory.unreadableSources.map((source) => source.id)

  // Assert
  expect(unaccounted).toEqual([])
  expect(unreadableIds).toEqual([
    'dribbble',
    'refero',
    'godly',
    'web-motion-catalog',
    'land-book-html',
  ])
  expect(
    inventory.unreadableSources.every((source) => source.reason.length > 20),
  ).toBe(true)
})

test('Captions leads only to captions and never to shopping-cart-page via its all-caps CART spelling, while Shopping cart page leads to shopping-cart-page (#54)', () => {
  // Arrange
  const catalog = catalogOnce()
  const inventory = readInventory()
  const captionsRow = inventory.rows.find((row) => row.name === 'Captions')
  const cartRow = inventory.rows.find(
    (row) => row.name === 'Shopping cart page',
  )

  // Act
  const captionsDestinations =
    captionsRow === undefined
      ? []
      : destinationsOf(catalog, captionsRow).map((entry) => entry.id)
  const cartDestinations =
    cartRow === undefined
      ? []
      : destinationsOf(catalog, cartRow).map((entry) => entry.id)

  // Assert
  expect(captionsRow?.spellings).toContain('CART')
  expect(captionsDestinations).toEqual(['captions'])
  expect(cartDestinations).toEqual(['shopping-cart-page'])
})

test('matches all-caps acronyms only against all-caps acronyms while still folding case and punctuation on ordinary names (#54)', () => {
  // Arrange
  const catalog = catalogOnce()
  const fabRow: InventoryRow = {
    name: 'Action',
    category: 'components',
    spellings: ['FAB'],
    sources: [{ source: 'mdn', url: 'https://developer.mozilla.org/' }],
  }
  const cartAcronymRow: InventoryRow = {
    name: 'Realtime transcript',
    category: 'accessibility',
    spellings: ['CART'],
    sources: [{ source: 'mdn', url: 'https://developer.mozilla.org/' }],
  }

  // Act
  const fabDestinations = destinationsOf(catalog, fabRow).map(
    (entry) => entry.id,
  )
  const cartAcronymDestinations = destinationsOf(catalog, cartAcronymRow).map(
    (entry) => entry.id,
  )
  const checks = [
    namesMatch('CART', 'Cart'),
    namesMatch('CART', 'CART'),
    namesMatch('Box shadow', 'box-shadow'),
    namesMatch('Side sheets', 'SIDE SHEETS'),
  ]

  // Assert
  expect(fabDestinations).toEqual(['floating-action-button'])
  expect(cartAcronymDestinations).toEqual([])
  expect(checks).toEqual([false, true, true, true])
})

test('a name written with other letter case, spaces or punctuation than the row writes it leads to the same live entry', () => {
  // Arrange
  const catalog = catalogOnce()
  const row: InventoryRow = {
    name: 'box-shadow',
    category: 'css-effects',
    spellings: [],
    sources: [
      {
        source: 'mdn',
        url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/box-shadow',
      },
    ],
  }

  // Act
  const destinations = destinationsOf(catalog, row)

  // Assert
  expect(destinations.map((entry) => entry.id)).toEqual(['box-shadow'])
})

test('a row whose names no entry carries leads nowhere', () => {
  // Arrange
  const catalog = catalogOnce()
  const row: InventoryRow = {
    name: 'Zzyzx',
    category: 'techniques',
    spellings: ['Zzyzx road'],
    sources: [{ source: 'mdn', url: 'https://developer.mozilla.org/' }],
  }

  // Act
  const destinations = destinationsOf(catalog, row)

  // Assert
  expect(destinations).toEqual([])
})

test('a row lists its own name first and then its other spellings, and counts a source with two pages once', () => {
  // Arrange
  const row: InventoryRow = {
    name: 'Button',
    category: 'components',
    spellings: ['push button', 'cta button'],
    sources: [
      { source: 'mdn', url: 'https://developer.mozilla.org/a' },
      {
        source: 'mdn',
        name: '<button>',
        url: 'https://developer.mozilla.org/b',
      },
      { source: 'primer', url: 'https://primer.style/c' },
    ],
  }

  // Act
  const names = namesOf(row)
  const count = sourceCountOf(row)

  // Assert
  expect(names).toEqual(['Button', 'push button', 'cta button'])
  expect(count).toBe(2)
})

test('a file with a row of the right shape is read as it is written', () => {
  // Arrange
  const text = inventoryTextWith(RIGHT_ROW)

  // Act
  const inventory = parseInventory(text)

  // Assert
  expect(inventory.rows).toEqual([RIGHT_ROW])
  expect(inventory.generatedOn).toBe('2026-12-05')
})

test('a row of a kind the goal does not list is refused with its place in the file', () => {
  // Arrange
  const text = inventoryTextWith({ ...RIGHT_ROW, category: 'widgets' })

  // Act
  const read = () => parseInventory(text)

  // Assert
  expect(read).toThrow(/lib\/inventory\.json:[\s\S]*rows[\s\S]*category/u)
})

test('a row that names no page is refused', () => {
  // Arrange
  const text = inventoryTextWith({ ...RIGHT_ROW, sources: [] })

  // Act
  const read = () => parseInventory(text)

  // Assert
  expect(read).toThrow(/rows[\s\S]*sources/u)
})

test('a page of a source the file does not list is refused, naming the source', () => {
  // Arrange
  const text = inventoryTextWith({
    ...RIGHT_ROW,
    sources: [{ source: 'elsewhere', url: 'https://example.com/a' }],
  })

  // Act
  const read = () => parseInventory(text)

  // Assert
  expect(read).toThrow(/"elsewhere" is no source of the inventory/u)
})

test('a page at an address that is no https address is refused', () => {
  // Arrange
  const text = inventoryTextWith({
    ...RIGHT_ROW,
    sources: [{ source: 'mdn', url: 'http://developer.mozilla.org/a' }],
  })

  // Act
  const read = () => parseInventory(text)

  // Assert
  expect(read).toThrow(/https/u)
})

test('a row that keeps a definition of a source beside its name is refused: only names and addresses are kept', () => {
  // Arrange
  const text = inventoryTextWith({
    ...RIGHT_ROW,
    definition: 'A vertical stack of headings.',
  })

  // Act
  const read = () => parseInventory(text)

  // Assert
  expect(read).toThrow(/definition/u)
})

test('refuses an unreadableSources entry with a non-https address or empty reason', () => {
  // Arrange
  const text = JSON.stringify({
    generatedOn: '2026-12-09',
    sources: [
      {
        id: 'mdn',
        label: 'MDN Web Docs',
        index: 'https://developer.mozilla.org/',
      },
    ],
    unreadableSources: [
      {
        id: 'dribbble',
        label: 'Dribbble',
        url: 'http://dribbble.com/',
        checkedOn: '2026-12-09',
        status: 202,
        reason: '   ',
      },
    ],
    rows: [RIGHT_ROW],
  })

  // Act
  const read = () => parseInventory(text)

  // Assert
  expect(read).toThrow(/unreadableSources/u)
})

test('folds a name the way the inventory compares names: lowercase, letters and digits only', () => {
  // Arrange
  const names = [
    'Linear-gradient()',
    'Box shadow',
    '12-column grid',
    'Fitts’s Law',
  ]

  // Act
  const folded = names.map((name) => foldName(name))

  // Assert
  expect(folded).toEqual([
    'lineargradient',
    'boxshadow',
    '12columngrid',
    'fittsslaw',
  ])
})

test('finds each live entry once, in the catalog’s order, for names that write the title with another letter case, punctuation or order, and finds none for a name no entry goes by', () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const entriesFound = entriesCalled(catalog, [
    'MODAL',
    'drawer',
    'Mo-dal',
    'Drawer',
    'Zzyzx',
  ])
  const entriesFoundForNoName = entriesCalled(catalog, ['Zzyzx'])
  const entriesFoundWithNoNames = entriesCalled(catalog, [])

  // Assert
  expect(entriesFound.map((entry) => entry.id)).toEqual(['drawer', 'modal'])
  expect(entriesFoundForNoName).toEqual([])
  expect(entriesFoundWithNoNames).toEqual([])
})
