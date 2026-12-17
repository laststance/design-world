import { chromium, expect, test } from '@playwright/test'
import type { Browser, Locator, Page } from '@playwright/test'

import { measureHitAreas } from './hit-area.ts'
import { holdThePageClock, turnThePageClock } from './page-clock.ts'
import { pressTab } from './tab-key.ts'

/** The eight specimens of the search and pickers group: each needs script, so each has its page. */
const INLINE_PAGE = '/specimens/inline-autocomplete--completion-list-caret'
const CENTERED_PAGE = '/specimens/search-field--centered-enter-hint'
const EXPANDING_PAGE = '/specimens/search-field--expanding-header-field'
const UPWARD_PAGE = '/specimens/combobox--upward-list-add-chip'
const OVERRIDES_PAGE = '/specimens/popover--overrides-panel-with-apply'
const PALETTE_PAGE = '/specimens/donut-chart--palette-menu-with-ramps'
const STYLE_PAGE = '/specimens/choice-cards--style-picker-with-previews'

/** The style picker asked open: the page arrives shut (`v1-scan-S01-11`), and the address gives the open dialog. */
const STYLE_PAGE_OPEN = `${STYLE_PAGE}?state=open`
const BILLING_PAGE = '/specimens/choice-cards--billing-period-bar'

/** Every page of the group, for the checks that hold for each. */
const ALL_PAGES = [
  INLINE_PAGE,
  CENTERED_PAGE,
  EXPANDING_PAGE,
  UPWARD_PAGE,
  OVERRIDES_PAGE,
  PALETTE_PAGE,
  // The palette menu asked open: the page arrives shut, and its rows are measured here
  `${PALETTE_PAGE}?state=open`,
  STYLE_PAGE,
  STYLE_PAGE_OPEN,
  // The header field asked open: the page arrives shut (`v1-scan-S04-1`)
  `${EXPANDING_PAGE}?state=open`,
  BILLING_PAGE,
] as const

/** The windows the specimens must hold in without a sideways scroll: the stage's narrowest, a phone, a tablet, a laptop. */
const WIDTHS = [
  { width: 342, height: 844 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
] as const

/** The Blink settings that make a browser's one pointer a touch screen: `(any-pointer: coarse)` and no hover. */
const TOUCH_SCREEN = {
  args: [
    '--blink-settings=primaryPointerType=2,availablePointerTypes=2,primaryHoverType=1,availableHoverTypes=1',
  ],
}

/** A touch screen as a test uses it: its page, which the test closes with {@link TouchScreen.close}. */
interface TouchScreen {
  /** The page, open on the specimen. */
  readonly page: Page
  /** Closes the browser. */
  readonly close: () => Promise<void>
}

/**
 * Opens a specimen and waits until its island has run.
 *
 * @param page - The page.
 * @param address - The specimen page's address, with `?state=closed` to start without the popup that its still shows.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Opens a specimen on a touch screen: a Chromium whose one pointer is a finger, in a mobile window of the given width.
 * It launches a browser of its own, because those settings belong to a launch, not to a context.
 *
 * @param baseURL - Where the suite's server answers, which the config gives every test.
 * @param address - The specimen page's address.
 * @param size - The window's width and height.
 * @returns The touch screen.
 */
async function openOnTouchScreen(
  baseURL: string | undefined,
  address: string,
  size: { readonly width: number; readonly height: number },
): Promise<TouchScreen> {
  const browser: Browser = await chromium.launch(TOUCH_SCREEN)
  const context = await browser.newContext({
    baseURL,
    viewport: size,
    hasTouch: true,
    isMobile: true,
  })
  const page = await context.newPage()
  await openSpecimen(page, address)
  return {
    page,
    close: async (): Promise<void> => {
      await browser.close()
    },
  }
}

/**
 * Reads how far the page and its scrolling main reach beyond their window, sideways.
 *
 * @param page - The page.
 * @returns The overflow in pixels; zero or less means none.
 */
async function sidewaysOverflow(page: Page): Promise<number> {
  return page.evaluate(() => {
    const scroller = document.querySelector('main')
    return Math.max(
      document.documentElement.scrollWidth - window.innerWidth,
      (scroller?.scrollWidth ?? 0) - (scroller?.clientWidth ?? 0),
    )
  })
}

/**
 * Reads the box of an element that must be on the page.
 *
 * @param target - The element.
 * @returns Its box.
 * @throws When the element has no box.
 */
async function boxOf(
  target: Locator,
): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await target.boundingBox()
  // An element with no box is not drawn, which the test must show
  if (box === null) {
    throw new Error('The element has no box.')
  }
  return box
}

