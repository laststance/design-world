import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { pressTab } from './tab-key.ts'

/**
 * Holds what the visual review of #133 measured on `access-key--menu-bar` (L5 of #199): the top of the "On-screen keys"
 * heading with each menu open and with none, which moved by 83 to 302 px while the open menu stood in the flow of the
 * window. A menu lies over the document now, and the document holds the room of the tallest menu.
 */

/** The page of the specimen, which starts with no menu open so that every state is one press away. */
const SPECIMEN_PAGE = '/specimens/access-key--menu-bar?state=closed'

/** The four menus of the bar, each with the name of its button and the name of its list. */
const MENUS = [
  { id: 'file', button: 'File', list: 'File menu' },
  { id: 'edit', button: 'Edit', list: 'Edit menu' },
  { id: 'view', button: 'View', list: 'View menu' },
  { id: 'help', button: 'Help', list: 'Help menu' },
] as const

/** The widths the review measured: the stage's own window, a phone, a tablet and a laptop. */
const WIDTHS = [342, 390, 768, 1280] as const

/**
 * Opens the specimen page and waits until its island has run.
 *
 * @param page - The page.
 * @param address - The specimen's address, with the state it starts in.
 */
async function openSpecimen(
  page: Page,
  address: string = SPECIMEN_PAGE,
): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/** The four edges of a box, in px. */
interface Edges {
  readonly top: number
  readonly bottom: number
  readonly left: number
  readonly right: number
}

/**
 * Reads the box of the window and the box of the open menu with its notes: the list, and every note that names a shared
 * letter and stands under it.
 *
 * @param page - The specimen page, with a menu open.
 * @param listName - The accessible name of the open menu's list.
 * @returns The window's box, and the box that holds the list and its notes.
 */
async function openMenuBoxes(
  page: Page,
  listName: string,
): Promise<{ readonly window: Edges; readonly menu: Edges }> {
  return page.evaluate((name) => {
    const edgesOf = (element: Element | null): Edges => {
      const box = (element ?? document.body).getBoundingClientRect()
      return {
        top: box.top,
        bottom: box.bottom,
        left: box.left,
        right: box.right,
      }
    }
    const list = edgesOf(document.querySelector(`ul[aria-label="${name}"]`))
    // The notes that name a shared letter belong to the open menu and stand under its list
    const notes = Array.from(document.querySelectorAll('p[data-shared]'))
      .filter((note) => note.getClientRects().length > 0)
      .map((note) => edgesOf(note))
    return {
      window: edgesOf(document.querySelector('[data-window]')),
      menu: {
        ...list,
        bottom: Math.max(list.bottom, ...notes.map((n) => n.bottom)),
      },
    }
  }, listName)
}

/**
 * Tells whether a box lies inside another: no edge of it passes the other's, with half a pixel of rounding allowed.
 *
 * @param inner - The box that must lie inside.
 * @param outer - The box that holds it.
 * @returns Whether every edge of the inner box is inside.
 */
function isInside(inner: Edges, outer: Edges): boolean {
  const slack = 0.5
  return [
    inner.top >= outer.top - slack,
    inner.bottom <= outer.bottom + slack,
    inner.left >= outer.left - slack,
    inner.right <= outer.right + slack,
  ].every(Boolean)
}

/**
 * Reads where the heading of the on-screen keys stands in the specimen, which is what every row under the window follows.
 * It is measured from the top of the page's own title, so that the scroll of the specimen's document, which a tap on a
 * key far down the page makes, does not count as a move.
 *
 * @param page - The specimen page.
 * @returns The distance from the top of the title to the top of the heading, in px.
 */
async function keysTop(page: Page): Promise<number> {
  return page.evaluate(() => {
    const title = document.querySelector('h1')
    const heading = document.querySelector('#keys-heading')
    // A page without them is not the specimen
    if (title === null || heading === null) {
      throw new Error('The page has no title or no On-screen keys heading.')
    }
    return (
      heading.getBoundingClientRect().top - title.getBoundingClientRect().top
    )
  })
}

