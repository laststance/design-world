import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * "A press moves nothing under the pointer" (`DESIGN.md`, "Specimens: feedback, motion and states"): a press that adds
 * something (a status line, an error line, a row that comes back from the trash) leaves in place what lies below it and
 * the control that was pressed. Measured as the top of the States key, and of the pressed button, against the page's
 * first heading, before and after each press, in the stage's phone window (342), a phone (390), a tablet (768) and a
 * laptop (1280). The review that found it (pr266-mi-1, pr266-mi-2) measured jumps of 34 to 284px in one frame.
 */

/** The windows a specimen holds in: the stage's own phone window, a phone, a tablet and a laptop. */
const WIDTHS_PX = [342, 390, 768, 1280] as const

/** The height of the window; any height shows the same layout. */
const WINDOW_HEIGHT_PX = 900

/** One press of a control, by the role it has and the words it shows. */
interface Press {
  readonly role: 'button' | 'link'
  readonly name: string
}

/** A specimen whose presses must leave its States key where it is. */
interface KeyCase {
  /** The variant, and the address of its specimen page. */
  readonly id: string
  /** The presses, in order, each judged against the place before the first. */
  readonly presses: readonly Press[]
}

/** The five variants whose first press used to insert a line or move a row above the States key. */
const KEY_CASES: readonly KeyCase[] = [
  {
    id: 'banner--legal-strip-dismiss',
    presses: [
      { role: 'link', name: 'Terms' },
      { role: 'button', name: 'Close the notice' },
      { role: 'button', name: 'Show the strip again' },
      { role: 'button', name: 'Load the page again' },
    ],
  },
  {
    id: 'modal--yes-no-suggestion-card',
    presses: [
      { role: 'button', name: 'Yes' },
      { role: 'button', name: 'Ask me again' },
      { role: 'button', name: 'No' },
    ],
  },
  {
    id: 'toast--promo-card-corner-close',
    presses: [
      { role: 'link', name: 'Start the free trial' },
      { role: 'button', name: 'Close the offer' },
      { role: 'button', name: 'Show the card again' },
    ],
  },
  {
    id: 'toast--undo-with-links',
    presses: [
      { role: 'button', name: 'Put back' },
      { role: 'button', name: 'Move to trash' },
      { role: 'button', name: 'Move to trash' },
      { role: 'button', name: 'Move to trash' },
      { role: 'button', name: 'Restore' },
    ],
  },
  {
    id: 'notification-center--bell-rail-panel',
    presses: [{ role: 'button', name: 'Mark all as read' }],
  },
]

/**
 * Opens a specimen page at a width and waits until its island has run.
 *
 * @param page - The browser's page.
 * @param id - The variant whose specimen page to open.
 * @param widthPx - The window's width in CSS px.
 */