// Each page holds in each window without a sideways scroll
for (const address of ALL_PAGES) {
  // Each of the four windows gets a test of its own
  for (const size of WIDTHS) {
    test(`${address} fits a ${String(size.width)} px window without a sideways scroll`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize(size)

      // Act
      await openSpecimen(page, address)
      const overflowPx = await sidewaysOverflow(page)

      // Assert
      expect(overflowPx).toBeLessThanOrEqual(0)
    })
  }
}

// Every control of each page takes a press of a finger over 44 by 44 px, on a phone and on a tablet
for (const address of ALL_PAGES) {
  // The phone and the tablet each get a test of their own
  for (const size of [WIDTHS[1], WIDTHS[2]]) {
    test(`${address} offers a hit area of 44 by 44 px for every control on a touch screen ${String(size.width)} px wide @chromium`, async ({
      baseURL,
    }) => {
      // Arrange
      const screen = await openOnTouchScreen(baseURL, address, size)

      // Act
      const areas = await measureHitAreas(screen.page.locator('html'))
      await screen.close()

      // Assert
      expect(areas.length).toBeGreaterThan(0)
      expect(
        areas.filter(({ isEnough }) => !isEnough).map(({ target }) => target),
      ).toEqual([])
    })
  }
}

test('typing over the selected guess replaces it, the arrow keys change the guess in the text, Enter takes it and Escape drops it', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, `${INLINE_PAGE}?state=closed`)
  const field = page.getByRole('combobox', { name: 'Note line' })

  // Act
  await field.focus()
  await page.keyboard.type('to')
  const guess = await field.evaluate((input) =>
    input instanceof HTMLInputElement
      ? {
          value: input.value,
          start: input.selectionStart,
          end: input.selectionEnd,
        }
      : null,
  )
  await page.keyboard.type('m')
  const afterOverType = await field.inputValue()
  await page.keyboard.press('Backspace')
  await page.keyboard.press('Backspace')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  const afterDown = await field.inputValue()
  await page.keyboard.press('Enter')
  const afterEnter = await field.inputValue()
  await page.keyboard.type(' to')
  await page.keyboard.press('Escape')
  const afterEscape = await field.inputValue()

  // Assert
  expect(guess).toEqual({ value: 'today', start: 2, end: 5 })
  expect(afterOverType).toBe('tomorrow')
  expect(afterDown).toBe('today')
  expect(afterEnter).toBe('today')
  expect(afterEscape).toBe('today to')
  await expect(page.getByRole('option')).toHaveCount(0)
})

test('the list hangs under the start of the word being typed, shows eight of sixteen rows, and a press on a row takes that word', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, INLINE_PAGE)
  const field = page.getByRole('combobox', { name: 'Note line' })
  const list = page.getByRole('listbox', { name: 'Completions' })

  // Act
  const fieldBox = await boxOf(field)
  const listBox = await boxOf(list)
  const rows = await page.getByRole('option').count()
  await page.getByRole('option', { name: 'always' }).click()

  // Assert
  expect(rows).toBe(8)
  expect(listBox.y).toBeGreaterThanOrEqual(fieldBox.y + fieldBox.height)
  expect(listBox.x).toBeGreaterThan(fieldBox.x + 100)
  await expect(field).toHaveValue('Bring the cards, always')
  await expect(field).toBeFocused()
})

test('a tap on a row of the inline list takes that word on a phone @chromium', async ({
  baseURL,
}) => {
  // Arrange
  const screen = await openOnTouchScreen(baseURL, INLINE_PAGE, WIDTHS[1])
  const { page } = screen

  // Act
  await page.getByRole('option', { name: 'always' }).tap()
  const value = await page
    .getByRole('combobox', { name: 'Note line' })
    .inputValue()
  await screen.close()

  // Assert
  expect(value).toBe('Bring the cards, always')
})

test('the inline field says it has no completions once the typed words match no candidate, after the list was narrowed and closed with Escape', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, INLINE_PAGE)
  const field = page.getByRole('combobox', { name: 'Note line' })
  await field.focus()

  // Act
  await page.keyboard.type('l')
  await page.keyboard.press('Escape')
  await page.keyboard.type('zq')

  // Assert
  await expect(page.getByRole('status').first()).toContainText(
    'No completions for',
  )
})

