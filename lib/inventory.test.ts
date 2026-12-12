import { expect, test } from 'vitest'

import { loadCatalog, shownEntries } from './catalog.ts'
import type { Catalog } from './catalog.ts'
import {
  destinationOf,
  entriesCalled,
  foldName,
  namesMatch,
  namesOf,
  parseInventory,
  readInventory,
  sourceCountOf,
  type InventoryRow,
} from './inventory.ts'
import { readSourceLedger } from './source-ledger.ts'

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
            (row) => entriesCalled(catalog, namesOf(row)).length > 0,
          )
        })
        .map((name) => `${section}: ${name}`),
  )

  // Assert
  expect(missingEntries).toEqual([])
})

test('no two rows share a name or a spelling, whatever the letter case, the spaces and the punctuation, and no row repeats one of its own, but for the 21 names MDN writes as code that another row gives to another thing (#469)', () => {
  // Arrange
  const inventory = readInventory()
  const rowsByFoldedName = new Map<string, string[]>()
  // Each row is listed once under each of its folded names
  for (const row of inventory.rows) {
    // A row's names that fold alike are listed once, so that the check of a row's own repeats below sees them
    for (const folded of new Set(namesOf(row).map((name) => foldName(name)))) {
      rowsByFoldedName.set(folded, [
        ...(rowsByFoldedName.get(folded) ?? []),
        row.name,
      ])
    }
  }
  const foldedNames = inventory.rows.flatMap((row) =>
    namesOf(row).map((name) => foldName(name)),
  )

  // Act
  const rowsRepeatingTheirOwn = inventory.rows
    .filter(
      (row) =>
        new Set(namesOf(row).map((name) => foldName(name))).size !==
        namesOf(row).length,
    )
    .map((row) => row.name)
  const namesTwoRowsShare = [...rowsByFoldedName.values()]
    .filter((names) => names.length > 1)
    .map((names) =>
      names.toSorted((first, second) => first.localeCompare(second)),
    )
    .toSorted((first, second) => first.join().localeCompare(second.join()))

  // Assert
  expect(foldedNames).toHaveLength(6970)
  expect(rowsRepeatingTheirOwn).toEqual([])
  expect(namesTwoRowsShare).toEqual([
    [':modal', 'Modal'],
    ['@page', 'Page'],
    ['<address>', 'Address'],
    ['<em>', 'Em'],
    ['<map>', 'Map'],
    ['<object>', 'Object'],
    ['<track>', 'Track'],
    ['<var>', 'var()'],
    ['application', 'Application'],
    ['content', 'Content'],
    ['cursor', 'Cursor'],
    ['filter', 'Filter'],
    ['log', 'log()'],
    ['note', 'Note'],
    ['overlay', 'Overlay'],
    ['presentation', 'Presentation'],
    ['Progress', 'progress()'],
    ['rule', 'Rule'],
    ['text-box', 'textbox'],
    ['timer', 'Timer'],
    ['white-space', 'Whitespace'],
  ])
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
    'refero',
    'dribbble',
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
      entriesCalled(catalog, namesOf(row)).map((entry) => entry.id),
    ),
  )
  const entriesNoRowNames = entries.filter(
    (entry) => !entriesNamedByARow.has(entry.id),
  )

  // Assert
  expect(entries.length).toBeGreaterThanOrEqual(86)
  expect(entriesNoRowNames.map((entry) => entry.id)).toEqual([])
})

test('the inventory holds 3030 rows, from the 3935 pages of 22 sources, so that a row added or lost by a change of the file is seen', () => {
  // Arrange
  const inventory = readInventory()

  // Act
  const pages = inventory.rows.flatMap((row) => row.sources)

  // Assert
  expect(inventory.rows).toHaveLength(3030)
  expect(pages).toHaveLength(3935)
  expect(inventory.sources).toHaveLength(22)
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
    techniques: 375,
    components: 588,
    patterns: 320,
    colour: 121,
    'device-optimisation': 55,
    'interaction-moments': 136,
    layout: 346,
    typography: 214,
    'css-effects': 97,
    animation: 158,
    'page-types': 328,
    'ux-laws': 33,
    accessibility: 259,
  })
})

test("the inventory holds 568 rows that have a destination in the Atlas, each the one entry of its thing, while 14 rows' spellings name two entries (#738, #809)", () => {
  // Arrange
  const catalog = catalogOnce()
  const inventory = readInventory()

  // Act
  const destinations = inventory.rows.flatMap(
    (row) => destinationOf(catalog, row) ?? [],
  )
  const spellingsOfTwoEntries = inventory.rows.filter(
    (row) => entriesCalled(catalog, namesOf(row)).length > 1,
  )

  // Assert
  expect(destinations).toHaveLength(568)
  expect(spellingsOfTwoEntries).toHaveLength(14)
})