async function openSpecimen(
  page: Page,
  id: string,
  widthPx: number,
): Promise<void> {
  await page.setViewportSize({ width: widthPx, height: WINDOW_HEIGHT_PX })
  await page.goto(`/specimens/${id}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Reads where the States key starts, from the page's first heading, so that a scroll of the page or of its screen does
 * not count as a move.
 *
 * @param page - The page that has the specimen open.
 * @returns The distance in px, rounded.
 */
async function keyTopOf(page: Page): Promise<number> {
  return page.evaluate(() => {
    const heading = document.querySelector('h1')
    const key = [...document.querySelectorAll('h2, h3')].find(
      (candidate) => candidate.textContent.trim() === 'States',
    )
    // A page without its heading or its key is a fault of the page
    if (heading === null || key === undefined) {
      throw new Error('The page has no heading or no States key.')
    }
    return Math.round(
      key.getBoundingClientRect().top - heading.getBoundingClientRect().top,
    )
  })
}

// One case for each variant whose first press used to insert a line
for (const { id, presses } of KEY_CASES) {
  // Each window gets a test of its own
  for (const widthPx of WIDTHS_PX) {
    // protects=the States key of a specimen stays where it is when a press writes its status line or moves a row between two lists; fails_when=a press inserts a line that was not there at rest, or a row that comes back from the trash pushes what lies below it; no_claim=what is above the key
    test(`${id} at ${String(widthPx)}px: no press moves the States key`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, id, widthPx)
      const restTop = await keyTopOf(page)

      // Act
      const tops: number[] = []
      // One press after the other, each read once the page has answered
      for (const { role, name } of presses) {
        await page.getByRole(role, { name }).first().click()
        await page.waitForTimeout(400)
        tops.push(await keyTopOf(page))
      }

      // Assert
      expect(tops).toEqual(presses.map(() => restTop))
    })
  }
}

/**
 * Reads the top of a button, from the page's first heading.
 *
 * @param page - The page that has the specimen open.
 * @param name - The words of the button.
 * @returns The distance in px, rounded.
 */
async function buttonTopOf(page: Page, name: string): Promise<number> {
  return page.evaluate((words) => {
    const heading = document.querySelector('h1')
    const button = [...document.querySelectorAll('button')].find(
      (candidate) => candidate.textContent.trim() === words,
    )
    // A page without its heading or its button is a fault of the page
    if (heading === null || button === undefined) {
      throw new Error('The page has no heading or no such button.')
    }
    return Math.round(
      button.getBoundingClientRect().top - heading.getBoundingClientRect().top,
    )
  }, name)
}

/** The two forms whose press brings error lines, with the buttons that fill them and the one that is pressed. */
const ERROR_FORMS = [
  {
    id: 'error-message--table-form-all-errors',
    fills: [] as readonly string[],
    pressed: 'Send membership',
  },
  {
    id: 'error-message--browser-validation-bubble',
    fills: ['Type a wrong address'] as readonly string[],
    pressed: 'Log in',
  },
] as const

// One case for each form whose press brings error lines
for (const { id, fills, pressed } of ERROR_FORMS) {
  // Each window gets a test of its own
  for (const widthPx of WIDTHS_PX) {
    // protects=the button that sends a form stays under the pointer when the error lines appear, in a table form (284px before) and in a sign-in card (28px before); fails_when=the error lines are inserted above the pressed button and push it down; no_claim=the Said aloud line, which stands under the button
    test(`${id} at ${String(widthPx)}px: the pressed ${pressed} button keeps its place when the error lines appear`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, id, widthPx)
      // One button after the other: each fill changes the box and not the room
      for (const fill of fills) {
        await page.getByRole('button', { name: fill, exact: true }).click()
      }
      const topBefore = await buttonTopOf(page, pressed)

      // Act
      await page.getByRole('button', { name: pressed, exact: true }).click()
      await page.waitForTimeout(400)
      const topAfter = await buttonTopOf(page, pressed)

      // Assert
      expect(topAfter).toBe(topBefore)
    })
  }
}

// protects=the legal strip fades out over 200ms with ease-out for a reader who allows motion, and goes in one frame for one who asked for less; fails_when=the strip goes without a transition on its opacity and its visibility, uses ease-in-out instead of ease-out, or runs under reduced motion; no_claim=none
for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`closing the legal strip ${reducedMotion === 'reduce' ? 'starts no transition' : 'starts an ease-out fade of its opacity and its visibility'} under ${reducedMotion}`, async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion })
    await openSpecimen(page, 'banner--legal-strip-dismiss', 1280)
    const timing = await page
      .locator('section[aria-label="Terms and data notice"]')
      .evaluate((element) => getComputedStyle(element).transitionTimingFunction)
    await page.evaluate(() => {
      const started: string[] = []
      Reflect.set(window, 'stripTransitions', started)
      document.addEventListener('transitionrun', (event) => {
        const { target } = event
        // Only the strip's own section counts: the buttons' own shades are another fade
        if (
          target instanceof HTMLElement &&
          target.matches('section[aria-label="Terms and data notice"]')
        ) {
          started.push(event.propertyName)
        }
      })
    })

    // Act
    await page.getByRole('button', { name: 'Close the notice' }).click()
    await page.waitForTimeout(500)
    const started = await page.evaluate((): string[] => {
      const stored: unknown = Reflect.get(window, 'stripTransitions')
      return Array.isArray(stored) ? stored.map(String) : []
    })

    // Assert
    expect(started.toSorted()).toEqual(
      reducedMotion === 'reduce' ? [] : ['opacity', 'visibility'],
    )
    // Under allowed motion the cross-fade uses ease-out rather than Tailwind's default ease-in-out
    if (reducedMotion === 'no-preference') {
      expect(timing).toBe('cubic-bezier(0, 0, 0.2, 1)')
    }
  })
}

// protects=the close control of the legal strip stands at the end of the strip's first line on phones and tablets (342, 390, 768px), as the key's sample has it, and not at the end of the links row; fails_when=the control wraps under the text or onto the links row; no_claim=the strip's height, which its words decide
for (const widthPx of [342, 390, 768]) {
  test(`the close control of the legal strip stands in the first row of the strip at ${String(widthPx)}px`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'banner--legal-strip-dismiss', widthPx)
    const text = page.locator('section[aria-label="Terms and data notice"] > p')
    const firstLink = page.getByRole('link', { name: 'Terms' })
    const close = page.getByRole('button', { name: 'Close the notice' })

    // Act
    const textBox = await text.boundingBox()
    const linkBox = await firstLink.boundingBox()
    const closeBox = await close.boundingBox()

    // Assert
    expect(textBox).not.toBeNull()
    expect(linkBox).not.toBeNull()
    expect(closeBox).not.toBeNull()
    // The close control starts above the first link: it stands in the row of the text, not under the links
    expect(closeBox?.y).toBeLessThan(linkBox?.y ?? 0)
    // It lies at the right of the text, inside the strip
    expect(closeBox?.x).toBeGreaterThan(
      (textBox?.x ?? 0) + (textBox?.width ?? 0) - 1,
    )
  })
}

/**
 * Reads where the catalogue's search field and its grid start, from the page's first heading, so that a scroll of the
 * page or of the grid does not count as a move.
 *
 * @param page - The page that has the catalogue open.
 * @returns The two distances in px, rounded.
 */
async function catalogueTopsOf(
  page: Page,
): Promise<{ search: number; grid: number }> {
  return page.evaluate(() => {
    const heading = document.querySelector('h1')
    const search = document.querySelector('input[type="search"]')
    const grid = document.querySelector('[aria-label="Connector results"]')
    // A page without its heading, its search or its grid is a fault of the page
    if (heading === null || search === null || grid === null) {
      throw new Error('The page has no heading, no search or no grid.')
    }
    const headingTop = heading.getBoundingClientRect().top
    return {
      search: Math.round(search.getBoundingClientRect().top - headingTop),
      grid: Math.round(grid.getBoundingClientRect().top - headingTop),
    }
  })
}

// Each window gets a test of its own
for (const widthPx of WIDTHS_PX) {
  // protects=a press of any card of the catalogue names it in the status beside the heading and moves neither the search field nor the grid, whatever the length of its name (pr563-mi-107); fails_when=the status keeps the room of one guessed sentence and a long name (Amber Counter at 768px) writes a second line that pushes the grid 12px down; no_claim=the scroll of the grid that brings a card into view before the press
  test(`card-grid--catalogue-with-category-rail at ${String(widthPx)}px: no press of a card moves the search field or the grid`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'card-grid--catalogue-with-category-rail', widthPx)
    const restTops = await catalogueTopsOf(page)
    const cards = page
      .getByRole('region', { name: 'Connector results' })
      .getByRole('button')
    const cardCount = await cards.count()

    // Act
    const tops: { search: number; grid: number }[] = []
    // Every card of the first page, one press after the other
    for (let index = 0; index < cardCount; index += 1) {
      await cards.nth(index).click()
      tops.push(await catalogueTopsOf(page))
    }

    // Assert
    expect(cardCount).toBe(24)
    await expect(page.getByRole('status')).toHaveText(
      '112 connectors. Pressed Moss Inbox; its page would open here.',
    )
    expect(tops).toEqual(Array.from({ length: 24 }, () => restTops))
  })
}