test('Enter and a press on the hint both submit the search of the centred field', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, `${CENTERED_PAGE}?state=closed`)
  const field = page.getByRole('searchbox', { name: 'Search the notebook' })
  const hint = page.getByRole('button', { name: 'Enter, run the search' })

  // Act
  await field.focus()
  await page.keyboard.type('journal')
  await page.keyboard.press('Enter')
  const afterEnter = await page.getByRole('status').first().textContent()
  await field.fill('soil')
  await hint.click()
  const afterHint = await page.getByRole('status').first().textContent()

  // Assert
  expect(afterEnter).toBe('3 pages match journal.')
  expect(afterHint).toBe('1 page matches soil.')
  await expect(page.getByRole('list', { name: 'Results' })).toContainText(
    'Soil notes',
  )
})

test('the Enter hint reaches 44 by 44 px through its stretched press area and says that nothing is typed while the field is empty', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, `${CENTERED_PAGE}?state=closed`)
  const hint = page.getByRole('button', { name: 'Enter, run the search' })

  // Act
  const areas = await measureHitAreas(hint.locator('xpath=..'), {
    minimum: 44,
  })
  await hint.click({ force: true })

  // Assert
  expect(areas.filter(({ isEnough }) => !isEnough)).toEqual([])
  await expect(page.getByRole('status').first()).toHaveText(
    'Type a word to search.',
  )
})

test('a press on the pill grows the field across the header over the tabs, Escape shrinks it and gives the focus back to the pill', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize(WIDTHS[3])
  await openSpecimen(page, `${EXPANDING_PAGE}?state=closed`)
  const header = page.locator('header')
  const pill = page.getByRole('button', { name: 'Search', exact: true })

  // Act
  const collapsed = await boxOf(pill)
  await pill.click()
  const field = page.getByRole('searchbox', { name: 'Search the guides' })
  await expect(field).toBeFocused()
  await expect
    .poll(async () => (await boxOf(field)).width)
    .toBeGreaterThan(collapsed.width * 3)
  const headerBox = await boxOf(header)
  await page.keyboard.type('se')
  const results = await page
    .getByRole('list', { name: 'Results' })
    .textContent()
  await page.keyboard.press('Escape')

  // Assert
  expect(collapsed.width).toBe(220)
  expect(headerBox.width).toBeGreaterThan(900)
  expect(results).toBe('Seed storageGuidesSeasonal checklistGuides')
  await expect(
    page.getByRole('button', { name: 'Search', exact: true }),
  ).toBeFocused()
})

test('leaving an empty grown field with the keyboard shrinks it, and the pill is an icon on a phone', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize(WIDTHS[1])
  await openSpecimen(page, `${EXPANDING_PAGE}?state=closed`)
  const pill = page.getByRole('button', { name: 'Search', exact: true })

  // Act
  const collapsed = await boxOf(pill)
  await pill.click()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')

  // Assert
  expect(collapsed.width).toBe(44)
  await expect(page.getByRole('searchbox')).toHaveCount(0)
})

test('choosing a result of the grown field by keyboard names the page opened and shrinks the bar', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, `${EXPANDING_PAGE}?state=closed`)

  // Act
  await page.getByRole('button', { name: 'Search', exact: true }).press('Enter')
  await page.keyboard.type('soil')
  // The reader's key to the next button: the bar's Close, then the one result (Option+Tab in Safari, which Tab alone skips)
  await pressTab(page)
  await pressTab(page)
  await expect(page.getByRole('button', { name: /^Soil notes/u })).toBeFocused()
  await page.keyboard.press('Enter')

  // Assert
  await expect(page.getByRole('status')).toHaveText(
    'Opened Soil notes. A specimen has no pages.',
  )
  await expect(page.getByRole('searchbox')).toHaveCount(0)
})