// One group of tests for each width the review measured
for (const width of WIDTHS) {
  test.describe(`in a window ${String(width)}px wide`, () => {
    test.use({ viewport: { width, height: width < 700 ? 844 : 800 } })

    test(
      `the On-screen keys heading stays where it is when File, Edit, View and Help open and close, at ${String(width)}px`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        await openSpecimen(page)
        const closedTop = await keysTop(page)
        const tops: Record<string, number> = {}

        // Act
        for (const menu of MENUS) {
          await page
            .getByRole('button', { name: menu.button, exact: true })
            .click()
          await expect(
            page.getByRole('list', { name: menu.list }),
          ).toBeVisible()
          tops[menu.id] = await keysTop(page)
        }
        await page.getByRole('button', { name: 'Help', exact: true }).click()
        await expect(page.getByRole('list', { name: 'Help menu' })).toHaveCount(
          0,
        )
        tops.closedAgain = await keysTop(page)

        // Assert
        for (const [state, top] of Object.entries(tops)) {
          expect(
            Math.abs(top - closedTop),
            `the keys heading with ${state} is at ${String(top)} and with none open at ${String(closedTop)}`,
          ).toBeLessThanOrEqual(1)
        }
      },
    )

    test(
      `the On-screen keys heading stays where it is while the strip's sentence goes from its shortest to its longest and back, at ${String(width)}px`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        await openSpecimen(page)
        const startTop = await keysTop(page)
        const tops: Record<string, number> = {}

        // Act
        await page.getByRole('button', { name: 'Edit', exact: true }).click()
        tops.editOpened = await keysTop(page)
        // The sentence that names a shared letter is the longest one the strip says
        await page.getByRole('button', { name: 'Key C', exact: true }).click()
        await expect(page.locator('[data-message]')).toContainText(
          'C is shared by Copy and Clear.',
        )
        tops.sharedLetter = await keysTop(page)
        await page.getByRole('button', { name: 'Key U', exact: true }).click()
        await expect(page.locator('[data-message]')).toContainText(
          'Undo is disabled.',
        )
        tops.disabledItem = await keysTop(page)
        await page.getByRole('button', { name: 'Esc', exact: true }).click()
        await expect(page.locator('[data-message]')).toHaveText(
          'Escape closed the menu.',
        )
        tops.escaped = await keysTop(page)
        await page.getByRole('button', { name: 'Alt', exact: true }).click()
        await expect(page.locator('[data-message]')).toContainText(
          'Alt is held on the screen',
        )
        tops.altHeld = await keysTop(page)
        await page.getByRole('button', { name: 'Reset', exact: true }).click()
        tops.reset = await keysTop(page)

        // Assert
        for (const [state, top] of Object.entries(tops)) {
          expect(
            Math.abs(top - startTop),
            `the keys heading after ${state} is ${String(top)} px under the title, and at the start ${String(startTop)}`,
          ).toBeLessThanOrEqual(1)
        }
      },
    )

    test(
      `each open menu, with its note on a shared letter, lies inside the window's box at ${String(width)}px`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        await openSpecimen(page)
        const outside: string[] = []

        // Act
        for (const menu of MENUS) {
          await page
            .getByRole('button', { name: menu.button, exact: true })
            .click()
          await expect(
            page.getByRole('list', { name: menu.list }),
          ).toBeVisible()
          const boxes = await openMenuBoxes(page, menu.list)
          // A menu that lies outside the window is named, with the boxes that show it
          if (!isInside(boxes.menu, boxes.window)) {
            outside.push(`${menu.id}: ${JSON.stringify(boxes)}`)
          }
        }

        // Assert
        expect(outside).toEqual([])
      },
    )
  })
}

