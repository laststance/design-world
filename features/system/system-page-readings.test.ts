import { expect, test } from 'vitest'

import { entryById, loadCatalog } from '../../lib/catalog.ts'
import type { Catalog, System } from '../../lib/catalog.ts'
import { entriesCalled, readInventory } from '../../lib/inventory.ts'
import {
  entrySystemNamesOf,
  systemNamesOf,
  systemsWithNoEquivalentOf,
} from '../../lib/system-names.ts'
import {
  ENTRIES_READ_IN_EVERY_SYSTEM,
  SYSTEM_PAGE_READINGS,
} from '../../lib/system-page-readings.ts'

import { atlasNamesOf, namesWithNoEntryOf } from './system-atlas.ts'

/** The catalog, read once for the whole file: a read of all the content takes seconds under coverage in CI. */
let catalogOfTheFile: Catalog | undefined

/**
 * Reads the site's catalog the first time a test asks, and hands the same catalog to every later test.
 *
 * @returns The catalog of the checkout's content.
 */
function catalogOnce(): Catalog {
  catalogOfTheFile ??= loadCatalog()
  return catalogOfTheFile
}

/**
 * Finds a system of the site by its id, failing the test where the site has no such system.
 *
 * @param catalog - The catalog.
 * @param id - The system's id.
 * @returns The system.
 */
function systemWithId(catalog: Catalog, id: string): System {
  const system = catalog.systems.find((candidate) => candidate.id === id)
  // A test names a system the site has
  if (system === undefined) {
    throw new Error(`No system ${id}`)
  }
  return system
}

/**
 * Finds where a system's name leads on its page: the entry's id, or "no entry".
 *
 * @param catalog - The catalog.
 * @param systemId - The system's id.
 * @param name - The name, as the system's page writes it.
 * @returns The entry ids of every page of the system with that name.
 */
function whereNameLeads(
  catalog: Catalog,
  systemId: string,
  name: string,
): string[] {
  return systemNamesOf(
    catalog,
    readInventory().rows,
    systemWithId(catalog, systemId),
  )
    .filter((systemName) => systemName.name === name)
    .map((systemName) => systemName.entry?.id ?? 'no entry')
}

test('no name stands under two entries on any system page: Primer\'s "SegmentedControl", Apple\'s "Scroll views" and Material Design\'s "Divider" each lead to one entry (#809)', () => {
  // Arrange
  const catalog = catalogOnce()
  const { rows } = readInventory()

  // Act
  const namesUnderTwoEntries = catalog.systems.flatMap((system) => {
    const entriesOfName = new Map<string, string[]>()
    // Each entry row of the page files its names
    for (const { entryId, calledBy } of atlasNamesOf(catalog, rows, system)) {
      // A name listed under an entry joins that name's entries
      for (const name of calledBy) {
        entriesOfName.set(name, [...(entriesOfName.get(name) ?? []), entryId])
      }
    }
    return [...entriesOfName]
      .filter(([, entryIds]) => entryIds.length > 1)
      .map(
        ([name, entryIds]) => `${system.id}: ${name} -> ${entryIds.join(', ')}`,
      )
  })

  // Assert
  expect(namesUnderTwoEntries).toEqual([])
})

test("each name the four reviews list leads to the entry of the thing its system's own page shows, or to none: Navigation bar to Bottom navigation, Label to Tag, PageHeader to none (#809)", () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const destinations = {
    materialNavigationBar: whereNameLeads(
      catalog,
      'material-design',
      'Navigation bar',
    ),
    materialTextFields: whereNameLeads(
      catalog,
      'material-design',
      'Text fields',
    ),
    materialDivider: whereNameLeads(catalog, 'material-design', 'Divider'),
    primerLabel: whereNameLeads(catalog, 'primer', 'Label'),
    primerPageHeader: whereNameLeads(catalog, 'primer', 'PageHeader'),
    primerSegmentedControl: whereNameLeads(
      catalog,
      'primer',
      'SegmentedControl',
    ),
    appleScrollViews: whereNameLeads(catalog, 'apple-hig', 'Scroll views'),
    appleTextFields: whereNameLeads(catalog, 'apple-hig', 'Text fields'),
    appleDarkMode: whereNameLeads(catalog, 'apple-hig', 'Dark Mode'),
    appleLabels: whereNameLeads(catalog, 'apple-hig', 'Labels'),
    atlassianPageHeader: whereNameLeads(
      catalog,
      'atlassian-design-system',
      'Page header',
    ),
    atlassianGrid: whereNameLeads(catalog, 'atlassian-design-system', 'Grid'),
    bootstrapDropdowns: whereNameLeads(catalog, 'bootstrap', 'Dropdowns'),
    astryxStepper: whereNameLeads(catalog, 'astryx', 'Stepper'),
  }

  // Assert
  expect(destinations).toEqual({
    materialNavigationBar: ['bottom-navigation'],
    materialTextFields: ['text-input'],
    materialDivider: ['divider'],
    primerLabel: ['tag'],
    primerPageHeader: ['no entry'],
    primerSegmentedControl: ['segmented-control'],
    appleScrollViews: ['scroll-view'],
    appleTextFields: ['text-input'],
    appleDarkMode: ['dark-mode'],
    appleLabels: ['no entry'],
    atlassianPageHeader: ['no entry'],
    atlassianGrid: ['layout-grid'],
    bootstrapDropdowns: ['dropdown-menu'],
    astryxStepper: ['steps'],
  })
})

