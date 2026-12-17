import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { measureHitAreas } from './hit-area.ts'
import { pressTab } from './tab-key.ts'

/**
 * The eight specimens of content and page parts (figure, quote, comment, footer, page layout, description list, blame
 * view, agenda view). Each is static markup: no script runs on its page, so every behaviour below comes from a native
 * element (details, radios, links with a target, scroll regions) and a style rule. This file operates those behaviours
 * and holds each page to the rules of the site: no sideways page scroll and a 44 px target, at the three windows the
 * site is built for.
 */

/** The variants this file opens, with the address of each one's specimen page. */
const VARIANTS = [
  'figure--captions',
  'quote--forms',
  'comment--thread',
  'footer--site-footers',
  'page-layout--areas',
  'description-list--pairs',
  'blame-view--file',
  'agenda-view--week',
] as const

/** The windows a specimen must hold in without a sideways scroll of the page. */
const WIDTHS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
] as const

/** How far a box may differ from where a rule puts it, in CSS pixels: the browser rounds a box to the pixel. */
const ROUNDING_PX = 2

/**
 * Opens a specimen and waits until its page shows it.
 *
 * @param page - The page.
 * @param variant - The variant's id.
 */
async function openSpecimen(page: Page, variant: string): Promise<void> {
  await page.goto(`/specimens/${variant}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

// Each specimen at each window the site is built for
for (const variant of VARIANTS) {
  // One test for each window
  for (const size of WIDTHS) {
    test(`${variant} at ${String(size.width)} px has no sideways page scroll and only targets of 44 by 44 px`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize(size)
      await openSpecimen(page, variant)

      // Act
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      )
      const smallTargets = (
        await measureHitAreas(page.locator('html'), { stopWhenEnough: true })
      )
        .filter((area) => !area.isEnough)
        .map((area) => area.target)

      // Assert
      expect(overflow).toBeLessThanOrEqual(0)
      expect(smallTargets).toEqual([])
    })
  }
}

test('figure is named by its caption, and a listing wider than its box stays in a region that the keyboard reaches', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, 'figure--captions')
  const listing = page.locator('#fg-code')

  // Act
  await listing.focus()
  const isWiderThanItsBox = await listing.evaluate(
    (element) => element.scrollWidth > element.clientWidth,
  )

  // Assert
  // Each engine scrolls a focused box with its own keys, so the test holds what the page gives: a box to focus
  expect(isWiderThanItsBox).toBe(true)
  await expect(listing).toBeFocused()
  await expect(listing).toHaveAttribute('tabindex', '0')
  await expect(
    page.getByRole('figure', { name: 'Figure 1. Gannet Point lighthouse' }),
  ).toBeVisible()
  await expect(
    page.getByRole('figure', { name: /^Figure 2\. Ferry crossings per day/ }),
  ).toBeVisible()
})

test('quote reads the pull quote sentence once, because the large copy is hidden from the accessibility tree', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, 'quote--forms')

  // Act
  const tree = await page.locator('#qt-top').ariaSnapshot()
  const times =
    tree.split('The first thing they need is the next departure').length - 1

  // Assert
  expect(times).toBe(1)
  await expect(
    page
      .getByText(
        'The first thing they need is the next departure, not the whole week.',
      )
      .last(),
  ).toBeVisible()
})

test('comment opens a collapsed thread from the keyboard and the label changes from Show to Hide', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, 'comment--thread')
  const fold = page.locator('#cm-fold-closed')
  const summary = fold.locator('summary')
  await expect(fold).not.toHaveAttribute('open', '')
  await expect(summary).toHaveAccessibleName('Show 4 replies')

  // Act
  await summary.focus()
  await page.keyboard.press('Enter')

  // Assert
  await expect(fold).toHaveAttribute('open', '')
  await expect(summary).toHaveAccessibleName('Hide 4 replies')
  await expect(fold.getByText('Priya Lindqvist')).toBeVisible()
})

test('comment keeps a reply to a deep thread at the third level of indent', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, 'comment--thread')
  const thirdLevel = page
    .getByRole('heading', { name: 'Priya Lindqvist' })
    .first()
  // The fifth comment of the thread sits in the list that has reached the indent limit
  const fourthLevel = page.locator('.replies.limit h3.name')

  // Act
  const third = await thirdLevel.boundingBox()
  const fourth = await fourthLevel.boundingBox()

  // Assert
  expect(third).not.toBeNull()
  expect(fourth).not.toBeNull()
  expect(Math.abs((fourth?.x ?? -1) - (third?.x ?? -2))).toBeLessThanOrEqual(
    ROUNDING_PX,
  )
})

test('footer folds its phone columns behind headings that open from the keyboard', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })
  await openSpecimen(page, 'footer--site-footers')
  const travel = page.locator('#ft-phone details', { hasText: 'Timetables' })
  const help = page.locator('#ft-phone details', { hasText: 'Lost property' })
  await expect(travel).not.toHaveAttribute('open', '')
  await expect(help).toHaveAttribute('open', '')

  // Act
  await travel.locator('summary').focus()
  await page.keyboard.press('Space')

  // Assert
  await expect(travel).toHaveAttribute('open', '')
  await expect(travel.getByRole('link', { name: 'Timetables' })).toBeVisible()
})

test('footer names each of its navigations, so that a screen reader can tell the groups apart', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, 'footer--site-footers')

  // Act
  const names = await page
    .locator('.static-specimen')
    .getByRole('navigation')
    .evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('aria-label')),
    )

  // Assert
  expect(names).toEqual([
    'Full footer: site links',
    'Full footer: legal',
    'Minimal footer: links',
    'Phone footer: site links',
  ])
})

test('page layout puts the pane after the content in a wide window by default', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, 'page-layout--areas')
  const frame = page.getByRole('group', { name: 'Layout preview' })

  // Act
  const pane = await frame.locator('.pane').boundingBox()
  const content = await frame.locator('.content').boundingBox()

  // Assert
  expect(pane?.x ?? 0).toBeGreaterThan(content?.x ?? 1)
})

test('page layout puts the pane before the content when the pane is set to the start', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, 'page-layout--areas')
  const frame = page.getByRole('group', { name: 'Layout preview' })

  // Act
  await page.getByLabel('Start', { exact: true }).check()
  const pane = await frame.locator('.pane').boundingBox()
  const content = await frame.locator('.content').boundingBox()

  // Assert
  expect(pane?.x ?? 1).toBeLessThan(content?.x ?? 0)
})

test('page layout takes the pane out of the page when it is hidden', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, 'page-layout--areas')
  const frame = page.getByRole('group', { name: 'Layout preview' })

  // Act
  await page.getByLabel('Hidden', { exact: true }).check()

  // Assert
  await expect(frame.locator('.pane')).toBeHidden()
  await expect(frame.locator('.content')).toBeVisible()
})

test('page layout stacks the pane above the content in a narrow window, and below it when asked', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, 'page-layout--areas')
  const frame = page.getByRole('group', { name: 'Layout preview' })

  // Act
  await page.getByLabel('Narrow', { exact: true }).check()
  const aboveY = (await frame.locator('.pane').boundingBox())?.y ?? 0
  const contentAboveY = (await frame.locator('.content').boundingBox())?.y ?? 0
  await page.getByLabel('Below the content', { exact: true }).check()
  const belowY = (await frame.locator('.pane').boundingBox())?.y ?? 0
  const contentBelowY = (await frame.locator('.content').boundingBox())?.y ?? 0

  // Assert
  expect(aboveY).toBeLessThan(contentAboveY)
  expect(belowY).toBeGreaterThan(contentBelowY)
})

test('page layout keeps a sticky pane at the top of its window while the content scrolls', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, 'page-layout--areas')
  const scroller = page.locator('#pl-scroller')
  const pane = scroller.locator('.pinned')
  const canScroll = await scroller.evaluate(
    (element) => element.scrollHeight > element.clientHeight + 100,
  )

  // Act
  await scroller.focus()
  await page.keyboard.press('PageDown')
  await expect
    .poll(async () => scroller.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(50)
  const scrollerBox = await scroller.boundingBox()
  const paneBox = await pane.boundingBox()

  // Assert
  expect(canScroll).toBe(true)
  expect(paneBox?.y ?? -100).toBeLessThanOrEqual(
    (scrollerBox?.y ?? 0) + 2 * ROUNDING_PX + 1,
  )
  expect(paneBox?.y ?? -100).toBeGreaterThanOrEqual(scrollerBox?.y ?? 0)
})

/**
 * Tells where the first value of the side-by-side description list stands against its first label in the window as it
 * is now: to the right of the label, below it, or neither.
 *
 * @param page - The page that holds the description list specimen.
 * @returns `beside`, `below` or `elsewhere`.
 */
async function placeOfFirstValue(
  page: Page,
): Promise<'beside' | 'below' | 'elsewhere'> {
  return page.evaluate(() => {
    const label = document
      .querySelector('#dl-beside dt')
      ?.getBoundingClientRect()
    const value = document
      .querySelector('#dl-beside dd')
      ?.getBoundingClientRect()
    // A list that is not on the page has no place to tell
    if (label === undefined || value === undefined) {
      return 'elsewhere'
    }
    // A value that starts at the label's right edge or after it stands beside the label
    if (value.left >= label.right - 1) {
      return 'beside'
    }
    // A value that starts at the label's bottom edge or after it stands below the label
    if (value.top >= label.bottom - 1) {
      return 'below'
    }
    return 'elsewhere'
  })
}

test('description list sets each label beside its value in a wide box and above it in a narrow one', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, 'description-list--pairs')

  // Act
  const widePlace = await placeOfFirstValue(page)
  await page.setViewportSize({ width: 390, height: 844 })
  const narrowPlace = await placeOfFirstValue(page)

  // Assert
  expect(widePlace).toBe('beside')
  expect(narrowPlace).toBe('below')
})

test('description list says Not provided for an empty value, to a screen reader, where the page shows a dash', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, 'description-list--pairs')

  // Act
  const tree = await page.locator('#dl-empty').ariaSnapshot()

  // Assert
  expect(tree).toContain('Not provided')
  expect(tree).toContain('No notes')
  expect(tree).not.toContain('—')
})

test('blame view keeps its table wider than the window inside a region that the keyboard reaches, and the page does not scroll sideways', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 390, height: 844 })
  await openSpecimen(page, 'blame-view--file')
  const region = page.getByRole('region', {
    name: /^Blame view of timetable\.js/,
  })

  // Act
  await region.focus()
  const isWiderThanItsBox = await region.evaluate(
    (element) => element.scrollWidth > element.clientWidth,
  )
  const pageOverflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  )

  // Assert
  // Each engine scrolls a focused box with its own keys, so the test holds what the page gives: a box to focus
  expect(isWiderThanItsBox).toBe(true)
  await expect(region).toBeFocused()
  await expect(region).toHaveAttribute('tabindex', '0')
  expect(pageOverflow).toBeLessThanOrEqual(0)
})

test('blame view merges the lines of one commit into one cell and selects the whole group from its message', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, 'blame-view--file')
  const group = page.locator('#bv-g4')

  // Act
  const cellsOfGutter = await group.locator('th.gutter').count()
  const rowsOfGroup = await group.locator('tr').count()
  await group.getByRole('link', { name: 'Fix the Friday off-by-one' }).click()

  // Assert
  expect(cellsOfGutter).toBe(1)
  expect(rowsOfGroup).toBe(2)
  expect(await group.evaluate((element) => element.matches(':target'))).toBe(
    true,
  )
})

test('blame view writes the age of each commit in words next to the colour', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, 'blame-view--file')

  // Act
  const ages = await page.locator('#bv-table th.gutter time').allTextContents()

  // Assert
  expect(ages).toEqual([
    '3 years ago',
    '14 months ago',
    '8 months ago',
    '3 weeks ago',
    '2 days ago',
    '3 years ago',
  ])
})

test('agenda view opens a row from the keyboard and from a tap', async ({
  browser,
}) => {
  // Arrange
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const page = await context.newPage()
  await openSpecimen(page, 'agenda-view--week')
  const standUp = page.locator('#av-day-mon details').first()
  const lunch = page.locator('#av-day-mon details').nth(3)

  // Act
  await standUp.locator('summary').focus()
  await page.keyboard.press('Enter')
  await lunch.locator('summary').tap()

  // Assert
  await expect(standUp).toHaveAttribute('open', '')
  await expect(standUp.getByText('Quay office, second floor.')).toBeVisible()
  await expect(lunch).toHaveAttribute('open', '')
  await context.close()
})

test('agenda view keeps the heading of a day at the top of the list while its events pass', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, 'agenda-view--week')
  const scroller = page.locator('#av-scroller')
  const heading = page.locator('#av-day-tue .dayhead')

  // Act
  await scroller.evaluate((element) => {
    const tuesday = element.querySelector('#av-day-tue')
    const tuesdayTop =
      tuesday === null
        ? 0
        : tuesday.getBoundingClientRect().top -
          element.getBoundingClientRect().top +
          element.scrollTop
    // A little way into Tuesday: its heading would have left the list if it did not stick
    element.scrollTop = tuesdayTop + 60
  })
  const scrollerBox = await scroller.boundingBox()
  const headingBox = await heading.boundingBox()

  // Assert
  expect(
    Math.abs((headingBox?.y ?? -100) - ((scrollerBox?.y ?? 0) + 1)),
  ).toBeLessThanOrEqual(ROUNDING_PX)
})

test('agenda view marks now between the events that are over and the next one, and says so on a day with nothing', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, 'agenda-view--week')

  // Act
  const marker = page.locator('#av-day-mon [aria-current="time"]')
  const markerBox = await marker.boundingBox()
  const overBox = await page.locator('#av-day-mon .past').last().boundingBox()
  const nextBox = await page
    .locator('#av-day-mon .ev:not(.past)')
    .first()
    .boundingBox()

  // Assert
  await expect(marker).toContainText('Now, 10:42')
  expect(markerBox?.y ?? 0).toBeGreaterThan(overBox?.y ?? 0)
  expect(markerBox?.y ?? 0).toBeLessThan(nextBox?.y ?? 0)
  await expect(page.locator('#av-day-wed')).toContainText('Nothing planned')
})

/** The windows the summary list's address is held in: the stage's phone window, a phone, a tablet and a laptop. */
const ADDRESS_WINDOWS = [342, 390, 768, 1280] as const

/** Where the summary list's Contact row puts its address and its Change button. */
interface ContactPlace {
  /** How many lines the address takes. */
  readonly lines: number
  /** How many lines each part of the address (each run of its text, between two `<wbr>`) takes: a part never breaks. */
  readonly partLines: readonly number[]
  /** Whether the address and the button share no space: one is left of the other, or above it. */
  readonly isClearOfButton: boolean
  /** Whether the address stays inside its row. */
  readonly isInsideRow: boolean
  /** Whether the button stands beside the address or under it. */
  readonly button: 'beside' | 'under'
}

/**
 * Reads where the Contact row of the summary list puts its address and its Change button.
 *
 * @param page - The page of the description list specimen.
 * @returns The address's lines, whether it is clear of the button and inside its row, and where the button stands.
 */
async function contactPlace(page: Page): Promise<ContactPlace> {
  return page.evaluate(() => {
    const row = Array.from(
      document.querySelectorAll('#dl-summary > .srow'),
    ).find(
      (candidate) => candidate.querySelector('dt')?.textContent === 'Contact',
    )
    const address = row?.querySelector('dd:not(.act)')
    const button = row?.querySelector('.act > button')
    // A page without the row has nothing to read
    if (!row || !address || !button) {
      throw new Error('The Contact row of the summary list is not on the page.')
    }
    const range = document.createRange()
    range.selectNodeContents(address)
    const words = range.getBoundingClientRect()
    // A box with no width is the place of a break (`<wbr>`), which Firefox reports with a top of its own
    const lines = new Set(
      Array.from(range.getClientRects())
        .filter((rect) => rect.width > 0)
        .map((rect) => Math.round(rect.top)),
    ).size
    // Each part of the address (a run of its text, ended by a `<wbr>` or the end) is read alone: a break inside a part, in
    // the middle of "northquay", is a part on two lines, which the lines of the whole address would not tell from a break
    // between two parts
    const partLines = Array.from(address.childNodes)
      .filter(
        (node) => node.nodeType === Node.TEXT_NODE && node.textContent !== '',
      )
      .map((node) => {
        const part = document.createRange()
        part.selectNodeContents(node)
        return new Set(
          Array.from(part.getClientRects())
            .filter((rect) => rect.width > 0)
            .map((rect) => Math.round(rect.top)),
        ).size
      })
    const pressed = button.getBoundingClientRect()
    const inside = row.getBoundingClientRect()
    // Half a pixel is the browser's rounding of a box
    const isLeftOfButton = words.right <= pressed.left + 0.5
    const isAboveButton = words.bottom <= pressed.top + 0.5
    return {
      lines,
      partLines,
      isClearOfButton: isLeftOfButton || isAboveButton,
      isInsideRow: words.right <= inside.right + 0.5,
      button: isLeftOfButton ? 'beside' : 'under',
    }
  })
}

test('description list wraps the address of its summary list only before the @, clear of the Change button, which stands beside it at 342, 390, 768 and 1280 px', async ({
  page,
}) => {
  // protects=the address of the Contact row never breaks inside a word, so no last letters stand alone beside the Change button, and the button stands beside the address in every window; fails_when=the address breaks inside "northquay" (the finding: "ample" alone beside the button at 390), runs under the button or past its row, or the button drops under it; no_claim=the Departure value, which is made of words and may wrap
  // Arrange
  const found: Record<string, ContactPlace> = {}

  // Act
  // Each window of the table
  for (const width of ADDRESS_WINDOWS) {
    await page.setViewportSize({ width, height: 900 })
    await openSpecimen(page, 'description-list--pairs')
    found[String(width)] = await contactPlace(page)
  }

  // Assert
  expect(
    Object.fromEntries(
      Object.entries(found).map(([width, place]) => [
        width,
        {
          lines: place.lines,
          partLines: place.partLines,
          isClearOfButton: place.isClearOfButton,
          isInsideRow: place.isInsideRow,
          button: place.button,
        },
      ]),
    ),
  ).toEqual({
    '342': {
      lines: 2,
      partLines: [1, 1],
      isClearOfButton: true,
      isInsideRow: true,
      button: 'beside',
    },
    '390': {
      lines: 2,
      partLines: [1, 1],
      isClearOfButton: true,
      isInsideRow: true,
      button: 'beside',
    },
    '768': {
      lines: 1,
      partLines: [1, 1],
      isClearOfButton: true,
      isInsideRow: true,
      button: 'beside',
    },
    '1280': {
      lines: 1,
      partLines: [1, 1],
      isClearOfButton: true,
      isInsideRow: true,
      button: 'beside',
    },
  })
})

/**
 * A made-up Contact row in a fixed monospace face, so that the place of a break does not depend on the machine's fonts:
 * the address is 200px wide beside its button, `<wbr>` before the `@` and the given style on the address.
 *
 * @param addressStyle - The style of the address.
 * @returns The page's HTML.
 */
function contactRowWith(addressStyle: string): string {
  return `<!doctype html><body style="margin: 0; font: 16px/20px monospace"><dl id="dl-summary" style="margin: 0"><div class="srow" style="display: flex; gap: 8px"><dt>Contact</dt><dd class="addr" style="flex: none; width: 200px; margin: 0; ${addressStyle}">noor.haddad<wbr>@northquay.example</dd><dd class="act" style="margin: 0"><button type="button">Change</button></dd></div></dl></body>`
}

test('the address read tells a break inside "northquay" from a break before the @, which the lines of the whole address alone do not', async ({
  page,
}) => {
  // protects=the read of the Contact row names a part of the address that breaks inside itself; fails_when=a page whose address breaks anywhere ("word-break: break-all") reads like one that breaks only before the @; no_claim=the real page, which the test above reads
  // Arrange
  await page.setViewportSize({ width: 600, height: 400 })

  // Act
  await page.setContent(contactRowWith(''))
  const breaksBeforeTheAt = await contactPlace(page)
  await page.setContent(contactRowWith('word-break: break-all'))
  const breaksAnywhere = await contactPlace(page)

  // Assert
  expect([breaksBeforeTheAt.lines, breaksBeforeTheAt.partLines]).toEqual([
    2,
    [1, 1],
  ])
  expect([breaksAnywhere.lines, breaksAnywhere.partLines]).toEqual([2, [1, 2]])
})

test('description list stands every row of its summary list at one height, so that no button drops under its value, at 342, 390, 768 and 1280 px', async ({
  page,
}) => {
  // protects=the four rows of the summary list are built alike; fails_when=a Change button drops to a line of its own and leaves one row taller than the others; no_claim=the words of the values
  // Arrange
  const heights: Record<string, number[]> = {}

  // Act
  for (const width of ADDRESS_WINDOWS) {
    await page.setViewportSize({ width, height: 900 })
    await openSpecimen(page, 'description-list--pairs')
    heights[String(width)] = await page
      .locator('#dl-summary > .srow')
      .evaluateAll((rows) =>
        rows.map((row) => Math.round(row.getBoundingClientRect().height)),
      )
  }

  // Assert
  expect(heights).toEqual({
    '342': [73, 73, 73, 73],
    '390': [73, 73, 73, 73],
    '768': [53, 53, 53, 53],
    '1280': [53, 53, 53, 53],
  })
})

test('description list breaks the long values of its list between words and never inside one, at 342, 390, 768 and 1280 px', async ({
  page,
}) => {
  // protects=the long e-mail address and the path break at their dots and slashes; fails_when="office" is split as "offic" over "e" (the finding at 390)
  // Arrange
  const broken: Record<string, string[]> = {}

  // Act
  for (const width of ADDRESS_WINDOWS) {
    await page.setViewportSize({ width, height: 900 })
    await openSpecimen(page, 'description-list--pairs')
    broken[String(width)] = await page
      .locator('#dl-long dd')
      .evaluateAll((values) => {
        const found: string[] = []
        // Each word of each long value
        for (const value of values) {
          const walker = document.createTreeWalker(value, NodeFilter.SHOW_TEXT)
          // Each text node of the value
          for (
            let node = walker.nextNode();
            node !== null;
            node = walker.nextNode()
          ) {
            // A part of the value between two places where it may break
            for (const match of node.textContent?.matchAll(/[^\s.\-/@]+/gu) ??
              []) {
              const range = document.createRange()
              range.setStart(node, match.index)
              range.setEnd(node, match.index + match[0].length)
              const lines = new Set(
                [...range.getClientRects()]
                  .filter((rect) => rect.width > 0)
                  .map((rect) => Math.round(rect.top / 4)),
              )
              // A part on two lines is a word that broke inside itself
              if (lines.size > 1) {
                found.push(match[0])
              }
            }
          }
        }
        return found
      })
  }

  // Assert
  expect(broken).toEqual({ '342': [], '390': [], '768': [], '1280': [] })
})

test('a press on a Change button of the summary list says which row is being changed, by a mouse, by Enter and Space, and Escape puts it away', async ({
  page,
}) => {
  // protects=the one control of the summary list answers, in words, and leaves the page where it was; fails_when=a press shows only the pressed shade, or the line under the list moves
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, 'description-list--pairs')
  const status = page.locator('#dl-summary + .status')
  const shown = async (): Promise<string> =>
    await status.evaluate((line) =>
      [...line.querySelectorAll('.say')]
        .filter(
          (sentence) => getComputedStyle(sentence).visibility === 'visible',
        )
        .map((sentence) => sentence.textContent.trim().replace(/\s+/gu, ' '))
        .join(' | '),
    )
  const bottomOf = async (): Promise<number> =>
    await status.evaluate(
      (line) => line.getBoundingClientRect().bottom + window.scrollY,
    )
  const bottomAtRest = await bottomOf()

  // Act
  const atRest = await shown()
  await page
    .getByRole('button', { name: 'Change departure', exact: true })
    .click()
  const afterMouse = await shown()
  const bottomAfterPress = await bottomOf()
  await page
    .getByRole('button', { name: 'Change contact', exact: true })
    .focus()
  await page.keyboard.press('Enter')
  const afterEnter = await shown()
  await page.keyboard.press('Escape')
  const afterEscape = await shown()
  await page.keyboard.press('Space')
  const afterSpace = await shown()

  // Assert
  expect(atRest).toBe('Press Change on a row to edit it.')
  expect(afterMouse).toBe(
    'Change departure: a form with the date and the time would open here. Nothing is saved.',
  )
  expect(afterEnter).toBe(
    'Change contact: a form with the address would open here. Nothing is saved.',
  )
  expect(afterEscape).toBe('Press Change on a row to edit it.')
  expect(afterSpace).toBe(afterEnter)
  // Firefox keeps a scroll offset to a thousandth of a pixel
  expect(bottomAfterPress).toBeCloseTo(bottomAtRest, 0)
})

test('the held hover and press copies of the Change button are pictures that no key reaches', async ({
  page,
}) => {
  // protects=the key's samples are never a Tab stop; fails_when=Tab lands on "Change passenger, hover held" or "Change contact, press held"
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, 'description-list--pairs')

  // Act
  const reachable = await page.evaluate(() =>
    [...document.querySelectorAll('button')]
      .filter((button) => button.closest('[inert]') === null)
      .map((button) => button.getAttribute('aria-label') ?? button.textContent),
  )

  // Assert
  expect(reachable.filter((name) => name.includes('held'))).toEqual([])
})

/**
 * Presses at the visual middle of a summary element using a touch tap or mouse click, bypassing Playwright's inert check
 * so the test exercises real user input on an inert picture.
 *
 * @param page - The specimen page.
 * @param summary - The `<summary>` locator.
 * @param isTouch - Whether to tap with touch instead of clicking with a mouse.
 * @throws When the summary has no bounding box on screen.
 */
async function pressSummaryMiddle(
  page: Page,
  summary: Locator,
  isTouch: boolean,
): Promise<void> {
  await summary.scrollIntoViewIfNeeded()
  const box = await summary.boundingBox()
  // A summary without a box cannot be pressed
  if (box === null) {
    throw new Error('The summary has no box on screen.')
  }
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  // Tap on touch viewports and click on pointer viewports
  if (isTouch) {
    await page.touchscreen.tap(x, y)
  } else {
    await page.mouse.click(x, y)
  }
}

// Each site width holds #cm-fold-open inert and #cm-fold-closed live (#1136, v1-dr-1300)
for (const { width, height, isTouch } of [
  { width: 390, height: 844, isTouch: true },
  { width: 768, height: 1024, isTouch: false },
  { width: 1280, height: 720, isTouch: false },
]) {
  // protects=#cm-fold-open ("The second thread is held open.") stays inert and open while #cm-fold-closed remains interactive by click, tap, Enter and Space (#1136, v1-dr-1300); fails_when=#cm-fold-open takes Tab focus or collapses to "Show 2 replies" on press; no_claim=other specimens in this file
  test(`comment holds #cm-fold-open inert and open while #cm-fold-closed stays live at ${String(width)} px (#1136)`, async ({
    browser,
  }) => {
    // Arrange
    const context = await browser.newContext({
      viewport: { width, height },
      hasTouch: isTouch,
    })
    const page = await context.newPage()
    // Ensure context closes even if an assertion fails
    try {
      await openSpecimen(page, 'comment--thread')
      const liveFold = page.locator('#cm-fold-closed')
      const liveSummary = liveFold.locator('summary')
      const heldFold = page.locator('#cm-fold-open')
      const heldSummary = heldFold.locator('summary')

      // Act
      await liveSummary.focus()
      await pressTab(page)
      const focusedInsideHeld = await heldFold.evaluate((element) =>
        element.contains(document.activeElement),
      )
      await pressSummaryMiddle(page, heldSummary, isTouch)
      const heldStillOpen = await heldFold.evaluate(
        (element) => element instanceof HTMLDetailsElement && element.open,
      )
      await pressSummaryMiddle(page, liveSummary, isTouch)
      const liveAfterPointerOpen = await liveFold.evaluate(
        (element) => element instanceof HTMLDetailsElement && element.open,
      )
      await pressSummaryMiddle(page, liveSummary, isTouch)
      const liveAfterPointerClose = await liveFold.evaluate(
        (element) => element instanceof HTMLDetailsElement && element.open,
      )
      await liveSummary.focus()
      await page.keyboard.press('Enter')
      const liveAfterEnter = await liveFold.evaluate(
        (element) => element instanceof HTMLDetailsElement && element.open,
      )
      await page.keyboard.press('Space')
      const liveAfterSpace = await liveFold.evaluate(
        (element) => element instanceof HTMLDetailsElement && element.open,
      )

      // Assert
      await expect(heldFold).toHaveAttribute('inert', '')
      await expect(heldFold.locator('.when-open')).toBeVisible()
      expect(focusedInsideHeld).toBe(false)
      expect(heldStillOpen).toBe(true)
      expect(liveAfterPointerOpen).toBe(true)
      expect(liveAfterPointerClose).toBe(false)
      expect(liveAfterEnter).toBe(true)
      expect(liveAfterSpace).toBe(false)
    } finally {
      await context.close()
    }
  })
}