test('the list of the upward combobox opens above the input, narrows live, and Down then Enter adds a chip with the focus kept in the input', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize(WIDTHS[3])
  await openSpecimen(page, `${UPWARD_PAGE}?state=closed`)
  const input = page.getByRole('combobox', { name: 'Add tokens' })
  const list = page.getByRole('listbox', { name: 'Tokens that match' })

  // Act
  await input.focus()
  await page.keyboard.type('pad')
  const inputBox = await boxOf(input)
  const listBox = await boxOf(list)
  const rowsForPad = await page.getByRole('option').count()
  await page.keyboard.press('Backspace')
  await page.keyboard.press('Backspace')
  await page.keyboard.press('Backspace')
  await page.keyboard.type('fa')
  const rowsForFa = await page.getByRole('option').count()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')

  // Assert
  expect(listBox.y + listBox.height).toBeLessThanOrEqual(inputBox.y)
  expect(rowsForPad).toBe(9)
  expect(rowsForFa).toBe(3)
  await expect(page.getByRole('checkbox', { name: 'fade-50' })).toBeChecked()
  await expect(page.getByRole('status')).toHaveText('Added fade-50.')
  await expect(input).toBeFocused()
  await expect(list).toHaveCount(0)
})

test('the plus button shows only once there is text, adds a free name, and a chip turns off by its check box and goes by its remove button', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, `${UPWARD_PAGE}?state=closed`)
  const input = page.getByRole('combobox', { name: 'Add tokens' })
  const plus = page.getByRole('button', { name: 'Add typed token' })

  // Act
  const isHiddenWhileEmpty = await plus.isHidden()
  const widthBefore = (await boxOf(input)).width
  await input.fill('tilt-2')
  const widthAfter = (await boxOf(input)).width
  await expect(plus).toBeVisible()
  await plus.click()
  await page.getByRole('checkbox', { name: 'gap-2' }).click()
  await page.getByRole('button', { name: 'Remove round-md' }).click()

  // Assert
  expect(isHiddenWhileEmpty).toBe(true)
  expect(widthAfter).toBe(widthBefore)
  await expect(page.getByRole('checkbox', { name: 'tilt-2' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'gap-2' })).not.toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'round-md' })).toHaveCount(0)
  await expect(page.getByText('1 on, 1 off')).toBeVisible()
})

test('the overrides panel opens beside its pill inside the main area, Apply stays dim until an override is chosen, then makes it real and enables Share', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize(WIDTHS[3])
  await openSpecimen(page, OVERRIDES_PAGE)
  const panel = page.locator('main').getByText('Flag overrides', {
    exact: true,
  })
  const apply = page.getByRole('button', { name: 'Apply', exact: true })

  // Act
  await expect(panel).toBeVisible()
  const dimAtFirst = await apply.getAttribute('aria-disabled')
  await page.getByRole('button', { name: 'Override faster-search' }).click()
  const dimAfterChoosing = await apply.getAttribute('aria-disabled')
  await apply.click()

  // Assert
  expect(dimAtFirst).toBe('true')
  expect(dimAfterChoosing).toBe('false')
  await expect(page.getByRole('status')).toHaveText(
    'Applied 1 override on main, for this tab only.',
  )
  await expect(page.getByRole('button', { name: 'Share' })).toHaveAttribute(
    'aria-disabled',
    'false',
  )
})

test('the Filter menu and the Apply menu of the overrides panel open inside the page, narrow the rows and apply another way', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize(WIDTHS[3])
  await openSpecimen(page, OVERRIDES_PAGE)

  // Act
  await page.getByRole('button', { name: 'Filter', exact: true }).click()
  await expect(
    page.getByRole('menuitemradio', { name: 'Drafts' }),
  ).toBeVisible()
  await page.getByRole('menuitemradio', { name: 'Drafts' }).click()
  const rows = await page
    .getByRole('list', { name: 'Flags' })
    .getByRole('listitem')
    .count()
  await page.getByRole('button', { name: 'Override new-sidebar' }).click()
  await page.getByRole('button', { name: 'More ways to apply' }).click()
  await page.getByRole('menuitem', { name: 'Apply and reload' }).click()

  // Assert
  expect(rows).toBe(2)
  await expect(page.getByRole('status')).toHaveText(
    'Applied 1 override on main, and the page reloaded.',
  )
})

test('Escape shuts the overrides panel and gives the focus back to its pill, and the pill opens it again by keyboard', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, OVERRIDES_PAGE)
  const pill = page.getByRole('button', { name: 'Flag overrides' })

  // Act
  await page.getByRole('searchbox', { name: 'Search flags' }).focus()
  await page.keyboard.press('Escape')
  await expect(pill).toBeFocused()
  await expect(
    page.getByRole('searchbox', { name: 'Search flags' }),
  ).toHaveCount(0)
  await page.keyboard.press('Enter')

  // Assert
  await expect(
    page.getByRole('searchbox', { name: 'Search flags' }),
  ).toBeVisible()
})