test('a system page lists, without a link, the names its pages give things the Atlas has no entry for, with what each shows (#809, #827)', () => {
  // Arrange
  const catalog = catalogOnce()
  const { rows } = readInventory()

  // Act
  const namesWithNoEntry = Object.fromEntries(
    catalog.systems.map((system) => [
      system.id,
      namesWithNoEntryOf(catalog, rows, system).map(({ name }) => name),
    ]),
  )

  // Assert
  expect(namesWithNoEntry).toEqual({
    airbnb: [],
    'apple-hig': ['Labels', 'Loading', 'Notifications'],
    astryx: [],
    'atlassian-design-system': ['Page header', 'Progress indicator', 'Tile'],
    bootstrap: [],
    'liquid-glass': [],
    'material-design': [],
    primer: ['Notification messaging', 'PageHeader'],
  })
})

test('every page read is a page of a design system the site introduces, and every entry it leads to or shows besides is live and another', () => {
  // Arrange
  const catalog = catalogOnce()
  const { rows } = readInventory()
  const systemPages = new Set([
    ...catalog.systems.flatMap((system) => system.names.map(({ url }) => url)),
    ...rows.flatMap((row) =>
      row.sources
        .filter((mention) =>
          catalog.systems.some(
            (system) => system.inventorySource === mention.source,
          ),
        )
        .map((mention) => mention.url),
    ),
  ])

  // Act
  const pagesOfNoSystem = [...SYSTEM_PAGE_READINGS.keys()].filter(
    (url) => !systemPages.has(url),
  )
  const entriesNotLive = [...SYSTEM_PAGE_READINGS.values()].flatMap(
    ({ entry, alsoShows = [] }) =>
      [...(entry === null ? [] : [entry]), ...alsoShows].filter(
        (id) => entryById(catalog, id) === undefined,
      ),
  )
  const shownTwice = [...SYSTEM_PAGE_READINGS].flatMap(
    ([url, { entry, alsoShows = [] }]) =>
      entry !== null && alsoShows.includes(entry) ? [url] : [],
  )

  // Assert
  expect(SYSTEM_PAGE_READINGS.size).toBe(72)
  expect(pagesOfNoSystem).toEqual([])
  expect(entriesNotLive).toEqual([])
  expect(shownTwice).toEqual([])
})

test('an entry page lists what each design system calls the thing, from the same names as the system pages: Bottom navigation is Apple\'s and Liquid Glass\'s "Tab bars" and Material Design\'s "Navigation bar" (#480)', () => {
  // Arrange
  const catalog = catalogOnce()
  const { rows } = readInventory()

  // Act
  const bottomNavigation = entrySystemNamesOf(catalog, rows, {
    id: 'bottom-navigation',
  }).map(({ name, systemTitle }) => `${systemTitle}: ${name}`)
  const textInput = entrySystemNamesOf(catalog, rows, { id: 'text-input' }).map(
    ({ name, systemTitle }) => `${systemTitle}: ${name}`,
  )
  const siteHeader = entrySystemNamesOf(catalog, rows, { id: 'site-header' })

  // Assert
  expect(bottomNavigation).toEqual([
    'Apple Human Interface Guidelines: Tab bars',
    'Liquid Glass: Tab bars',
    'Material Design: Navigation bar',
  ])
  expect(textInput).toEqual([
    'Apple Human Interface Guidelines: Text fields',
    'Astryx: Text Input',
    'Atlassian Design System: Text field',
    'Bootstrap: Form controls',
    'Material Design: Text fields',
    'Primer: TextInput',
  ])
  expect(siteHeader).toEqual([])
})