test.describe('with a keyboard in a laptop window', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test(
    'Alt and E open the Edit menu with its five items, and the On-screen keys heading stays where it was',
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(page)
      const before = await keysTop(page)

      // Act
      await page.keyboard.press('Alt+KeyE')

      // Assert
      await expect(
        page.getByRole('button', { name: 'Edit', exact: true }),
      ).toHaveAttribute('aria-expanded', 'true')
      await expect(
        page.getByRole('list', { name: 'Edit menu' }).getByRole('button'),
      ).toHaveCount(5)
      expect(Math.abs((await keysTop(page)) - before)).toBeLessThanOrEqual(1)
    },
  )

  test(
    'with the Edit menu open, Escape closes it and the On-screen keys heading stays where it was',
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(page, '/specimens/access-key--menu-bar?state=open')
      const before = await keysTop(page)

      // Act
      await page.keyboard.press('Escape')

      // Assert
      await expect(page.getByRole('list', { name: 'Edit menu' })).toHaveCount(0)
      await expect(
        page.getByRole('button', { name: 'Edit', exact: true }),
      ).toHaveAttribute('aria-expanded', 'false')
      expect(Math.abs((await keysTop(page)) - before)).toBeLessThanOrEqual(1)
    },
  )

  test(
    'C twice in the open Edit menu moves the highlight and the focus from Copy to Clear, and Enter runs Clear',
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(page)
      await page.keyboard.press('Alt+KeyE')

      // Act
      await page.keyboard.press('KeyC')
      await expect(page.getByRole('button', { name: /^Copy/u })).toBeFocused()
      await page.keyboard.press('KeyC')
      await expect(page.getByRole('button', { name: /^Clear/u })).toBeFocused()
      await page.keyboard.press('Enter')

      // Assert
      await expect(page.locator('[data-command]')).toHaveText(
        'Last command: Clear',
      )
      await expect(page.getByRole('list', { name: 'Edit menu' })).toHaveCount(0)
    },
  )

  test(
    'a closed menu holds no Tab stop: Tab through the page with no menu open never lands on an item',
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(page)
      const landed: string[] = []

      // Act
      for (let stop = 0; stop < 14; stop += 1) {
        await pressTab(page)
        landed.push(
          await page.evaluate(
            () => document.activeElement?.getAttribute('data-item-id') ?? '',
          ),
        )
      }

      // Assert
      expect(landed.filter((id) => id !== '')).toEqual([])
    },
  )

  test(
    'a click on File while Edit is open switches the menu, an item runs by the pointer, and the heading stays where it was',
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(page, '/specimens/access-key--menu-bar?state=open')
      const before = await keysTop(page)

      // Act
      await page.getByRole('button', { name: 'File', exact: true }).click()
      await expect(page.getByRole('list', { name: 'File menu' })).toBeVisible()
      await expect(page.getByRole('list', { name: 'Edit menu' })).toHaveCount(0)
      const during = await keysTop(page)
      await page.getByRole('button', { name: 'Save', exact: true }).click()

      // Assert
      await expect(page.locator('[data-command]')).toHaveText(
        'Last command: Save',
      )
      await expect(page.getByRole('list', { name: 'File menu' })).toHaveCount(0)
      expect(Math.abs(during - before)).toBeLessThanOrEqual(1)
      expect(Math.abs((await keysTop(page)) - before)).toBeLessThanOrEqual(1)
    },
  )

  test(
    'after Edit is closed by Escape, Alt and F give File the focus, and the arrows walk its items without scrolling the page (#948)',
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openSpecimen(page)
      const edit = page.getByRole('button', { name: 'Edit', exact: true })
      const file = page.getByRole('button', { name: 'File', exact: true })
      await edit.focus()
      await page.keyboard.press('Enter')
      await expect(edit).toHaveAttribute('aria-expanded', 'true')
      await page.keyboard.press('Escape')
      await expect(edit).toHaveAttribute('aria-expanded', 'false')
      const scrollBefore = await page.evaluate(() => window.scrollY)
      const walk: string[] = []
      const noteFocus = async (): Promise<void> => {
        walk.push(
          await page.evaluate(
            () =>
              document.activeElement?.getAttribute('data-item-id') ??
              document.activeElement?.getAttribute('data-menu') ??
              'none',
          ),
        )
      }

      // Act
      await page.keyboard.press('Alt+KeyF')
      await expect(file).toHaveAttribute('aria-expanded', 'true')
      await noteFocus()
      // Each arrow of the walk, then where the focus stands
      for (const key of ['ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowUp']) {
        await page.keyboard.press(key)
        await noteFocus()
      }

      // Assert
      expect(walk).toEqual(['file', 'new', 'open', 'new', 'print'])
      await expect(page.locator('[aria-expanded="true"]')).toHaveCount(1)
      await expect(page.locator('[data-highlighted="true"]')).toHaveCount(1)
      expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore)
    },
  )
})

test.describe('on a touch phone', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  })

  test('a finger on File, then Edit, then the on-screen Esc closes the menu, and Esc is never under the menu', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page)
    const before = await keysTop(page)

    // Act
    await page.getByRole('button', { name: 'File', exact: true }).tap()
    await page.getByRole('button', { name: 'Edit', exact: true }).tap()
    await expect(page.getByRole('list', { name: 'Edit menu' })).toBeVisible()
    const escape = page.getByRole('button', { name: 'Esc', exact: true })
    await escape.scrollIntoViewIfNeeded()
    const whatLiesAtEsc = await escape.evaluate((button) => {
      const box = button.getBoundingClientRect()
      const hit = document.elementFromPoint(
        box.left + box.width / 2,
        box.top + box.height / 2,
      )
      return hit === button || button.contains(hit)
    })
    const during = await keysTop(page)
    await escape.tap()

    // Assert
    expect(whatLiesAtEsc).toBe(true)
    expect(Math.abs(during - before)).toBeLessThanOrEqual(1)
    await expect(page.getByRole('list', { name: 'Edit menu' })).toHaveCount(0)
    expect(Math.abs((await keysTop(page)) - before)).toBeLessThanOrEqual(1)
  })

  test('a tap on an item of the open Edit menu runs it, with every item 44px tall', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page)
    await page.getByRole('button', { name: 'Edit', exact: true }).tap()
    const heights = await page
      .getByRole('list', { name: 'Edit menu' })
      .getByRole('button')
      .evaluateAll((items) =>
        items.map((item) => Math.round(item.getBoundingClientRect().height)),
      )

    // Act
    await page.getByRole('button', { name: 'Paste', exact: true }).tap()

    // Assert
    expect(heights).toEqual([44, 44, 44, 44, 44])
    await expect(page.locator('[data-command]')).toHaveText(
      'Last command: Paste',
    )
  })

  test('on the on-screen keys, Alt and E open Edit and the heading stays where it was', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page)
    const before = await keysTop(page)

    // Act
    await page.getByRole('button', { name: 'Alt', exact: true }).tap()
    await page.getByRole('button', { name: 'Key E', exact: true }).tap()

    // Assert
    await expect(page.getByRole('list', { name: 'Edit menu' })).toBeVisible()
    expect(Math.abs((await keysTop(page)) - before)).toBeLessThanOrEqual(1)
  })
})