/**
 * Checks that no interactive control inside the open Flag overrides panel carries `tabindex="-1"` and that Tab from
 * Filter moves to the Scope select inside the panel rather than leaving the panel (#1133).
 *
 * @param page - The Playwright page showing `popover--overrides-panel-with-apply`.
 */
async function assertPanelStaysTabbable(page: Page): Promise<void> {
  const panel = page.getByRole('dialog', { name: 'Flag overrides' })
  await expect(panel).toBeVisible()
  await expect(
    panel.locator(
      'button[tabindex="-1"], input[tabindex="-1"], select[tabindex="-1"]',
    ),
  ).toHaveCount(0)
  const filter = panel.getByRole('button', { name: /^Filter/u })
  await filter.focus()
  await pressTab(page)
  await expect(panel.getByLabel('Scope')).toBeFocused()
}

test('after opening and closing either nested menu in the Flag overrides panel by Escape, keyboard selection, or pointer, Tab walks the panel controls and none carries tabindex="-1" (#1133)', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSpecimen(page, OVERRIDES_PAGE)
  const panel = page.getByRole('dialog', { name: 'Flag overrides' })
  const filter = panel.getByRole('button', { name: /^Filter/u })
  const applyMore = panel.getByRole('button', { name: 'More ways to apply' })

  // Act
  await filter.focus()
  await page.keyboard.press('Enter')
  await expect(
    page.getByRole('menuitemradio', { name: 'Drafts' }),
  ).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(filter).toBeFocused()
  await pressTab(page)
  await expect(panel.getByLabel('Scope')).toBeFocused()
  await assertPanelStaysTabbable(page)

  await filter.focus()
  await page.keyboard.press('Enter')
  const allFlagsItem = page.getByRole('menuitemradio', { name: 'All flags' })
  const draftsItem = page.getByRole('menuitemradio', { name: 'Drafts' })
  await expect(allFlagsItem).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(draftsItem).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await assertPanelStaysTabbable(page)

  await filter.click()
  await page.getByRole('menuitemradio', { name: 'All flags' }).click()
  await expect(page.getByRole('menu')).toHaveCount(0)
  await assertPanelStaysTabbable(page)

  await applyMore.focus()
  await page.keyboard.press('Enter')
  await expect(
    page.getByRole('menuitem', { name: 'Apply to this tab' }),
  ).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await assertPanelStaysTabbable(page)

  await applyMore.focus()
  await page.keyboard.press('Enter')
  await expect(
    page.getByRole('menuitem', { name: 'Apply to this tab' }),
  ).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await assertPanelStaysTabbable(page)

  await applyMore.click()
  await page.getByRole('menuitem', { name: 'Apply and reload' }).click()
  await expect(page.getByRole('menu')).toHaveCount(0)

  // Assert
  await assertPanelStaysTabbable(page)
})

test('a tap on a dashed button chooses the override and a tap on Apply makes it real on a phone @chromium', async ({
  baseURL,
}) => {
  // Arrange
  const screen = await openOnTouchScreen(baseURL, OVERRIDES_PAGE, WIDTHS[1])
  const { page } = screen

  // Act
  await page.getByRole('button', { name: 'Override export-csv' }).tap()
  await page.getByRole('button', { name: 'Apply', exact: true }).tap()
  const status = await page.getByRole('status').textContent()
  await screen.close()

  // Assert
  expect(status).toBe('Applied 1 override on main, for this tab only.')
})

test('the palette menu opens inside the page with a ramp of five swatches on each row, and choosing Green recolours the legend', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize(WIDTHS[3])
  await openSpecimen(page, `${PALETTE_PAGE}?state=closed`)
  const trigger = page.getByRole('button', { name: /^Palette:/u })

  // Act
  await trigger.click()
  await expect(page.getByRole('menuitemradio').first()).toBeVisible()
  const rows = await page.getByRole('menuitemradio').count()
  const swatches = await page
    .getByRole('menuitemradio', { name: 'Blue', exact: true })
    .locator('span[style]')
    .count()
  await page.getByRole('menuitemradio', { name: 'Green' }).click()
  const colours = await page
    .getByRole('list', { name: 'Tickets by team' })
    .locator('li span[style]')
    .evaluateAll((dots) =>
      dots.map((dot) => getComputedStyle(dot).backgroundColor),
    )

  // Assert
  expect(rows).toBe(11)
  expect(swatches).toBe(5)
  expect(new Set(colours).size).toBe(7)
  await expect(page.getByRole('status')).toHaveText(
    'Palette: Green. One hue, strong to pale as the teams get smaller.',
  )
  await expect(trigger).toBeFocused()
})