test('each name that issue #827 lists leads to the entry of what its own page shows: Dialogs and Dialog to Modal, Flag to Toast, Placeholders to Skeleton and not to Placeholder (#827)', () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const destinations = {
    materialDialogs: whereNameLeads(catalog, 'material-design', 'Dialogs'),
    materialSideSheets: whereNameLeads(
      catalog,
      'material-design',
      'Side sheets',
    ),
    materialNavigationDrawer: whereNameLeads(
      catalog,
      'material-design',
      'Navigation drawer',
    ),
    materialExtendedFab: whereNameLeads(
      catalog,
      'material-design',
      'Extended FAB',
    ),
    materialLoadingIndicator: whereNameLeads(
      catalog,
      'material-design',
      'Loading indicator',
    ),
    materialSearch: whereNameLeads(catalog, 'material-design', 'Search'),
    primerDialog: whereNameLeads(catalog, 'primer', 'Dialog'),
    primerActionMenu: whereNameLeads(catalog, 'primer', 'ActionMenu'),
    primerCounterLabel: whereNameLeads(catalog, 'primer', 'CounterLabel'),
    primerTruncate: whereNameLeads(catalog, 'primer', 'Truncate'),
    primerSkeletonBox: whereNameLeads(catalog, 'primer', 'SkeletonBox'),
    primerSkeletonText: whereNameLeads(catalog, 'primer', 'SkeletonText'),
    primerSkeletonAvatar: whereNameLeads(catalog, 'primer', 'SkeletonAvatar'),
    primerTextInputWithTokens: whereNameLeads(
      catalog,
      'primer',
      'TextInputWithTokens',
    ),
    primerUnderlineNav: whereNameLeads(catalog, 'primer', 'UnderlineNav'),
    atlassianFlag: whereNameLeads(catalog, 'atlassian-design-system', 'Flag'),
    atlassianSectionMessage: whereNameLeads(
      catalog,
      'atlassian-design-system',
      'Section message',
    ),
    atlassianInlineDialog: whereNameLeads(
      catalog,
      'atlassian-design-system',
      'Inline dialog',
    ),
    atlassianPopup: whereNameLeads(catalog, 'atlassian-design-system', 'Popup'),
    atlassianRange: whereNameLeads(catalog, 'atlassian-design-system', 'Range'),
    atlassianDateTimePicker: whereNameLeads(
      catalog,
      'atlassian-design-system',
      'Date time picker',
    ),
    atlassianSpotlight: whereNameLeads(
      catalog,
      'atlassian-design-system',
      'Spotlight',
    ),
    appleContextMenus: whereNameLeads(catalog, 'apple-hig', 'Context menus'),
    appleTheMenuBar: whereNameLeads(catalog, 'apple-hig', 'The menu bar'),
    appleTabViews: whereNameLeads(catalog, 'apple-hig', 'Tab views'),
    appleDisclosureControls: whereNameLeads(
      catalog,
      'apple-hig',
      'Disclosure controls',
    ),
    appleRatingIndicators: whereNameLeads(
      catalog,
      'apple-hig',
      'Rating indicators',
    ),
    bootstrapChecksAndRadios: whereNameLeads(
      catalog,
      'bootstrap',
      'Checks and radios',
    ),
    bootstrapCollapse: whereNameLeads(catalog, 'bootstrap', 'Collapse'),
    bootstrapListGroup: whereNameLeads(catalog, 'bootstrap', 'List group'),
    bootstrapNavsAndTabs: whereNameLeads(catalog, 'bootstrap', 'Navs and tabs'),
    bootstrapRange: whereNameLeads(catalog, 'bootstrap', 'Range'),
    bootstrapPlaceholders: whereNameLeads(catalog, 'bootstrap', 'Placeholders'),
    bootstrapShadows: whereNameLeads(catalog, 'bootstrap', 'Shadows'),
    bootstrapGridSystem: whereNameLeads(catalog, 'bootstrap', 'Grid system'),
    bootstrapVerticalRule: whereNameLeads(
      catalog,
      'bootstrap',
      'Vertical rule',
    ),
  }

  // Assert
  expect(destinations).toEqual({
    materialDialogs: ['modal'],
    materialSideSheets: ['drawer'],
    materialNavigationDrawer: ['drawer'],
    materialExtendedFab: ['floating-action-button'],
    materialLoadingIndicator: ['spinner'],
    materialSearch: ['search-field'],
    primerDialog: ['modal'],
    primerActionMenu: ['dropdown-menu'],
    primerCounterLabel: ['badge'],
    primerTruncate: ['text-truncation'],
    primerSkeletonBox: ['skeleton'],
    primerSkeletonText: ['skeleton'],
    primerSkeletonAvatar: ['skeleton'],
    primerTextInputWithTokens: ['token-field'],
    primerUnderlineNav: ['tabs'],
    atlassianFlag: ['toast'],
    atlassianSectionMessage: ['callout'],
    atlassianInlineDialog: ['popover'],
    atlassianPopup: ['popover'],
    atlassianRange: ['slider'],
    atlassianDateTimePicker: ['date-picker'],
    atlassianSpotlight: ['product-tour'],
    appleContextMenus: ['context-menu'],
    appleTheMenuBar: ['menu-bar'],
    appleTabViews: ['tabs'],
    appleDisclosureControls: ['disclosure'],
    appleRatingIndicators: ['rating'],
    bootstrapChecksAndRadios: ['checkbox'],
    bootstrapCollapse: ['disclosure'],
    bootstrapListGroup: ['list'],
    bootstrapNavsAndTabs: ['tabs'],
    bootstrapRange: ['slider'],
    bootstrapPlaceholders: ['skeleton'],
    bootstrapShadows: ['box-shadow'],
    bootstrapGridSystem: ['layout-grid'],
    bootstrapVerticalRule: ['divider'],
  })
})