test('this many rows are held by one source, by two, and so on up to twelve', () => {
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
    1: 2643,
    2: 237,
    3: 59,
    4: 34,
    5: 17,
    6: 9,
    7: 10,
    8: 7,
    9: 9,
    10: 2,
    11: 1,
    12: 2,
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
    mdn: 1002,
    'wcag-2-2': 78,
    mobbin: 513,
    'page-flows': 39,
    'twenty-first-dev': 78,
    'land-book': 20,
    layers: 28,
    'v0-templates': 10,
    refero: 192,
    dribbble: 7,
    'mui-storybook': 41,
    'entries-cited': 21,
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
    'godly',
    'web-motion-catalog',
    'land-book-html',
  ])
  expect(
    inventory.unreadableSources.every((source) => source.reason.length > 20),
  ).toBe(true)
})

test("holds no DOM event and no media feature, and of MDN's attributes only the ones that name a state or a part a reader meets (#469)", () => {
  // Arrange
  const inventory = readInventory()
  const pagesOfMdn = inventory.rows.flatMap((row) =>
    row.sources
      .filter((mention) => mention.source === 'mdn')
      .map((mention) => ({ row: row.name, url: mention.url })),
  )

  // Act
  const events = pagesOfMdn.filter((page) => /\/API\/.+_event$/u.test(page.url))
  const mediaFeatures = pagesOfMdn.filter((page) =>
    page.url.includes('/At-rules/@media/'),
  )
  const htmlAttributes = pagesOfMdn
    .filter((page) =>
      /\/HTML\/Reference\/(?:Global_attributes|Attributes)\//u.test(page.url),
    )
    .map((page) => page.row)
    .toSorted()
  const ariaAttributes = pagesOfMdn
    .filter((page) => page.url.includes('/ARIA/Reference/Attributes/'))
    .map((page) => page.row)
    .toSorted()

  // Assert
  expect(events).toEqual([])
  expect(mediaFeatures).toEqual([])
  expect(htmlAttributes).toEqual([
    'accesskey attribute',
    'autocomplete attribute',
    'autofocus attribute',
    'contenteditable attribute',
    'disabled attribute',
    'draggable attribute',
    'hidden attribute',
    'inert attribute',
    'multiple attribute',
    'placeholder attribute',
    'popover attribute',
    'readonly attribute',
    'required attribute',
    'spellcheck attribute',
    'tabindex attribute',
    'title attribute',
  ])
  expect(ariaAttributes).toEqual([
    'aria-atomic',
    'aria-autocomplete',
    'aria-busy',
    'aria-checked',
    'aria-current',
    'aria-disabled',
    'aria-expanded',
    'aria-haspopup',
    'aria-hidden',
    'aria-invalid',
    'aria-keyshortcuts',
    'aria-label',
    'aria-level',
    'aria-live',
    'aria-modal',
    'aria-multiline',
    'aria-multiselectable',
    'aria-orientation',
    'aria-placeholder',
    'aria-pressed',
    'aria-readonly',
    'aria-relevant',
    'aria-required',
    'aria-roledescription',
    'aria-selected',
    'aria-sort',
    'aria-valuemax',
    'aria-valuemin',
    'aria-valuenow',
    'aria-valuetext',
  ])
})