// protects=the palette menu by keyboard: Enter opens it on its first row, two Downs and Enter choose Greys, and Escape
// shuts the menu with the focus on its button; fails_when=the menu's first row does not show, the arrows or Enter
// choose nothing, or Escape leaves the menu open; no_claim=the donut's colours
test('the palette menu by keyboard: Enter opens it, the arrow keys move through its rows, Enter chooses, and Escape shuts it', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, `${PALETTE_PAGE}?state=closed`)
  const trigger = page.getByRole('button', { name: /^Palette:/u })

  // Act
  await trigger.focus()
  await page.keyboard.press('Enter')
  // The menu shows its first row; the arrow keys and Enter are the menu's own, heard where the focus is inside it, and
  // Base UI moves the focus to that row a frame after the menu shows: keys sent before that frame reach the trigger
  await expect(page.getByRole('menuitemradio', { name: 'Auto' })).toBeVisible()
  await expect(page.getByRole('menuitemradio', { name: 'Auto' })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  // Two rows down from Auto stands Greys, the palette that Enter chooses; the line says so once the page has answered
  await expect(page.getByRole('status')).toHaveText(/^Palette: Greys\./u)
  // The chosen row closes the menu, and Base UI gives the focus back to the button once the menu has gone
  await expect(trigger).toBeFocused()
  await page.keyboard.press('Enter')
  // The menu shows again, and Escape is the menu's own too: it waits for the focus that the menu moves to its first row
  await expect(page.getByRole('menuitemradio', { name: 'Auto' })).toBeVisible()
  await expect(page.getByRole('menuitemradio', { name: 'Auto' })).toBeFocused()
  await page.keyboard.press('Escape')

  // Assert
  await expect(page.getByRole('status')).toHaveText(/^Palette: Greys\./u)
  await expect(page.getByRole('menuitemradio', { name: 'Auto' })).toHaveCount(0)
  await expect(trigger).toBeFocused()
})

test('a tap on the palette button and on a row recolours the donut on a phone @chromium', async ({
  baseURL,
}) => {
  // Arrange
  const screen = await openOnTouchScreen(
    baseURL,
    `${PALETTE_PAGE}?state=open`,
    WIDTHS[1],
  )
  const { page } = screen

  // Act
  await page.getByRole('menuitemradio', { name: 'Red' }).tap()
  const status = await page.getByRole('status').textContent()
  await screen.close()

  // Assert
  expect(status).toBe(
    'Palette: Red. One hue, strong to pale as the teams get smaller.',
  )
})

test('on a phone the open palette menu shows its eleven rows whole, with room left under it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize(WIDTHS[1])
  await openSpecimen(page, `${PALETTE_PAGE}?state=open`)
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()

  // Act
  const sizes = await menu.evaluate((element) => ({
    hidden: element.scrollHeight - element.clientHeight,
    rows: element.querySelectorAll('[role="menuitemradio"]').length,
  }))

  // Assert
  // A cap of 480 px left the last row, Red, cut in half under 249 px of free window
  expect(sizes).toEqual({ hidden: 0, rows: 11 })
})

test('the key draws "Menu closed" as the live palette button: one row as wide and as tall as the button that names Green', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize(WIDTHS[3])
  await openSpecimen(page, `${PALETTE_PAGE}?state=closed`)
  const trigger = page.getByRole('button', { name: /^Palette:/u })
  await trigger.click()
  await page.getByRole('menuitemradio', { name: 'Green', exact: true }).click()
  await expect(trigger).toHaveText('Palette: Green')

  // Act
  const live = await trigger.boundingBox()
  const sample = await page
    .locator('span')
    .filter({ hasText: /^Palette: Green$/u })
    .boundingBox()

  // Assert
  // The sample stood in two rows (the ramp under the words) and stretched across its 588 px cell
  expect({
    width: Math.round(sample?.width ?? 0),
    height: Math.round(sample?.height ?? 0),
  }).toEqual({
    width: Math.round(live?.width ?? 0),
    height: Math.round(live?.height ?? 0),
  })
})

