import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { pressTab, pressTabToControl } from './tab-key.ts'

/*
 * A picture of a state is a picture whole, and a control a specimen keeps live does what its words say (`DESIGN.md`,
 * "Specimens: feedback, motion and states", "A held-on state is a picture"): the second look of version 1 found held
 * cards, strips and rows with live parts and frames of states whose controls did nothing (#1014, #1023, #1024, #1025,
 * #1031, #1033, #1035). Each page's Tab walk is held whole here, so that a live control left in a picture fails it, and
 * each live control that took the place of a dead one is pressed and read.
 */

/** A laptop's window, where every cell of a page of states stands in its own column. */
const LAPTOP = { width: 1280, height: 900 } as const

/** A phone's window, as the specimen pages are opened on a phone. */
const PHONE = { width: 390, height: 844 } as const

/** The width of the document of the entry's stage in a phone's window of 390 px. */
const PHONE_STAGE = { width: 342, height: 844 } as const

/** The most stops a walk takes before it says the page never reached its last link. */
const MOST_STOPS = 60

/**
 * Opens a specimen page and waits until its specimen has come.
 *
 * @param page - The page.
 * @param variant - The variant's id.
 */
async function openSpecimen(page: Page, variant: string): Promise<void> {
  await page.goto(`/specimens/${variant}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Names the element that has the focus as a reader hears it: its `aria-label`, else the words of its first label, else
 * its own rendered words.
 *
 * @param page - The page.
 * @returns The name, with its spaces folded.
 */
async function focusedName(page: Page): Promise<string> {
  return page.evaluate(() => {
    const focused = document.activeElement
    const labelled =
      focused instanceof HTMLInputElement ? focused.labels?.[0] : undefined
    const words =
      focused?.getAttribute('aria-label') ??
      labelled?.innerText ??
      (focused instanceof HTMLElement ? focused.innerText : '')
    return words.replace(/\s+/gu, ' ').trim()
  })
}

/**
 * Tells whether the focus has come to the pill that ends a specimen page opened on its own, its last stop.
 *
 * @param page - The page.
 * @returns Whether the entry's link has the focus.
 */
async function isAtTheEntryLink(page: Page): Promise<boolean> {
  return page.evaluate(
    () => document.activeElement?.matches('.specimen-entry-link') === true,
  )
}

/**
 * Walks a specimen page by the reader's Tab key from its top to the pill that ends it, and names each stop on the way.
 *
 * @param page - The page, scrolled to its top with nothing focused.
 * @returns The name of each stop, the entry's pill left out.
 * @throws When the walk does not reach the pill in {@link MOST_STOPS} stops.
 */
async function tabWalk(page: Page): Promise<string[]> {
  const stops: string[] = []
  await pressTabToControl(page)
  // Each stop is named, until the page's last
  for (let count = 0; count < MOST_STOPS; count += 1) {
    // The entry's pill ends the page
    if (await isAtTheEntryLink(page)) {
      return stops
    }
    stops.push(await focusedName(page))
    await pressTab(page)
  }
  throw new Error(
    `No pill after ${String(MOST_STOPS)} stops: ${stops.join(' | ')}`,
  )
}

/**
 * Reads the top of an element in the page, so that a test can tell whether something under a card moved.
 *
 * @param locator - The element.
 * @returns Its top edge, in CSS pixels from the top of the page.
 */
async function topOf(locator: Locator): Promise<number> {
  return locator.evaluate(
    (element) => element.getBoundingClientRect().top + window.scrollY,
  )
}

/**
 * Tells whether an element stands whole inside another's box, to the pixel.
 *
 * @param inner - The element that must stand inside.
 * @param outer - The box it must stand in.
 * @returns Whether every edge of the inner element is inside the outer one's.
 */
async function standsInside(inner: Locator, outer: Locator): Promise<boolean> {
  const innerBox = await inner.boundingBox()
  const outerBox = await outer.boundingBox()
  return (
    innerBox !== null &&
    outerBox !== null &&
    innerBox.x >= outerBox.x - 1 &&
    innerBox.y >= outerBox.y - 1 &&
    innerBox.x + innerBox.width <= outerBox.x + outerBox.width + 1 &&
    innerBox.y + innerBox.height <= outerBox.y + outerBox.height + 1
  )
}

/**
 * Tells whether a popover is open, as the browser holds it: a popover that fades out is still drawn for 150ms after it
 * closed, so the picture would say open where the state says closed.
 *
 * @param popover - The popover.
 * @returns Whether it matches `:popover-open`.
 */
async function isOpen(popover: Locator): Promise<boolean> {
  return popover.evaluate((element) => element.matches(':popover-open'))
}

/** The Rest card of the menu bar extra's states, the first thing its entry's stage shows. */
function restCard(page: Page): Locator {
  return page.locator('section.cell', {
    has: page.getByRole('heading', { name: 'Rest', exact: true }),
  })
}

/** The card under the Rest card at every width: the Open card, a picture. */
function openCard(page: Page): Locator {
  return page.locator('section.cell', {
    has: page.getByRole('heading', { name: 'Open', exact: true }),
  })
}

test.describe('the Tab walk of each page stops only on controls that act, never inside a picture of a state', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(LAPTOP)
  })

  test('the search field states walk past the held Focus, Recent searches and Suggestions cards (#1014)', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'search-field--states')

    // Act
    const stops = await tabWalk(page)

    // Assert
    expect(stops).toEqual([
      'Search invoices',
      'Search invoices',
      'Clear search',
      'Search invoices',
      'Clear search',
    ])
  })

  test('the menu bar extra states walk the Rest icon and the real hover and focus icons, and no panel of a picture (#1023, #1024)', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'menu-bar-extra--states')

    // Act
    const stops = await tabWalk(page)

    // Assert
    expect(stops).toEqual(['Time tracker', 'Time tracker', 'Time tracker'])
  })

  test('the comment thread walks the resting comment and the two folds, and no picture of a thread, a failure or a reply box (#1024)', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'comment--thread')

    // Act
    const stops = await tabWalk(page)

    // Assert
    expect(stops).toEqual([
      'Reply',
      'Edit',
      'Delete',
      'Show 4 replies',
      'Hide 2 replies',
    ])
  })

  test('the star rating walks one stop for each live row, and none in the rows that hold the hover preview and the focus on (#1085)', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'rating--stars')

    // Act
    const stops = await tabWalk(page)

    // Assert
    expect(stops).toEqual([
      // Unrated, Selected, the live Hover preview row, the live Focus row, Clear option, Error
      '1 star',
      '3 stars',
      '2 stars',
      '3 stars',
      '4 stars',
      '1 star',
    ])
  })

  test("the inspector states walk the live inspector, the Hover and Focus cells' live headers and the read-only X, and no field of the Mixed values or Error pictures (#1092)", async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'inspector--states')

    // Act
    const stops = await tabWalk(page)

    // Assert
    expect(stops).toEqual([
      // Rest: the canvas's choice, then the pane's two groups and the fields of the open one
      'Card',
      'Position',
      'X',
      'Y',
      'Fill',
      // The Hover and Focus cells' live headers, beside the held ones
      'Position',
      'Position',
      // Read-only and disabled: X can be read and selected
      'X',
    ])
  })

  test('the spinner states walk past the picture of a ready and a busy button (#1095)', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'spinner--states')

    // Act
    const stops = await tabWalk(page)

    // Assert
    expect(stops).toEqual(['Play'])
  })

  test('the site header states walk past both held strips (#1031)', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'site-header--states')

    // Act
    const stops = await tabWalk(page)

    // Assert
    expect(stops).toEqual([
      // Rest
      'Skip to content',
      'Vetchbox',
      'Projects',
      'Invoices',
      'Tasks',
      'Team',
      'Search',
      'Sign in',
      // Scrolled shadow: the two held strips before it hold no stop
      'Vetchbox',
      'Projects',
      'Invoices',
      'Tasks',
      'Team',
      'Search',
      'Sign in',
      // Sticky
      'Page preview, scroll to test the sticky bar',
      'Vetchbox',
      'Projects',
      'Invoices',
      'Tasks',
      // Mobile collapsed, then Mobile open
      'Vetchbox',
      'Menu',
      'Vetchbox',
      'Menu',
      'Projects',
      'Invoices',
      'Tasks',
      'Team',
      'Sign in',
    ])
  })

  test('the corner chat launcher walks its live launcher in Rest alone, and no launcher, field or button of a picture (#1024)', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'chat-launcher--corner')

    // Act
    const stops = await tabWalk(page)

    // Assert
    expect(stops).toEqual(['Chat with Help desk'])
  })

  test('the tabs states walk past the Pressed row (#1033)', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'tabs--states')

    // Act
    const stops = await tabWalk(page)

    // Assert
    expect(stops).toEqual([
      // Rest and selected, the live rows of Hover and Focus, Disabled, Vertical
      'Overview',
      'Overview',
      'Overview',
      'Home',
      'Profile',
    ])
  })

  test("the video states walk the Playing player's two buttons, and no button of a poster, a paused, muted, loading, ended or failed picture (#1045)", async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'video--states')

    // Act
    const stops = await tabWalk(page)

    // Assert
    expect(stops).toEqual([
      // The page's own box that runs the ring alone: the bar stands still at its time (#1116)
      'Play',
      // The Playing player
      'Pause',
      'Mute',
    ])
  })

  test('the progress bar states walk past the failed upload, a picture whose Retry upload restarted nothing (#1045)', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'progress-bar--states')

    // Act
    const stops = await tabWalk(page)

    // Assert
    expect(stops).toEqual([
      // The page's own box that runs the bar of unknown length, and nothing of the failed upload
      'Play the unknown-length bar',
    ])
  })

  test("the toast states walk the live toasts' Dismiss and Undo, and no button of the loading or the failed toast (#1045)", async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'toast--states')

    // Act
    const stops = await tabWalk(page)

    // Assert
    expect(stops).toEqual([
      // The page's own box that runs the timers and the ring
      'Play',
      // Rest
      'Dismiss',
      // With action
      'Undo',
      'Dismiss',
      // The live toast of Hover
      'Dismiss',
      // The live toast of Focus
      'Undo',
      'Dismiss',
      // The live toast of Pressed
      'Undo',
      'Dismiss',
      // Stacked: three toasts, and nothing of Loading or Error
      'Dismiss',
      'Dismiss',
      'Dismiss',
    ])
  })
})

test.describe("the corner chat launcher in Rest opens its window, as its note and the entry's checks say (#1024)", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(LAPTOP)
  })

  test('a press opens the window inside its frame and names the launcher Close chat, and a question shows its answer', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'chat-launcher--corner')
    const launcher = page.locator('button[popovertarget="sp-window"]')
    const site = page.locator('.site.live')
    const nameAtRest = (await launcher.innerText()).replace(/\s+/gu, ' ').trim()

    // Act
    await launcher.click()
    const chatWindow = page.locator('#sp-window')
    await chatWindow.getByText('Is my file too large?').click()

    // Assert
    expect(nameAtRest).toBe('Chat with Help desk')
    await expect(chatWindow).toBeVisible()
    expect(await standsInside(chatWindow, site)).toBe(true)
    await expect(launcher).toHaveAccessibleName('Close chat')
    await expect(chatWindow.locator('.ans.a')).toBeVisible()
    await expect(chatWindow.locator('.ans.a')).toHaveText(
      /Exports stop at 200\sMB\. Split the file\./u,
    )
    await expect(chatWindow.locator('.ans.b')).toBeHidden()
  })

  test('Enter opens the window, and Escape closes it and leaves the focus on the launcher', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'chat-launcher--corner')
    const launcher = page.locator('button[popovertarget="sp-window"]')
    const chatWindow = page.locator('#sp-window')
    await launcher.focus()

    // Act
    await page.keyboard.press('Enter')
    const isOpenAfterEnter = await isOpen(chatWindow)
    await page.keyboard.press('Escape')

    // Assert
    expect(isOpenAfterEnter).toBe(true)
    await expect(chatWindow).toBeHidden()
    await expect(launcher).toBeFocused()
  })
})

test.describe('the Rest icon of the menu bar extra opens its panel in the room its card keeps (#1023)', () => {
  test('a press opens the panel over the placeholder, and the card under it stays where it stood', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize(LAPTOP)
    await openSpecimen(page, 'menu-bar-extra--states')
    const icon = restCard(page).getByRole('button', { name: 'Time tracker' })
    const room = restCard(page).locator('.gh')
    const topBefore = await topOf(openCard(page))

    // Act
    await icon.click()

    // Assert
    const panel = page.locator('#mbe-panel')
    await expect(panel).toBeVisible()
    await expect(panel.getByText('Tracking Invoice work')).toBeVisible()
    expect(await standsInside(panel, room)).toBe(true)
    expect(await topOf(openCard(page))).toBe(topBefore)
  })

  test('Enter opens the panel and Escape closes it with the focus on the icon; Space opens it and the icon again closes it', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize(LAPTOP)
    await openSpecimen(page, 'menu-bar-extra--states')
    const icon = restCard(page).getByRole('button', { name: 'Time tracker' })
    const panel = page.locator('#mbe-panel')
    await icon.focus()

    // Act
    await page.keyboard.press('Enter')
    const isOpenAfterEnter = await isOpen(panel)
    await page.keyboard.press('Escape')
    const isOpenAfterEscape = await isOpen(panel)
    const isIconFocusedAfterEscape = await icon.evaluate(
      (element) => element === document.activeElement,
    )
    await page.keyboard.press('Space')
    const isOpenAfterSpace = await isOpen(panel)
    await icon.click()

    // Assert
    expect(isOpenAfterEnter).toBe(true)
    expect(isOpenAfterEscape).toBe(false)
    expect(isIconFocusedAfterEscape).toBe(true)
    expect(isOpenAfterSpace).toBe(true)
    await expect(panel).toBeHidden()
  })

  test('a press elsewhere closes the panel, Pause holds the timer, and Open app closes the panel', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize(LAPTOP)
    await openSpecimen(page, 'menu-bar-extra--states')
    const icon = restCard(page).getByRole('button', { name: 'Time tracker' })
    const panel = page.locator('#mbe-panel')

    // Act
    await icon.click()
    await page.mouse.click(8, 8)
    const isOpenAfterAPressElsewhere = await isOpen(panel)
    await icon.click()
    await panel.getByRole('button', { name: 'Pause' }).click()

    // Assert
    expect(isOpenAfterAPressElsewhere).toBe(false)
    await expect(panel.getByText('Paused')).toBeVisible()
    await expect(panel.getByRole('button', { name: 'Resume' })).toBeVisible()
    await panel.getByRole('button', { name: 'Open app' }).click()
    await expect(panel).toBeHidden()
  })
})

/**
 * Reads the centre of an element in the window, where a reader's pointer or finger lands on it.
 *
 * @param locator - The element.
 * @returns Its centre, in CSS pixels from the window's corner.
 * @throws When the element has no box.
 */
async function centreOf(locator: Locator): Promise<{ x: number; y: number }> {
  await locator.scrollIntoViewIfNeeded()
  const box = await locator.boundingBox()
  // An element with no box is a mistake of the test
  if (box === null) {
    throw new Error('The element has no box.')
  }
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** The rating's second Hover preview row, which holds the preview on at four. */
function heldPreviewRow(page: Page): Locator {
  return page.locator('fieldset', {
    has: page.getByText('Rate this recipe, hover held at four'),
  })
}

test.describe('a press or typing on a picture of a state changes nothing in it (#1085, #1092, #1095)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(LAPTOP)
  })

  test("a press on the fifth star of the rating's held row leaves its two stars and its words, and takes no focus", async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'rating--stars')
    const row = heldPreviewRow(page)
    const fifthStar = await centreOf(row.locator('label.star').nth(4))

    // Act
    await page.mouse.click(fifthStar.x, fifthStar.y)

    // Assert
    await expect(row.locator('input:checked')).toHaveValue('2')
    // The line holds a word for every count and shows one: the reader reads what is shown
    await expect(row.locator('.out')).toHaveText('Your rating: 2 of 5', {
      useInnerText: true,
    })
    expect(
      await row.evaluate((fieldset) =>
        fieldset.contains(document.activeElement),
      ),
    ).toBe(false)
  })

  test("typing into the inspector's Error and Mixed values pictures leaves the value and the words each one holds", async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'inspector--states')
    const errorCard = page
      .getByRole('heading', { name: 'Error', exact: true })
      .locator('..')
    const mixedCard = page
      .getByRole('heading', { name: 'Mixed values', exact: true })
      .locator('..')
    const width = errorCard.locator('input')
    const mixedY = mixedCard.locator('input').nth(1)

    // Act
    const widthCentre = await centreOf(width)
    await page.mouse.click(widthCentre.x, widthCentre.y)
    await page.keyboard.type('5')
    const yCentre = await centreOf(mixedY)
    await page.mouse.click(yCentre.x, yCentre.y)
    await page.keyboard.type('70')

    // Assert
    await expect(width).toHaveValue('0')
    await expect(errorCard).toContainText('Width must be 1 or more.')
    await expect(mixedY).toHaveValue('')
    await expect(mixedY).toHaveAttribute('placeholder', 'Mixed')
  })

  test("Enter on the site header's live skip link sends the next Tab past the Rest bar, as the held skip link's note says it moves the focus to the content", async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'site-header--states')
    await pressTabToControl(page)
    const firstStop = await focusedName(page)

    // Act
    await page.keyboard.press('Enter')
    await pressTab(page)
    const cellOfTheNextStop = await page.evaluate(
      () =>
        document.activeElement?.closest('section')?.querySelector('h2')
          ?.textContent,
    )

    // Assert
    expect(firstStop).toBe('Skip to content')
    // The two held strips after the Rest bar take no stop, so the next live bar is the scrolled one
    expect(cellOfTheNextStop).toBe('Scrolled shadow')
  })

  test("a second Enter on the site header's live skip link moves the focus past the Rest bar again, though the address already holds its place (#1112)", async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'site-header--states')
    await pressTabToControl(page)
    await page.keyboard.press('Enter')
    const skipLink = page.locator('a.skip').first()
    await skipLink.focus()

    // Act
    await page.keyboard.press('Enter')
    const focusedAfterTheSecondEnter = await page.evaluate(
      () => document.activeElement?.id,
    )
    await pressTab(page)
    const cellOfTheNextStop = await page.evaluate(
      () =>
        document.activeElement?.closest('section')?.querySelector('h2')
          ?.textContent,
    )

    // Assert
    expect(focusedAfterTheSecondEnter).toBe('sp-after-header')
    expect(cellOfTheNextStop).toBe('Scrolled shadow')
  })

  test("a press on the spinner's Save invoice picture takes no focus", async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'spinner--states')
    const save = page.locator('button', { hasText: 'Save invoice' })
    const centre = await centreOf(save)

    // Act
    await page.mouse.click(centre.x, centre.y)

    // Assert
    expect(
      await save.evaluate((button) => button === document.activeElement),
    ).toBe(false)
  })
})

test.describe('on a phone', () => {
  test.use({ hasTouch: true, viewport: PHONE })

  test("a tap on the fifth star of the rating's held row leaves its two stars and its words (#1085)", async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'rating--stars')
    const row = heldPreviewRow(page)
    const fifthStar = await centreOf(row.locator('label.star').nth(4))

    // Act
    await page.touchscreen.tap(fifthStar.x, fifthStar.y)

    // Assert
    await expect(row.locator('input:checked')).toHaveValue('2')
    // The line holds a word for every count and shows one: the reader reads what is shown
    await expect(row.locator('.out')).toHaveText('Your rating: 2 of 5', {
      useInnerText: true,
    })
  })

  test('a tap on the Rest icon of the menu bar extra opens its panel over the placeholder, and the card under it stays where it stood (#1023)', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'menu-bar-extra--states')
    const icon = restCard(page).getByRole('button', { name: 'Time tracker' })
    const room = restCard(page).locator('.gh')
    const topBefore = await topOf(openCard(page))

    // Act
    await icon.tap()

    // Assert
    const panel = page.locator('#mbe-panel')
    await expect(panel).toBeVisible()
    expect(await standsInside(panel, room)).toBe(true)
    expect(await topOf(openCard(page))).toBe(topBefore)
  })
})

test.describe('the overflow fold and the notch island open on a press and on Enter or Space, as their words say, and not on the focus alone (#1025)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(LAPTOP)
  })

  // The two pages, each with its trigger, whose words now name Enter and Space and not the focus
  for (const layout of [
    {
      variant: 'menu-bar-extra--overflow-fold',
      trigger: /^More controls/u,
      what: 'the more button',
    },
    {
      variant: 'menu-bar-extra--notch-island',
      trigger: /Open the controls$/u,
      what: 'the island capsule',
    },
  ]) {
    test(`a Tab onto ${layout.what} opens nothing, Enter and Space open it, and Escape closes it each time with the focus back on it`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, layout.variant)
      const trigger = page.getByRole('button', { name: layout.trigger })
      await trigger.focus()
      await pressTab(page, 'back')

      // Act
      await pressTab(page)
      const isTriggerFocusedByTab = await trigger.evaluate(
        (element) => element === document.activeElement,
      )
      const expandedOnTab = await trigger.getAttribute('aria-expanded')
      await page.keyboard.press('Enter')
      const expandedOnEnter = await trigger.getAttribute('aria-expanded')
      await page.keyboard.press('Escape')
      const expandedOnEscape = await trigger.getAttribute('aria-expanded')
      await page.keyboard.press('Space')
      const expandedOnSpace = await trigger.getAttribute('aria-expanded')
      await page.keyboard.press('Escape')

      // Assert
      expect(isTriggerFocusedByTab).toBe(true)
      expect(expandedOnTab).toBe('false')
      expect(expandedOnEnter).toBe('true')
      expect(expandedOnEscape).toBe('false')
      expect(expandedOnSpace).toBe('true')
      await expect(trigger).toHaveAttribute('aria-expanded', 'false')
      await expect(trigger).toBeFocused()
    })
  }
})

// The stage's document on a phone, and the phone's own window
for (const size of [PHONE_STAGE, PHONE]) {
  test.describe(`in a document ${String(size.width)} px wide`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize(size)
    })

    test('each held strip of the site header shows the states its cell names whole, with no swipe (#1031)', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, 'site-header--states')
      const skipStrip = page.locator('.bar.held').nth(0)
      const linkStrip = page.locator('.bar.held').nth(1)

      // Act
      const isSkipLinkWhole = await standsInside(
        skipStrip.locator('.skip'),
        skipStrip,
      )
      const isHoveredWhole = await standsInside(
        linkStrip.locator('.is-hover'),
        linkStrip,
      )
      const isFocusedWhole = await standsInside(
        linkStrip.locator('.is-focus'),
        linkStrip,
      )

      // Assert
      await expect(linkStrip.locator('.is-hover')).toHaveText('Invoices')
      await expect(linkStrip.locator('.is-focus')).toHaveText('Projects')
      expect(isSkipLinkWhole).toBe(true)
      expect(isHoveredWhole).toBe(true)
      expect(isFocusedWhole).toBe(true)
    })

    test('the Disabled row of the tabs stands in one row (#1033)', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, 'tabs--states')
      const disabledRow = page.locator('.tl:has(input[name="td"]) > label.tb')

      // Act
      const tops = await disabledRow.evaluateAll((tabs) =>
        tabs.map((tab) => Math.round(tab.getBoundingClientRect().top)),
      )

      // Assert
      expect(tops).toHaveLength(3)
      expect(new Set(tops).size).toBe(1)
    })
  })
}

/** The Playing frame of the video's states, its live player. */
function playingPlayer(page: Page): Locator {
  return page.locator('section.cell', {
    has: page.getByRole('heading', { name: 'Playing', exact: true }),
  })
}

test.describe("the video's Playing player pauses, plays, mutes and unmutes, as its note says, and the frames of the other states are pictures (#1045)", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(LAPTOP)
  })

  test('a press on Pause pauses the clip: the badge says Paused and the button Play, and a second press plays it again', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'video--states')
    const player = playingPlayer(page)
    const main = player.getByRole('button', { name: 'Pause' })

    // Act
    await main.click()
    const pausedBadge = await player.locator('.badge').innerText()
    const pausedWord = await player.locator('.row .btn').first().innerText()
    await player.getByRole('button', { name: 'Play' }).click()

    // Assert
    expect([pausedBadge, pausedWord]).toEqual(['Paused', 'Play'])
    await expect(player.locator('.badge')).toHaveText('Playing', {
      useInnerText: true,
    })
    await expect(player.getByRole('button', { name: 'Pause' })).toBeVisible()
  })

  test('Enter on Pause pauses the clip and Space plays it again, and Enter on Mute mutes it, with the focus kept on each button', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'video--states')
    const player = playingPlayer(page)
    const buttons = player.locator('.row .btn')

    // Act
    await buttons.first().focus()
    await page.keyboard.press('Enter')
    const pausedBadge = await player.locator('.badge').innerText()
    const isMainFocusedWhenPaused = await buttons
      .first()
      .evaluate((button) => button === document.activeElement)
    await page.keyboard.press('Space')
    const playingBadge = await player.locator('.badge').innerText()
    const isMainFocusedWhenPlaying = await buttons
      .first()
      .evaluate((button) => button === document.activeElement)
    await buttons.last().focus()
    await page.keyboard.press('Enter')

    // Assert
    expect([pausedBadge, playingBadge]).toEqual(['Paused', 'Playing'])
    expect([isMainFocusedWhenPaused, isMainFocusedWhenPlaying]).toEqual([
      true,
      true,
    ])
    await expect(player.locator('.badge')).toHaveText('Muted: no sound', {
      useInnerText: true,
    })
    await expect(buttons.last()).toHaveText('Unmute', { useInnerText: true })
    await expect(buttons.last()).toBeFocused()
  })

  test('no frame but the Playing player holds a control a reader can reach', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'video--states')

    // Act
    const reachable = await page
      .locator('.sp .vid')
      .evaluateAll((frames) =>
        frames.map(
          (frame) =>
            [...frame.querySelectorAll('button')].filter(
              (button) =>
                button.closest('[inert]') === null && !button.disabled,
            ).length,
        ),
      )

    // Assert
    // Poster, Playing, Paused, Muted, Loading, Ended, Error, Hover and Focus held on
    expect(reachable).toEqual([0, 2, 0, 0, 0, 0, 0, 0, 0])
  })

  test('the note of every picture of a state says it is a picture and sends the reader to the Playing player', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'video--states')

    // Act
    const notes = await page.locator('.sp .cell').evaluateAll((cells) =>
      cells
        .filter(
          (cell) =>
            cell.querySelector('.vid[inert]') !== null &&
            !(cell.querySelector('h2')?.textContent ?? '').includes('held on'),
        )
        .map((cell) => {
          const note = (cell.querySelector('.note')?.textContent ?? '')
            .replace(/\s+/g, ' ')
            .trim()
          return [
            cell.querySelector('h2')?.textContent?.trim(),
            note.startsWith('A picture') && note.includes('Playing player'),
          ]
        }),
    )

    // Assert
    expect(notes).toEqual([
      ['Poster', true],
      ['Paused', true],
      ['Muted', true],
      ['Loading', true],
      ['Ended', true],
      ['Error', true],
    ])
  })

  test("the live player's badge is drawn round the word it shows, as wide as the pictures' badge of the same state", async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'video--states')
    const player = playingPlayer(page)
    const buttons = player.locator('.row .btn')
    const shownBadgeWidth = async (): Promise<number[]> =>
      player
        .locator('.badge')
        .evaluate((badge) =>
          [badge, ...badge.querySelectorAll('span')]
            .filter(
              (part) =>
                getComputedStyle(part).visibility === 'visible' &&
                getComputedStyle(part).borderTopWidth !== '0px',
            )
            .map((part) => Math.round(part.getBoundingClientRect().width)),
        )
    const pictureBadgeWidth = async (word: string): Promise<number> =>
      page
        .locator('.sp .vid[inert] .badge')
        .filter({ hasText: new RegExp(`^${word}$`) })
        .first()
        .evaluate((badge) => Math.round(badge.getBoundingClientRect().width))

    // Act
    const playing = await shownBadgeWidth()
    await buttons.first().click()
    const paused = await shownBadgeWidth()
    await buttons.first().click()
    await buttons.last().click()
    const muted = await shownBadgeWidth()

    // Assert
    expect([playing, paused, muted]).toEqual([
      [await pictureBadgeWidth('Playing')],
      [await pictureBadgeWidth('Paused')],
      [await pictureBadgeWidth('Muted: no sound')],
    ])
  })
})

test.describe('on a phone, the video', () => {
  test.use({ hasTouch: true, viewport: PHONE })

  test("a tap on the Playing player's Mute mutes the clip and a second tap unmutes it (#1045)", async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'video--states')
    const player = playingPlayer(page)
    const mute = player.locator('.row .btn').last()

    // Act
    await mute.tap()
    const mutedWord = await mute.innerText()
    await mute.tap()

    // Assert
    expect(mutedWord).toBe('Unmute')
    await expect(mute).toHaveText('Mute', { useInnerText: true })
    await expect(player.locator('.badge')).toHaveText('Playing', {
      useInnerText: true,
    })
  })
})

/** The With action cell of the toast's states, whose toast carries Undo beside its cross. */
function toastWithAction(page: Page): Locator {
  return page.locator('section.cell', {
    has: page.getByRole('heading', { name: 'With action', exact: true }),
  })
}

test.describe("the toast's Undo closes its toast as its note says, where it answered nothing (#1045)", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(LAPTOP)
  })

  test('a press on Undo closes the toast and leaves Show again to bring it back', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'toast--states')
    const cell = toastWithAction(page)

    // Act
    await cell.getByRole('button', { name: 'Undo' }).click()

    // Assert
    await expect(cell.locator('.ts')).toBeHidden()
    await expect(cell.getByRole('button', { name: 'Show again' })).toBeVisible()
  })

  test('Enter on Undo closes the toast and hands the focus to Show again, which brings the toast back', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'toast--states')
    const cell = toastWithAction(page)
    await cell.getByRole('button', { name: 'Undo' }).focus()

    // Act
    await page.keyboard.press('Enter')
    await expect(cell.getByRole('button', { name: 'Show again' })).toBeFocused()
    await page.keyboard.press('Enter')

    // Assert
    await expect(cell.locator('.ts')).toBeVisible()
  })
})
