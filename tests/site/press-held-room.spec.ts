import { expect, test } from '@playwright/test'
import type { Frame, Locator, Page } from '@playwright/test'

/**
 * The removable pills, tags and recipients of three static specimens keep their room, and the token field's box keeps
 * the page (`DESIGN.md`, "A press moves nothing under the pointer"; issues #657, #677 and #691).
 *
 * - A removed item keeps its place, empty and dashed, so that the row keeps its lines: a row that lost its items got
 *   shorter, and the Restore button under it went 30 to 138px down from under the pointer as they came back.
 * - The hover disc and the keyboard's ring of an item's cross stand round the cross's mark, clear of the item's words,
 *   while the cross keeps its 44px hit area: drawn on the hit area, they cut the item's last letter ("Urgen|t").
 * - Return in the token field's "Add a recipient" box submitted its form and loaded the specimen again: the typed
 *   address went, the removed tokens came back and the focus fell to the page's body.
 */

const TOKEN_PAGE = '/specimens/token-field--states'
const TOKEN_STAGE = '/atlas/components/token-field?variant=token-field--states'

/** The time the entry page's stage has to show its running specimen: the page, the specimen's frame and its script. */
const STAGE_READY_MS = 15_000

/** The rows of removable items, each with its page, the names of its crosses and the button that brings them back. */
const REMOVABLE_ROWS = [
  {
    address: '/specimens/pill--label-filter-button',
    items: 'pills',
    crosses: [
      'Remove Zone 7',
      'Remove Shade',
      'Remove Quarterly seed order for the school garden',
    ],
    restore: 'Restore pills',
  },
  {
    address: '/specimens/tag--states',
    items: 'tags',
    crosses: ['Remove design', 'Remove urgent', 'Remove billing'],
    restore: 'Restore tags',
  },
  {
    address: TOKEN_PAGE,
    items: 'recipients',
    crosses: [
      'Remove design@example.com',
      'Remove billing@example.com',
      'Remove support@example.com',
    ],
    restore: 'Restore recipients',
  },
] as const

/** A phone's window and a laptop's: the rows wrap to more lines on the phone. */
const WIDTHS: readonly number[] = [390, 1280]

/**
 * Opens a specimen on its own page in a window of the given width and waits until it has run.
 *
 * @param page - The page.
 * @param address - The specimen page's address.
 * @param width - The window's width in px.
 */
async function openSpecimen(
  page: Page,
  address: string,
  width: number,
): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Reads where a box's top stands on the page, rounded to the pixel, so that a scroll of the window does not count.
 *
 * @param locator - The box.
 * @returns Its top in px from the page's top.
 */
async function pageTopOf(locator: Locator): Promise<number> {
  return locator.evaluate((element) =>
    Math.round(element.getBoundingClientRect().top + window.scrollY),
  )
}

/**
 * Finds the button that draws a cross, hidden or not, so that a cross is still found once its press has hidden it.
 *
 * @param page - The page.
 * @param name - The cross's name.
 * @returns The button.
 */
function crossButton(page: Page, name: string): Locator {
  return page.getByRole('button', { name, exact: true, includeHidden: true })
}

/** How a cross is drawn round its item's words, in px of the window. */
interface CrossDrawing {
  /** Where the item's words end on the right: the end of the last letter, or of the ellipsis that cuts them. */
  readonly wordsRight: number
  /** The left edge of each painted part of the cross (a ground, or a ring with its offset and width). */
  readonly paintedLefts: readonly number[]
  /** The cross's hit area. */
  readonly hit: { readonly width: number; readonly height: number }
}

/**
 * Reads, in the page, where a cross's painted parts stand against its item's words: the button that draws the cross
 * and its `::before`, each counted when it paints a ground (`background-color` that shows) or an outline.
 *
 * @param cross - The button that draws the cross.
 * @param what - Which painted parts to read: the grounds (a hover disc) or the outlines (the keyboard's ring).
 * @returns The words' end, the painted parts' left edges and the hit area.
 */
async function readCross(
  cross: Locator,
  what: 'grounds' | 'outlines',
): Promise<CrossDrawing> {
  return cross.evaluate((element, kind) => {
    const item = element.parentElement
    const words = item?.querySelector('.t')
    const crossBox = element.getBoundingClientRect()
    // The parts of the cross that can paint: the button, and a drawn ::before where its place in the button puts it
    const partsOf = (): { box: DOMRect; style: CSSStyleDeclaration }[] => {
      const before = getComputedStyle(element, '::before')
      const isBeforeDrawn =
        before.content !== 'none' && before.display !== 'none'
      return [
        { box: crossBox, style: getComputedStyle(element) },
        ...(isBeforeDrawn
          ? [
              {
                box: new DOMRect(
                  crossBox.left + Number.parseFloat(before.left),
                  crossBox.top + Number.parseFloat(before.top),
                  Number.parseFloat(before.width),
                  Number.parseFloat(before.height),
                ),
                style: before,
              },
            ]
          : []),
      ]
    }
    // Where a part's painting starts: a ring reaches out by its offset and its width; a ground covers its box
    const paintedLeftOf = ({
      box,
      style,
    }: {
      box: DOMRect
      style: CSSStyleDeclaration
    }): number | null => {
      const ringWidth = Number.parseFloat(style.outlineWidth)
      const hasRing = style.outlineStyle !== 'none' && ringWidth > 0
      const hasGround =
        !/^(?:transparent|rgba\(.*, 0\))$/u.test(style.backgroundColor) &&
        box.width > 0
      // The read asks for the rings or for the grounds
      if (kind === 'outlines') {
        return hasRing
          ? box.left - Number.parseFloat(style.outlineOffset) - ringWidth
          : null
      }
      return hasGround ? box.left : null
    }
    return {
      wordsRight: words?.getBoundingClientRect().right ?? Number.NaN,
      paintedLefts: partsOf()
        .map(paintedLeftOf)
        .filter((left) => left !== null),
      hit: { width: crossBox.width, height: crossBox.height },
    }
  }, what)
}