test('no row that only galleries hold keeps a gallery\'s marketing words around its name, so "Tooltip Design" and "Refresh Button UI for Web Apps" are the names Tooltip and Refresh Button, and the three that hold such a word inside are names their sources give (#469)', () => {
  // Arrange
  const inventory = readInventory()
  const galleries = [
    'mobbin',
    'page-flows',
    'refero',
    'dribbble',
    'land-book',
    'v0-templates',
    'twenty-first-dev',
    'layers',
  ]
  const rowOfPage = (url: string) =>
    inventory.rows.find((row) =>
      row.sources.some((mention) => mention.url === url),
    )?.name

  // Act
  const decorated = inventory.rows
    .filter((row) =>
      row.sources.every((mention) => galleries.includes(mention.source)),
    )
    .filter(
      (row) =>
        /^(?:Web|Mobile|iOS|Android|App|Website|UI|UX)\s/u.test(row.name) ||
        /\s(?:Designs?|UI|UX|Apps?|Web|Mobile|Examples?|Inspiration|for Websites?|for Web Apps?|for Mobile(?: Apps?)?|in Mobile Apps?)$/u.test(
          row.name,
        ),
    )
    .map((row) => row.name)
  const holdingAMarketingWord = inventory.rows
    .filter((row) =>
      row.sources.every((mention) => galleries.includes(mention.source)),
    )
    .filter((row) =>
      /\b(?:Designs?|Designers?|UI|UX|Apps?|Websites?|Agency|Services|Examples?|Inspiration)\b/u.test(
        row.name,
      ),
    )
    .map((row) => row.name)
  const rowsOfTheAuditsExamples = [
    rowOfPage('https://mobbin.com/explore/mobile/ui-elements/tooltip'),
    rowOfPage('https://mobbin.com/explore/mobile/ui-elements/ux-carousel'),
    rowOfPage('https://mobbin.com/explore/mobile/ui-elements/app-badges'),
    rowOfPage('https://mobbin.com/explore/web/flows/search-ux'),
    rowOfPage('https://mobbin.com/explore/web/ui-elements/refresh-button'),
    rowOfPage('https://mobbin.com/explore/mobile/screens/streak'),
    rowOfPage('https://mobbin.com/explore/web/screens/log-dashboard'),
    rowOfPage('https://mobbin.com/explore/mobile/ui-elements/toggle-login'),
    rowOfPage('https://mobbin.com/explore/mobile/flows/logging-in'),
    rowOfPage(
      'https://mobbin.com/explore/web/screens/restaurant-website-design-agency',
    ),
    rowOfPage(
      'https://mobbin.com/explore/mobile/screens/mobile-ux-design-services',
    ),
  ]

  // Assert
  expect(decorated).toEqual([])
  expect(holdingAMarketingWord).toEqual([
    'Design Editing',
    'Design Systems',
    'Services section',
  ])
  expect(rowsOfTheAuditsExamples).toEqual([
    'Tooltip',
    'Carousel',
    'Badge',
    'Search',
    'Refresh Button',
    'Streak Tracker',
    'Log Dashboard',
    'Toggle Login',
    'Login',
    undefined,
    undefined,
  ])
})

test('a row whose name begins in lower case is a name written as code, as MDN writes it or with a mark of code in its first word ("color-mix()", "sRGB"), never a cut heading such as "or Log Dashboard Designs" (#469)', () => {
  // Arrange
  const inventory = readInventory()

  // Act
  const lowerCase = inventory.rows.filter((row) => /^\p{Ll}/u.test(row.name))
  const proseInLowerCase = lowerCase
    .filter(
      (row) =>
        !row.sources.some(
          (mention) =>
            mention.source === 'mdn' && (mention.name ?? row.name) === row.name,
        ),
    )
    .filter((row) => !/[-().<>:@]|.\p{Lu}/u.test(row.name.split(' ')[0] ?? ''))
    .map((row) => row.name)

  // Assert
  expect(lowerCase).toHaveLength(673)
  expect(proseInLowerCase).toEqual([])
})

test("the element <address> and Mobbin's Address screen stand in two rows, and <em> never leads to the unit Em: a name MDN writes as code is one row with another source's name only when both name one kind of thing (#469)", () => {
  // Arrange
  const catalog = catalogOnce()
  const inventory = readInventory()
  const rowNamed = (name: string) =>
    inventory.rows.find((row) => row.name === name)

  // Act
  const addressElement = rowNamed('<address>')
  const addressScreen = rowNamed('Address')
  const emElement = rowNamed('<em>')
  const emUnit = rowNamed('Em')

  // Assert
  expect(addressElement?.sources.map((mention) => mention.url)).toEqual([
    'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/address',
  ])
  expect(addressScreen?.sources.map((mention) => mention.url)).toEqual([
    'https://mobbin.com/explore/mobile/screens/location-address',
  ])
  expect(
    emElement === undefined
      ? ['no row']
      : entriesCalled(catalog, namesOf(emElement)),
  ).toEqual([])
  expect(
    emUnit === undefined
      ? ['no row']
      : entriesCalled(catalog, namesOf(emUnit)).map((entry) => entry.id),
  ).toEqual(['em'])
})