test("a name spelled as the plural of another entry's name leads where its own page says, never where the spelling points: Apple's Materials to Visual effect material and not to Material Design, Notifications to no entry and not to Alert (#827)", () => {
  // Arrange
  const catalog = catalogOnce()

  // Act
  const destinations = {
    appleMaterials: whereNameLeads(catalog, 'apple-hig', 'Materials'),
    appleNotifications: whereNameLeads(catalog, 'apple-hig', 'Notifications'),
    appleWindows: whereNameLeads(catalog, 'apple-hig', 'Windows'),
    applePathControls: whereNameLeads(catalog, 'apple-hig', 'Path controls'),
    appleDockMenus: whereNameLeads(catalog, 'apple-hig', 'Dock menus'),
    appleHomeScreenQuickActions: whereNameLeads(
      catalog,
      'apple-hig',
      'Home Screen quick actions',
    ),
  }

  // Assert
  expect(destinations).toEqual({
    appleMaterials: ['visual-effect-material'],
    appleNotifications: ['no entry'],
    appleWindows: ['window'],
    applePathControls: ['path-bar'],
    appleDockMenus: ['app-shortcut'],
    appleHomeScreenQuickActions: ['app-shortcut'],
  })
})

/**
 * Writes a name the way a plural is set aside: each word lowercase, a final "ies" as "y", a final "es" after s, x, ch or
 * sh dropped and a final "s" dropped (but "ss"), and the words joined with nothing between, so that "Context menus" and
 * "Context menu" are one name.
 *
 * @param name - A name as a system or an entry writes it.
 * @returns The name to compare by.
 */
function withoutPlurals(name: string): string {
  return name
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .map((word) =>
      word
        .replace(/ies$/u, 'y')
        .replace(/(?<=s|x|ch|sh)es$/u, '')
        .replace(/(?<!s)s$/u, ''),
    )
    .join('')
}

test('no design system\'s name leads nowhere while, but for a plural, it is the name of a live entry, unless its page was read: a reader who knows Apple\'s "Windows" or Material Design\'s "Dialogs" reaches the thing (#827)', () => {
  // Arrange
  const catalog = catalogOnce()
  const { rows } = readInventory()
  const entryOfName = new Map(
    catalog.entries.flatMap((entry) =>
      [entry.title, ...entry.otherNames, ...(entry.kinds ?? [])].map(
        (name) => [withoutPlurals(name), entry.id] as const,
      ),
    ),
  )

  // Act
  const unreadNames = catalog.systems.flatMap((system) =>
    systemNamesOf(catalog, rows, system)
      .filter(
        ({ name, url, entry }) =>
          entry === undefined &&
          !SYSTEM_PAGE_READINGS.has(url) &&
          entryOfName.has(withoutPlurals(name)),
      )
      .map(
        ({ name }) =>
          `${system.id}: ${name} (${entryOfName.get(withoutPlurals(name)) ?? ''})`,
      ),
  )

  // Assert
  expect(unreadNames).toEqual([])
})