// One test for each row of removable items and each width
for (const { address, items, crosses, restore } of REMOVABLE_ROWS) {
  // A phone and a laptop
  for (const width of WIDTHS) {
    test(`${restore} stays where it stood at ${String(width)}px while every one of the ${items} is removed, and brings every one of them back above it`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, address, width)
      const restoreButton = page.getByRole('button', { name: restore })
      const atRest = await pageTopOf(restoreButton)

      // Act
      // Each cross in turn, as a reader removes the whole row
      for (const cross of crosses) {
        await crossButton(page, cross).click()
      }
      const allRemoved = await pageTopOf(restoreButton)
      const hiddenWhenRemoved = await Promise.all(
        crosses.map(async (cross) => crossButton(page, cross).isHidden()),
      )
      await restoreButton.click()
      const restored = await pageTopOf(restoreButton)

      // Assert
      expect({ allRemoved, restored }).toEqual({
        allRemoved: atRest,
        restored: atRest,
      })
      expect(hiddenWhenRemoved).toEqual(crosses.map(() => true))
      // Every cross of the row is back, each with its item
      for (const cross of crosses) {
        await expect(crossButton(page, cross)).toBeVisible()
      }
    })
  }

  test(`the keyboard's ring on each cross of the ${items} stands clear of the item's words, and the cross keeps its 44px hit area`, async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openSpecimen(page, address, 1280)
    // A key first, so that the browser draws the keyboard's ring on the focus a script then moves
    await page.keyboard.press('Tab')
    const drawings: CrossDrawing[] = []

    // Act
    // Each cross of the row
    for (const cross of crosses) {
      await crossButton(page, cross).focus()
      drawings.push(await readCross(crossButton(page, cross), 'outlines'))
    }

    // Assert
    expect(
      drawings.map(({ wordsRight, paintedLefts, hit }) => ({
        rings: paintedLefts.length,
        ringsClearOfTheWords: paintedLefts.every((left) => left >= wordsRight),
        hit,
      })),
    ).toEqual(
      crosses.map(() => ({
        rings: 1,
        ringsClearOfTheWords: true,
        hit: { width: 44, height: 44 },
      })),
    )
  })

  test(`the hover disc of each cross of the ${items} stands clear of the item's words`, async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openSpecimen(page, address, 1280)
    const drawings: CrossDrawing[] = []

    // Act
    // Each cross of the row, under the pointer in turn
    for (const cross of crosses) {
      await crossButton(page, cross).hover()
      drawings.push(await readCross(crossButton(page, cross), 'grounds'))
    }

    // Assert
    // A touch screen has no hover and paints no disc: what a pointer paints must stand clear of the words
    expect(
      drawings.map(({ wordsRight, paintedLefts }) =>
        paintedLefts.every((left) => left >= wordsRight),
      ),
    ).toEqual(crosses.map(() => true))
  })
}

test(`a press of Enter in the token field's "Add a recipient" box keeps the page, the typed address, the tokens and the focus in the box`, async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, TOKEN_PAGE, 1280)
  const box = page.getByRole('textbox', { name: 'Add a recipient' })
  await crossButton(page, 'Remove design@example.com').click()
  await box.fill('new@example.com')
  await page.evaluate(() => Reflect.set(window, 'beforeReturn', true))
  const loads: string[] = []
  page.on('framenavigated', (frame) => {
    // Only a load of the specimen's own document counts
    if (frame === page.mainFrame()) {
      loads.push(frame.url())
    }
  })

  // Act
  await box.press('Enter')

  // Assert
  expect(await page.evaluate(() => Reflect.has(window, 'beforeReturn'))).toBe(
    true,
  )
  expect(loads).toEqual([])
  await expect(box).toBeFocused()
  await expect(box).toHaveValue('new@example.com')
  await expect(crossButton(page, 'Remove design@example.com')).toBeHidden()
})

test(`a press of Enter in the token field's "Add a recipient" box inside the entry's stage keeps the specimen, the typed address and the focus in the box`, async ({
  page,
}) => {
  // Arrange
  await page.goto(TOKEN_STAGE)
  const view = page.locator('.stage-view')
  await expect(view).toHaveAttribute('data-phase', 'ready', {
    timeout: STAGE_READY_MS,
  })
  await page.getByRole('button', { name: 'Operate the specimen' }).click()
  await expect(view).toHaveAttribute('data-entered', '')
  const frame = page.locator('iframe.stage-frame').contentFrame()
  const box = frame.getByRole('textbox', { name: 'Add a recipient' })
  await box.fill('new@example.com')
  const specimen = page.frames().find((each) => each.url().includes(TOKEN_PAGE))
  await specimen?.evaluate(() => Reflect.set(window, 'beforeReturn', true))
  const loads: Frame[] = []
  page.on('framenavigated', (navigated) => {
    // A load of the stage's specimen or of the entry page counts
    if (navigated === specimen || navigated === page.mainFrame()) {
      loads.push(navigated)
    }
  })

  // Act
  await box.press('Enter')

  // Assert
  expect(
    await specimen?.evaluate(() => Reflect.has(window, 'beforeReturn')),
  ).toBe(true)
  expect(loads).toEqual([])
  await expect(box).toBeFocused()
  await expect(box).toHaveValue('new@example.com')
})