test('the style dialog holds nine cards, the arrow keys move the choice between them, Use this style applies it and focus returns to the page button', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize(WIDTHS[3])
  await openSpecimen(page, STYLE_PAGE_OPEN)
  const dialog = page.getByRole('dialog')

  // Act
  await expect(dialog).toBeVisible()
  const cards = await dialog.getByRole('radio').count()
  await dialog.getByRole('radio', { name: 'Harbour Day' }).focus()
  await page.keyboard.press('ArrowRight')
  const chosen = await dialog
    .getByRole('radio', { checked: true })
    .textContent()
  await dialog.getByRole('button', { name: 'Use this style' }).press('Enter')

  // Assert
  expect(cards).toBe(9)
  expect(chosen).toContain('Harbour')
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('status')).toHaveText(
    'Style in force: Harbour, Dusk',
  )
  await expect(
    page.getByRole('button', { name: 'Choose a style' }),
  ).toBeFocused()
})

test('Escape shuts the style dialog and forgets the choice, and the grid scrolls inside the dialog while its head and foot stay in reach', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 480 })
  await openSpecimen(page, STYLE_PAGE_OPEN)
  const dialog = page.getByRole('dialog')
  const useButton = dialog.getByRole('button', { name: 'Use this style' })

  // Act
  const footBefore = await boxOf(useButton)
  await dialog.getByRole('radio', { name: 'Slate Mist' }).click()
  const footAfter = await boxOf(useButton)
  const isInsideWindow = footAfter.y + footAfter.height <= 480
  await page.keyboard.press('Escape')

  // Assert
  expect(footAfter.y).toBe(footBefore.y)
  expect(isInsideWindow).toBe(true)
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('status')).toHaveText(
    'Style in force: Harbour, Day',
  )
})

/** Where the parts of a style card stand, and how wide it is. */
interface CardLayout {
  /** The card's width, in whole px. */
  readonly widthPx: number
  /** The left and top of the style's name, each round mark (the swatches) and each thumbnail, from the card's corner. */
  readonly places: readonly string[]
}

/**
 * Reads where the parts of a style card stand from its top left corner: the words of its name, its round marks (the six
 * swatches and the dot a thumbnail draws) and its two thumbnails.
 *
 * @param card - A card of the dialog, or a card of the key.
 * @returns The card's width and its parts' places, `x,y` in whole px.
 */
async function layoutOf(card: Locator): Promise<CardLayout> {
  return card.evaluate((element) => {
    const corner = element.getBoundingClientRect()
    const name = Array.from(element.querySelectorAll('span')).filter(
      (span) => span.textContent === 'Marsh',
    )
    const parts = [
      ...name,
      ...element.querySelectorAll('.rounded-full'),
      ...element.querySelectorAll('.h-20'),
    ]
    return {
      widthPx: Math.round(corner.width),
      places: parts.map((part) => {
        const box = part.getBoundingClientRect()
        return `${String(Math.round(box.left - corner.left))},${String(Math.round(box.top - corner.top))}`
      }),
    }
  })
}

// Each window the review read the key in: the stage's narrowest, a phone, the stage's tablet, a tablet, a laptop's stage
// and a laptop
for (const width of [342, 390, 704, 768, 1024, 1280]) {
  // protects=a card of the style picker's key is the card of the dialog (`v1-vl-16`); fails_when=the key lays its card out
  // otherwise (its swatches spread across a card wider than the dialog's, its thumbnails under them), or the two widths drift
  test(`at ${String(width)} px the key's card at rest stands as the dialog's card of the same style: its name, swatches and thumbnails in the same places, in a card of the same width where its column holds it`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 844 })
    await openSpecimen(page, STYLE_PAGE)
    // A classic scroll bar of the dialog's body takes its width from the live cards alone; the layout is what is compared
    await page.addStyleTag({
      content:
        '* { scrollbar-width: none } *::-webkit-scrollbar { display: none }',
    })
    const keyCard = page
      .locator('[aria-labelledby="states-heading"] li')
      .first()
      .locator('[inert] > div')
    const columnPx = Math.round(
      (
        await boxOf(
          page.locator('[aria-labelledby="states-heading"] li').first(),
        )
      ).width,
    )

    // Act
    const key = await layoutOf(keyCard)
    await page.getByRole('button', { name: 'Choose a style' }).click()
    const live = await layoutOf(
      page.getByRole('dialog').getByRole('radio', { name: 'Marsh Sage' }),
    )

    // Assert
    expect(key.places).toEqual(live.places)
    expect(key.widthPx).toBe(Math.min(live.widthPx, columnPx))
  })
}