test("an entry looked for in every system says which of the five systems whose whole index the inventory reads have no equivalent: Toast has none in Apple's guidelines or in Primer (#827)", () => {
  // Arrange
  const catalog = catalogOnce()
  const { rows } = readInventory()

  // Act
  const noEquivalent = Object.fromEntries(
    [...ENTRIES_READ_IN_EVERY_SYSTEM].map((id) => [
      id,
      systemsWithNoEquivalentOf(catalog, rows, { id }),
    ]),
  )
  const modal = systemsWithNoEquivalentOf(catalog, rows, { id: 'modal' })

  // Assert
  expect(noEquivalent).toEqual({
    'date-picker': ['Bootstrap', 'Primer'],
    disclosure: ['Atlassian Design System', 'Material Design'],
    'floating-action-button': [
      'Apple Human Interface Guidelines',
      'Atlassian Design System',
      'Bootstrap',
      'Primer',
    ],
    rating: [
      'Atlassian Design System',
      'Bootstrap',
      'Material Design',
      'Primer',
    ],
    skeleton: ['Material Design'],
    slider: ['Primer'],
    toast: ['Apple Human Interface Guidelines', 'Primer'],
  })
  expect(modal).toEqual([])
})

test('a system said to have no equivalent has no name that leads to the entry and no page read to show it, and every entry said to be looked for is live (#827)', () => {
  // Arrange
  const catalog = catalogOnce()
  const { rows } = readInventory()

  // Act
  const claimsAgainstTheReadings = [...ENTRIES_READ_IN_EVERY_SYSTEM].flatMap(
    (id) =>
      catalog.systems
        .filter(({ title }) =>
          systemsWithNoEquivalentOf(catalog, rows, { id }).includes(title),
        )
        .filter((system) =>
          systemNamesOf(catalog, rows, system).some(
            ({ url, entry }) =>
              entry?.id === id ||
              SYSTEM_PAGE_READINGS.get(url)?.alsoShows?.includes(id) === true,
          ),
        )
        .map((system) => `${id}: ${system.id}`),
  )
  const entriesNotLive = [...ENTRIES_READ_IN_EVERY_SYSTEM].filter(
    (id) => entryById(catalog, id) === undefined,
  )

  // Assert
  expect(claimsAgainstTheReadings).toEqual([])
  expect(entriesNotLive).toEqual([])
})

test('an entry page lists the names of #827\'s readings too: Modal is Material Design\'s "Dialogs" and Primer\'s "Dialog", Toast is Atlassian\'s "Flag" (#827)', () => {
  // Arrange
  const catalog = catalogOnce()
  const { rows } = readInventory()

  // Act
  const modal = entrySystemNamesOf(catalog, rows, { id: 'modal' }).map(
    ({ name, systemTitle }) => `${systemTitle}: ${name}`,
  )
  const toast = entrySystemNamesOf(catalog, rows, { id: 'toast' }).map(
    ({ name, systemTitle }) => `${systemTitle}: ${name}`,
  )

  // Assert
  expect(modal).toEqual([
    'Apple Human Interface Guidelines: Modality',
    'Astryx: Dialog',
    'Atlassian Design System: Modal dialog',
    'Bootstrap: Modal',
    'Material Design: Dialogs',
    'Primer: Dialog',
  ])
  expect(toast).toEqual([
    'Astryx: Toast',
    'Atlassian Design System: Flag',
    'Bootstrap: Toasts',
    'Material Design: Snackbar',
  ])
})

// protects=a reader who knows Atlassian's spotlight by its new name or by the old, deprecated one lands on one entry, the
// thing it is (#835); fails_when=either name leads elsewhere on the Atlassian system page or the entry page, or an entry
// goes by "Onboarding (spotlight)" again; no_claim=the search's ranking, which `pnpm search:dev --system-names` measures
test('Atlassian\'s "Spotlight" and its deprecated "Onboarding (spotlight)" both stand under Product tour, on the Atlassian system page and on the entry page, and no entry goes by the old name (#835)', () => {
  // Arrange
  const catalog = catalogOnce()
  const { rows } = readInventory()
  const atlassian = systemWithId(catalog, 'atlassian-design-system')

  // Act
  const onSystemPage = atlasNamesOf(catalog, rows, atlassian).find(
    ({ entryId }) => entryId === 'product-tour',
  )?.calledBy
  const onEntryPage = entrySystemNamesOf(catalog, rows, {
    id: 'product-tour',
  }).map(({ name, systemTitle }) => `${systemTitle}: ${name}`)
  const entriesGoingByTheOldName = entriesCalled(catalog, [
    'Onboarding (spotlight)',
  ]).map(({ id }) => id)

  // Assert
  expect(onSystemPage).toEqual(['Onboarding (spotlight)', 'Spotlight'])
  expect(onEntryPage).toEqual([
    'Atlassian Design System: Onboarding (spotlight)',
    'Atlassian Design System: Spotlight',
  ])
  expect(entriesGoingByTheOldName).toEqual([])
})