test('the names v0\'s template categories hold are the names its page writes: "E-commerce" and "Blog & Portfolio", never "Ecommerce storefront" or "Portfolio page" (#469)', () => {
  // Arrange
  const inventory = readInventory()

  // Act
  const namesOfV0 = inventory.rows
    .flatMap((row) =>
      row.sources
        .filter((mention) => mention.source === 'v0-templates')
        .map((mention) => mention.name ?? row.name),
    )
    .toSorted()
  const rowsOfNamesNoSourceHolds = inventory.rows
    .filter((row) =>
      ['Ecommerce storefront', 'Portfolio page', 'Sign-in page'].includes(
        row.name,
      ),
    )
    .map((row) => row.name)

  // Assert
  expect(namesOfV0).toEqual([
    'Animations',
    'Blog & Portfolio',
    'Blog & Portfolio',
    'Dashboards',
    'Design Systems',
    'E-commerce',
    'Landing Pages',
    'Layouts',
    'Login & Sign Up',
    'Login & Sign Up',
  ])
  expect(rowsOfNamesNoSourceHolds).toEqual([])
})

test("Refero's three lists and the Dribbble tags the site's picks cite are sources of rows, read in a headless browser with no sign-in, and neither stands among the unreadable sources (#514)", () => {
  // Arrange
  const inventory = readInventory()
  const mentionsOf = (source: string) =>
    inventory.rows.flatMap((row) =>
      row.sources
        .filter((mention) => mention.source === source)
        .map((mention) => ({
          row: row.name,
          name: mention.name ?? row.name,
          url: mention.url,
        })),
    )

  // Act
  const referoPagesByList = Object.fromEntries(
    [
      'https://refero.design/pagetypes',
      'https://refero.design/patterns',
      'https://refero.design/elements',
    ].map((list) => [
      list,
      mentionsOf('refero').filter((mention) => mention.url === list).length,
    ]),
  )
  const drawerOfRefero = mentionsOf('refero').find(
    (mention) => mention.row === 'Drawer',
  )
  const tagsOfDribbble = mentionsOf('dribbble')
    .map((mention) => `${mention.row} | ${mention.url}`)
    .toSorted()
  const unreadable = inventory.unreadableSources.map((source) => source.id)

  // Assert
  expect(referoPagesByList).toEqual({
    'https://refero.design/pagetypes': 41,
    'https://refero.design/patterns': 83,
    'https://refero.design/elements': 68,
  })
  expect(drawerOfRefero).toEqual({
    row: 'Drawer',
    name: 'Sidebar & Drawer',
    url: 'https://refero.design/elements',
  })
  expect(tagsOfDribbble).toEqual([
    'Bento | https://dribbble.com/tags/bento',
    'Command Palette | https://dribbble.com/tags/command_palette',
    'Dark mode | https://dribbble.com/tags/dark_mode',
    'Empty State | https://dribbble.com/tags/empty_state',
    'Microinteraction | https://dribbble.com/tags/micro_interaction',
    'Pricing page | https://dribbble.com/tags/pricing_page',
    'Settings | https://dribbble.com/tags/settings',
  ])
  expect(unreadable).not.toContain('refero')
  expect(unreadable).not.toContain('dribbble')
})

test("the names of the owner's captures and trials are rows: the file says so, and every entry the source ledger sends a capture, a trial's file or a session to is named by a row (#470)", () => {
  // Arrange
  const catalog = catalogOnce()
  const inventory = readInventory()
  const ledger = readSourceLedger()
  const entryOfVariant = new Map(
    catalog.variants.map((variant) => [variant.id, variant.entry]),
  )

  // Act
  const entriesOfCapturesAndTrials = new Set([
    ...ledger.sessions.map((session) => session.entry),
    ...ledger.files.flatMap((file) =>
      file.to.kind === 'variant'
        ? [entryOfVariant.get(file.to.variant) ?? file.to.variant]
        : file.to.kind === 'check'
          ? [file.to.entry]
          : [],
    ),
  ])
  const entriesNamedByARow = new Set(
    inventory.rows.flatMap((row) =>
      entriesCalled(catalog, namesOf(row)).map((entry) => entry.id),
    ),
  )
  const entriesNoRowNames = [...entriesOfCapturesAndTrials].filter(
    (entry) => !entriesNamedByARow.has(entry),
  )

  // Assert
  expect(inventory.capturesAndTrials).toMatch(/lib\/source-ledger\.json/u)
  expect(entriesOfCapturesAndTrials.size).toBeGreaterThan(0)
  expect(entriesNoRowNames).toEqual([])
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
      : entriesCalled(catalog, namesOf(captionsRow)).map((entry) => entry.id)
  const cartDestinations =
    cartRow === undefined
      ? []
      : entriesCalled(catalog, namesOf(cartRow)).map((entry) => entry.id)

  // Assert
  expect(captionsRow?.spellings).toContain('CART')
  expect(captionsDestinations).toEqual(['captions'])
  expect(cartDestinations).toEqual(['shopping-cart-page'])
})