test('a tap on a style card and on Use this style recolours the preview on a phone @chromium', async ({
  baseURL,
}) => {
  // Arrange
  const screen = await openOnTouchScreen(baseURL, STYLE_PAGE_OPEN, WIDTHS[1])
  const { page } = screen
  const dialog = page.getByRole('dialog')

  // Act
  await dialog.getByRole('radio', { name: 'Plum Evening' }).tap()
  await dialog.getByRole('button', { name: 'Use this style' }).tap()
  const status = await page.getByRole('status').textContent()
  await screen.close()

  // Assert
  expect(status).toBe('Style in force: Plum, Evening')
})

test('the billing bar stays at the foot of the window while the benefits scroll, and choosing the monthly card changes the amount on the button', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize(WIDTHS[1])
  await openSpecimen(page, BILLING_PAGE)
  const bar = page.getByRole('radiogroup', { name: 'Billing period' })
  const pay = page.getByRole('button', { name: /^Upgrade and pay/u })

  // Act
  const barBottomAtTop = (await boxOf(bar)).y
  await page.locator('main').evaluate((main) => {
    main.scrollTo({ top: 200 })
  })
  const barAfterScroll = (await boxOf(bar)).y
  const yearlyWords = await pay.textContent()
  await page.getByRole('radio', { name: /^Monthly/u }).click()
  const monthlyWords = await pay.textContent()

  // Assert
  expect(barAfterScroll).toBe(barBottomAtTop)
  expect(yearlyWords).toBe('Upgrade and pay $84')
  expect(monthlyWords).toBe('Upgrade and pay $9.50')
  await expect(page.getByRole('radio', { name: /^Yearly/u })).toContainText(
    'Save 26%',
  )
})

test('pressing pay shows Processing, keeps the button where it is and ends with Upgraded', async ({
  page,
}) => {
  // Arrange
  // Processing lasts a timer of 1400 ms, which the test holds from before the press: on the wall's clock a stall could
  // pass the work before its button is measured (#1081)
  await page.clock.install()
  await page.setViewportSize(WIDTHS[1])
  await openSpecimen(page, BILLING_PAGE)
  const pay = page.getByRole('button', { name: /^Upgrade and pay/u })
  await holdThePageClock(page)

  // Act
  await page.getByRole('radio', { name: /^Monthly/u }).focus()
  await page.keyboard.press('ArrowLeft')
  const before = await boxOf(pay)
  await pay.click()
  const whileRunning = await page
    .getByRole('button', { name: 'Processing' })
    .boundingBox()
  await turnThePageClock(page, 1400)
  await expect(page.getByRole('button', { name: 'Upgraded' })).toBeVisible({
    timeout: 5_000,
  })
  const after = await boxOf(page.getByRole('button', { name: 'Upgraded' }))

  // Assert
  expect(whileRunning?.y).toBe(before.y)
  expect(after.y).toBe(before.y)
  await expect(page.getByRole('status')).toHaveText(
    'You are on Orchard Plus, yearly. A specimen charges nothing.',
  )
})

test('a tap on the monthly card and on pay upgrades on a phone @chromium', async ({
  baseURL,
}) => {
  // Arrange
  const screen = await openOnTouchScreen(baseURL, BILLING_PAGE, WIDTHS[1])
  const { page } = screen

  // Act
  await page.getByRole('radio', { name: /^Monthly/u }).tap()
  await page.getByRole('button', { name: /^Upgrade and pay/u }).tap()
  await expect(page.getByRole('button', { name: 'Upgraded' })).toBeVisible({
    timeout: 5_000,
  })
  const status = await page.getByRole('status').textContent()
  await screen.close()

  // Assert
  expect(status).toBe(
    'You are on Orchard Plus, monthly. A specimen charges nothing.',
  )
})