test('matches all-caps acronyms only against all-caps acronyms and code only against code, while still folding case and punctuation on ordinary names (#54, #469)', () => {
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
  const fabDestinations = entriesCalled(catalog, namesOf(fabRow)).map(
    (entry) => entry.id,
  )
  const cartAcronymDestinations = entriesCalled(
    catalog,
    namesOf(cartAcronymRow),
  ).map((entry) => entry.id)
  const checks = [
    namesMatch('CART', 'Cart'),
    namesMatch('CART', 'CART'),
    namesMatch('Box shadow', 'box-shadow'),
    namesMatch('Side sheets', 'SIDE SHEETS'),
    namesMatch('<em>', 'Em'),
    namesMatch('@media', '@media'),
    namesMatch('log()', 'Log'),
  ]

  // Assert
  expect(fabDestinations).toEqual(['floating-action-button'])
  expect(cartAcronymDestinations).toEqual([])
  expect(checks).toEqual([false, true, true, true, false, true, false])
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
  const destinations = entriesCalled(catalog, namesOf(row))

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
  const destinations = entriesCalled(catalog, namesOf(row))

  // Assert
  expect(destinations).toEqual([])
})

test('a CSS property written like a word leads to no entry of another kind: white-space, text-box, rule and cursor lead nowhere, while box-shadow, font-size, line-height and mix-blend-mode keep their entries (#738)', () => {
  // Arrange
  const catalog = catalogOnce()
  const inventory = readInventory()
  const destinationOfRow = (name: string): string => {
    const row = inventory.rows.find((candidate) => candidate.name === name)
    return row === undefined
      ? 'no row'
      : (destinationOf(catalog, row)?.id ?? 'no entry')
  }

  // Act
  const otherKinds = {
    'white-space': destinationOfRow('white-space'),
    'text-box': destinationOfRow('text-box'),
    rule: destinationOfRow('rule'),
    cursor: destinationOfRow('cursor'),
  }
  const ownKinds = {
    'box-shadow': destinationOfRow('box-shadow'),
    'font-size': destinationOfRow('font-size'),
    'line-height': destinationOfRow('line-height'),
    'mix-blend-mode': destinationOfRow('mix-blend-mode'),
  }

  // Assert
  expect(otherKinds).toEqual({
    'white-space': 'no entry',
    'text-box': 'no entry',
    rule: 'no entry',
    cursor: 'no entry',
  })
  expect(ownKinds).toEqual({
    'box-shadow': 'box-shadow',
    'font-size': 'font-size',
    'line-height': 'line-height',
    'mix-blend-mode': 'blend-mode',
  })
})

test('a row whose spellings two entries carry leads to the one its own name names: Divider to Divider and not to Rule, Segmented Control to Segmented control and not to Toggle group (#809)', () => {
  // Arrange
  const catalog = catalogOnce()
  const inventory = readInventory()
  const destinationOfRow = (name: string): string => {
    const row = inventory.rows.find((candidate) => candidate.name === name)
    return row === undefined
      ? 'no row'
      : (destinationOf(catalog, row)?.id ?? 'no entry')
  }

  // Act
  const destinations = {
    Divider: destinationOfRow('Divider'),
    'Segmented Control': destinationOfRow('Segmented Control'),
    'Scroll View': destinationOfRow('Scroll View'),
    Accordion: destinationOfRow('Accordion'),
  }

  // Assert
  expect(destinations).toEqual({
    Divider: 'divider',
    'Segmented Control': 'segmented-control',
    'Scroll View': 'scroll-view',
    Accordion: 'accordion',
  })
})

test("a row whose names two entries carry, neither as its title nor as the row's own name, leads to neither: the names cannot tell the thing", () => {
  // Arrange
  const catalog = catalogOnce()
  const row: InventoryRow = {
    name: 'Wheel of numbers',
    category: 'animation',
    spellings: ['Rolling digits', 'Animated counter'],
    sources: [{ source: 'vocab-design', url: 'https://vocab.design/' }],
  }

  // Act
  const named = entriesCalled(catalog, namesOf(row)).map((entry) => entry.id)
  const destination = destinationOf(catalog, row)

  // Assert
  expect(named).toEqual(['count-up', 'odometer'])
  expect(destination).toBeUndefined()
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
