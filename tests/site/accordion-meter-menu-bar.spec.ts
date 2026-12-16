import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { measureHitAreas } from './hit-area.ts'
import { filmOfTransitionsWhile } from './transition-film.ts'
import type { TransitionLook } from './transition-film.ts'

/** The three specimens this file operates: the accordion, the meter and the menu bar. */
const ACCORDION_PAGE = '/specimens/accordion--help-list'
const METER_PAGE = '/specimens/meter--drive-and-battery'
const MENU_BAR_PAGE = '/specimens/menu-bar--notes-window'

/**
 * Opens a specimen and waits until its island has run.
 *
 * @param page - The page.
 * @param address - The specimen page's address.
 */
async function openSpecimen(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

test('pressing a collapsed accordion header opens its panel and closes the one that was open', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, ACCORDION_PAGE)
  const delivery = page.getByRole('button', { name: 'Delivery times' })
  const returns = page.getByRole('button', { name: 'Returns' })
  await expect(delivery).toHaveAttribute('aria-expanded', 'true')

  // Act
  await returns.click()

  // Assert
  await expect(returns).toHaveAttribute('aria-expanded', 'true')
  await expect(delivery).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByRole('status')).toHaveText('Open now: Returns.')
})

/**
 * Reads the top of a header once the panel above it has folded: Base UI takes a closed panel out of the page when its
 * fold has ended, so the read waits for that and not for a time.
 *
 * @param page - The page, with the accordion's Delivery times just pressed shut.
 * @param header - The pressed header.
 * @returns The header's top in the window, in px.
 */
async function topOnceFolded(page: Page, header: Locator): Promise<number> {
  await expect(
    page.getByRole('region', { name: 'Delivery times' }),
  ).toHaveCount(0)
  return (await header.boundingBox())?.y ?? 0
}

// protects=a press on a header under the open panel leaves the header where it stood, at the page's start too
// (`v1-wd-21`); fails_when=the panel above folds and takes the header up with it, where no scroll can take it back;
// no_claim=several panels at once, where nothing folds
test("from the page's start, a mouse press on Returns under the open Delivery times leaves Returns where it stood at 1280 px", async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, ACCORDION_PAGE)
  const returns = page.getByRole('button', { name: 'Returns' })
  const scrollAtStart = await page.evaluate(() => window.scrollY)
  const topBefore = (await returns.boundingBox())?.y ?? 0

  // Act
  await returns.click()
  const topAfter = await topOnceFolded(page, returns)

  // Assert
  expect(scrollAtStart).toBe(0)
  await expect(returns).toHaveAttribute('aria-expanded', 'true')
  expect(Math.abs(topAfter - topBefore)).toBeLessThanOrEqual(1)
})

test("from the page's start, Enter on Returns under the open Delivery times leaves Returns where it stood at 1280 px", async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, ACCORDION_PAGE)
  const returns = page.getByRole('button', { name: 'Returns' })
  await returns.focus()
  const topBefore = (await returns.boundingBox())?.y ?? 0

  // Act
  await page.keyboard.press('Enter')
  const topAfter = await topOnceFolded(page, returns)

  // Assert
  await expect(returns).toHaveAttribute('aria-expanded', 'true')
  expect(Math.abs(topAfter - topBefore)).toBeLessThanOrEqual(1)
})

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  test("from the page's start, a tap on Returns under the open Delivery times leaves Returns where it stood at 390 px", async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, ACCORDION_PAGE)
    const returns = page.getByRole('button', { name: 'Returns' })
    const scrollAtStart = await page.evaluate(() => window.scrollY)
    const topBefore = (await returns.boundingBox())?.y ?? 0

    // Act
    await returns.tap()
    const topAfter = await topOnceFolded(page, returns)

    // Assert
    expect(scrollAtStart).toBe(0)
    await expect(returns).toHaveAttribute('aria-expanded', 'true')
    expect(Math.abs(topAfter - topBefore)).toBeLessThanOrEqual(1)
  })
})

/** What the read of a help list says about one of its lines. */
interface HelpListRow {
  /** How far the value's box starts after the end of the longest name's words, in whole px. */
  readonly gapPx: number
  /** Whether the value's first line of words is on its name's first line: their middles under 2px apart. */
  readonly isOnTheNamesLine: boolean
}

/**
 * Reads each line of a help list (`dl`): how far its value stands after the names, and whether it stands on its name's
 * line. A line of words is compared by its middle, and never by its top: the name and the value are set in two faces,
 * and a face's words stand as far inside a line as the face's height leaves, which differs by engine and machine
 * (Albert Sans's words stood 2px below the top of their 20px line in Firefox on Linux and 1px on a Mac, so that a top
 * read against the value's box gave a value on its name's line as off it, #714). Words of any face on one line share
 * its middle.
 *
 * Called by the tests of the accordion's help list, and by the proof that the read finds values wrapped under their
 * names.
 *
 * @param list - The help list's `dl`.
 * @returns One row for each value, in the list's order.
 *
 * @example
 * ```ts
 * await readHelpListRows(page.locator('dl')) // => [{ gapPx: 24, isOnTheNamesLine: true }, …]
 * ```
 */
async function readHelpListRows(list: Locator): Promise<HelpListRow[]> {
  return list.evaluate((element) => {
    /** The middle of an element's first line of words, and where its words end. */
    const wordsOf = (part: Element): { middle: number; right: number } => {
      const words = document.createRange()
      words.selectNodeContents(part)
      const firstLine = words.getClientRects()[0]
      return {
        middle:
          firstLine === undefined
            ? Number.NaN
            : (firstLine.top + firstLine.bottom) / 2,
        right: words.getBoundingClientRect().right,
      }
    }
    // Each name's words, not its cell: a cell stretched over a wide column ends far after its words
    const names = [...element.querySelectorAll('dt')].map(wordsOf)
    const namesEnd = Math.max(...names.map((name) => name.right))
    return [...element.querySelectorAll('dd')].map((value, index) => ({
      gapPx: Math.round(value.getBoundingClientRect().left - namesEnd),
      isOnTheNamesLine:
        Math.abs(wordsOf(value).middle - (names[index]?.middle ?? Number.NaN)) <
        2,
    }))
  })
}

// A laptop, where the names and the values once stood 1000px apart, and a phone
for (const width of [1280, 390]) {
  test(`at ${String(width)} px each line of the accordion's help list stands its value 24px after the header names, on the name's line, so that a name and its value read as one row (#588)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await openSpecimen(page, ACCORDION_PAGE)
    const list = page.locator('section[aria-labelledby="report-heading"] dl')

    // Act
    const rows = await readHelpListRows(list)

    // Assert
    expect(rows).toEqual([
      { gapPx: 24, isOnTheNamesLine: true },
      { gapPx: 24, isOnTheNamesLine: true },
      { gapPx: 24, isOnTheNamesLine: true },
      { gapPx: 24, isOnTheNamesLine: true },
    ])
  })
}

// protects=the read of the help list tells a value on its name's line from one wrapped under it, in every engine, with a
// sans face for the names and a monospaced one for the values as the specimen has (#714); fails_when=a value that stands
// a line under its name reads as on it, or a value beside its name reads as off it; no_claim=the specimen's own faces,
// which the two tests above read
test("the help list's read finds values wrapped under their names off their names' lines, and values beside their names on them", async ({
  page,
}) => {
  // Arrange
  const rowsOf = (columns: string): string =>
    `<dl style="display: grid; grid-template-columns: ${columns}; column-gap: 24px; margin: 0; font: 14px/20px sans-serif">${[
      'Delivery times',
      'Returns',
      'Sizing guide',
      'Gift wrapping',
    ]
      .map(
        (name) =>
          `<dt>${name}</dt><dd style="margin: 0; font-family: monospace; white-space: nowrap">aria-expanded="false"</dd>`,
      )
      .join('')}</dl>`
  await page.setViewportSize({ width: 1280, height: 900 })

  // Act
  await page.setContent(
    `<body style="margin: 16px">${rowsOf('max-content')}</body>`,
  )
  const wrapped = await readHelpListRows(page.locator('dl'))
  await page.setContent(
    `<body style="margin: 16px">${rowsOf('max-content auto')}</body>`,
  )
  const beside = await readHelpListRows(page.locator('dl'))

  // Assert
  expect(wrapped.map((row) => row.isOnTheNamesLine)).toEqual([
    false,
    false,
    false,
    false,
  ])
  expect(beside).toEqual([
    { gapPx: 24, isOnTheNamesLine: true },
    { gapPx: 24, isOnTheNamesLine: true },
    { gapPx: 24, isOnTheNamesLine: true },
    { gapPx: 24, isOnTheNamesLine: true },
  ])
})

test("in the stage's 342 px each value of the accordion's help list keeps one line, and aria-expanded never breaks at its hyphen (#588)", async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 342, height: 900 })
  await openSpecimen(page, ACCORDION_PAGE)
  const list = page.locator('section[aria-labelledby="report-heading"] dl')

  // Act
  const linesOfEachValue = await list.evaluate((element) =>
    [...element.querySelectorAll('dd')].map((value) => {
      const words = document.createRange()
      words.selectNodeContents(value)
      return new Set(
        [...words.getClientRects()].map((line) => Math.round(line.top)),
      ).size
    }),
  )

  // Assert
  expect(linesOfEachValue).toEqual([1, 1, 1, 1])
})

test('Enter and Space on a focused accordion header open and close its panel', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, ACCORDION_PAGE)
  const sizing = page.getByRole('button', { name: 'Sizing guide' })
  await sizing.focus()

  // Act
  await page.keyboard.press('Enter')

  // Assert
  await expect(sizing).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Space')
  await expect(sizing).toHaveAttribute('aria-expanded', 'false')
})

test('in several-at-once mode two accordion panels stand open together, and the switched-off header cannot be pressed', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, ACCORDION_PAGE)
  await page.getByRole('radio', { name: 'Several at once' }).click()

  // Act
  await page.getByRole('button', { name: 'Returns' }).click()

  // Assert
  await expect(
    page.getByRole('button', { name: 'Delivery times' }),
  ).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('button', { name: 'Returns' })).toHaveAttribute(
    'aria-expanded',
    'true',
  )
  await expect(
    page.getByRole('button', { name: 'Gift wrapping' }),
  ).toBeDisabled()
  await expect(page.getByRole('status')).toHaveText(
    'Open now: Delivery times, Returns.',
  )
})

test('the arrow keys on the meter slider move the meter through its three regions and End reaches the maximum', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, METER_PAGE)
  const meter = page.getByRole('meter')
  await expect(meter).toHaveAttribute('aria-valuenow', '62')
  const slider = page.getByRole('slider', { name: 'Set the value' })
  await slider.focus()

  // Act
  await page.keyboard.press('Home')

  // Assert
  await expect(meter).toHaveAttribute('aria-valuenow', '0')
  await expect(page.getByText('Optimum', { exact: true }).first()).toBeVisible()
  await page.keyboard.press('End')
  await expect(meter).toHaveAttribute('aria-valuenow', '100')
  await expect(meter).toHaveAttribute(
    'aria-valuetext',
    '100 percent of the drive is used',
  )
})

test('choosing a battery makes a high value the good one and rewords the meter', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, METER_PAGE)
  await page.getByRole('button', { name: 'Full' }).click()

  // Act
  await page.getByRole('radio', { name: 'High (a battery)' }).click()

  // Assert
  await expect(page.getByRole('meter')).toHaveAttribute(
    'aria-valuetext',
    '100 percent charged',
  )
  await expect(page.locator('p', { hasText: 'Optimum' }).first()).toBeVisible()
})

test('the menu bar opens a menu from its word, the Right arrow switches to the next menu, and Escape puts the focus back on the word', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, MENU_BAR_PAGE)
  const file = page.getByRole('menuitem', { name: 'File' })
  const edit = page.getByRole('menuitem', { name: 'Edit' })
  await file.focus()

  // Act
  await page.keyboard.press('ArrowDown')

  // Assert
  await expect(page.getByRole('menuitem', { name: /^New note/u })).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(edit).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('menuitem', { name: /^Undo/u })).toHaveAttribute(
    'aria-disabled',
    'true',
  )
  await page.keyboard.press('Escape')
  // The File menu that the Right arrow left is still fading out on a slow engine as the Edit menu goes, so two menus can
  // stand for a moment: a count waits for the last to go, where `toBeHidden` throws at the sight of two
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(edit).toBeFocused()
})

test('choosing Save in the File menu closes it and the status line says so; ticking Show ruler keeps the View menu open', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, MENU_BAR_PAGE)

  // Act
  await page.getByRole('menuitem', { name: 'File' }).click()
  await page.getByRole('menuitem', { name: /^Save/u }).click()

  // Assert
  await expect(page.getByRole('status')).toHaveText(
    'Last choice: Chose Save. The menu closed.',
  )
  await expect(page.getByRole('menu')).toBeHidden()
  await page.getByRole('menuitem', { name: 'View' }).click()
  await page.getByRole('menuitemcheckbox', { name: 'Show ruler' }).click()
  await expect(page.getByRole('menu')).toBeVisible()
  await expect(page.getByRole('status')).toHaveText(
    'Last choice: The ruler is shown. The menu stayed open.',
  )
})

/** The widths the menu bar and the meter are read at: the stage's own window, a phone, a tablet and a laptop. */
const WIDTHS = [
  { width: 342, height: 700 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
] as const

/**
 * Waits two frames, so that a popup Base UI has just opened has been placed and has finished any enter that a switch skips.
 *
 * @param page - The page.
 */
async function settle(page: Page): Promise<void> {
  await page.evaluate(
    async () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolve()
          })
        })
      }),
  )
}

/**
 * Opens a menu of the menu bar by pressing its word, and waits until it stands in place.
 *
 * @param page - The page of the menu bar specimen.
 * @param word - The word on the bar: File, Edit or View.
 */
async function openMenu(page: Page, word: string): Promise<void> {
  await page.getByRole('menuitem', { name: word, exact: true }).click()
  await expect(page.getByRole('menu')).toBeVisible()
  await settle(page)
}

/**
 * Waits until no menu stands on the page any more: a closing menu is still on the page while it fades, and a role query
 * counts it as hidden before that, so the count of the elements themselves is what says the close is over.
 *
 * @param page - The page.
 */
async function waitForNoMenu(page: Page): Promise<void> {
  await expect.poll(async () => page.locator('[role="menu"]').count()).toBe(0)
}

/**
 * Names the element that has the focus as the keys see it: its role, its words, and whether Base UI has lit it
 * (`data-highlighted`).
 *
 * @param page - The page.
 * @returns `<role>|<words>|lit` or `<role>|<words>|unlit`; `none` when nothing has the focus.
 */
async function focusedItem(page: Page): Promise<string> {
  return page.evaluate(() => {
    const element = document.activeElement
    // Nothing has the focus
    if (element === null) {
      return 'none'
    }
    const lit = element.hasAttribute('data-highlighted') ? 'lit' : 'unlit'
    return `${element.getAttribute('role') ?? element.tagName}|${(element.textContent ?? '').trim()}|${lit}`
  })
}

/** What the sampler notes at each frame about the menus on the page. */
interface MenuSample {
  /** How many `role=menu` elements stand on the page. */
  readonly standing: number
  /** How many of them are drawn (opacity above 0.01). */
  readonly drawn: number
  /** How many of them are part way through a fade (opacity between 0.01 and 0.99). */
  readonly fading: number
  /** How many animations and transitions run on the page. */
  readonly running: number
  /** The longest of them, in milliseconds. */
  readonly longestMs: number
}

/**
 * Starts a sampler that notes, at every frame, how many menus stand on the page and how many are drawn.
 *
 * @param page - The page.
 */
async function startMenuSampler(page: Page): Promise<void> {
  await page.evaluate(() => {
    const samples: MenuSample[] = []
    Reflect.set(window, 'menuSamples', samples)
    Reflect.set(window, 'menuSamplerStopped', false)
    const sample = (): void => {
      const opacities = [...document.querySelectorAll('[role="menu"]')].map(
        (menu) => Number(getComputedStyle(menu).opacity),
      )
      samples.push({
        standing: opacities.length,
        drawn: opacities.filter((opacity) => opacity > 0.01).length,
        fading: opacities.filter((opacity) => opacity > 0.01 && opacity < 0.99)
          .length,
        running: document.getAnimations().length,
        longestMs: Math.max(
          0,
          ...document
            .getAnimations()
            .map((animation) => Number(animation.effect?.getTiming().duration)),
        ),
      })
      // Sampling goes on until the test stops it
      if (Reflect.get(window, 'menuSamplerStopped') !== true) {
        requestAnimationFrame(sample)
      }
    }
    requestAnimationFrame(sample)
  })
}

/**
 * Stops the sampler and gives what it saw.
 *
 * @param page - The page.
 * @returns One sample for each frame since {@link startMenuSampler}.
 */
async function stopMenuSampler(page: Page): Promise<MenuSample[]> {
  return page.evaluate(() => {
    Reflect.set(window, 'menuSamplerStopped', true)
    const samples: MenuSample[] = Reflect.get(window, 'menuSamples')
    return samples
  })
}

/**
 * Waits until the menu on the page has finished the transitions that opened it, so that every fade or frame read after
 * this is what the test does next, not the opening. Two frames after the press (as {@link settle} waits) the opening's
 * 150 ms are still running, and on a loaded machine they may not have begun: Base UI takes its starting style off a
 * frame after the menu comes, and React writes that a task later, so the fade can begin as late as the frame after the
 * two (#745: a sampler started there read the File menu at opacity 0 for two frames). The fade has begun once the
 * starting style is gone, and has ended once its transitions settle.
 *
 * Called by the tests of the menu bar's close and switches, after {@link openMenu}.
 *
 * @param page - The page, with a menu open.
 */
async function waitForMenuToHaveEntered(page: Page): Promise<void> {
  await expect(page.getByRole('menu')).not.toHaveAttribute(
    'data-starting-style',
  )
  await page.getByRole('menu').evaluate(async (menu) => {
    // A transition that is replaced settles as cancelled, which is as ended as one that finished
    await Promise.allSettled(
      menu.getAnimations().map(async (animation) => animation.finished),
    )
  })
}

/**
 * Starts a recorder of the fades of the menus: each opacity transition that begins on a menu is noted with its length
 * in milliseconds, read from the transition's own timeline. The note is made when the browser starts the transition, so
 * it does not depend on how many frames a slow machine draws while the fade runs.
 *
 * @param page - The page.
 */
async function startMenuFadeRecorder(page: Page): Promise<void> {
  await page.evaluate(() => {
    const fades: number[] = []
    Reflect.set(window, 'menuFades', fades)
    addEventListener(
      'transitionrun',
      (event) => {
        const menu = event.target
        // Only the opacity of a menu is a fade of a menu
        if (
          !(menu instanceof Element) ||
          menu.getAttribute('role') !== 'menu' ||
          event.propertyName !== 'opacity'
        ) {
          return
        }
        const fade = menu
          .getAnimations()
          .find(
            (animation) =>
              animation instanceof CSSTransition &&
              animation.transitionProperty === 'opacity',
          )
        fades.push(Number(fade?.effect?.getTiming().duration))
      },
      { capture: true },
    )
  })
}

/**
 * Gives the fades that {@link startMenuFadeRecorder} noted.
 *
 * @param page - The page.
 * @returns The length of each opacity transition that began on a menu, in milliseconds.
 */
async function stopMenuFadeRecorder(page: Page): Promise<number[]> {
  return page.evaluate(() => {
    const fades: number[] = Reflect.get(window, 'menuFades')
    return fades
  })
}

/**
 * Reads how an item of the open menu is drawn: its outline and whether it has a fill.
 *
 * @param page - The page.
 * @param name - The start of the item's words.
 * @returns The outline's width and style, and the item's background colour.
 */
async function lookOf(
  page: Page,
  name: RegExp,
): Promise<{ outline: string; style: string; fill: string }> {
  return page
    .getByRole('menuitem', { name })
    .or(page.getByRole('menuitemcheckbox', { name }))
    .or(page.getByRole('menuitemradio', { name }))
    .evaluate((element) => {
      const look = getComputedStyle(element)
      return {
        outline: look.outlineWidth,
        style: look.outlineStyle,
        fill: look.backgroundColor,
      }
    })
}

// protects=a keyboard reader moves from one menu of the bar to its neighbour with the Right and Left arrows and lands on
// the neighbour's first usable item, lit, wrapping at both ends, as the page's own key says ("the first item has the
// focus"); fails_when=the focus stays on the menu's box with no item lit, or the arrows stop at the ends;
// no_claim=the pointer's way of switching, and the order of the keys beyond the first item
test('with a menu open, the Right and Left arrows move to the neighbour menu and light its first usable item, wrapping at both ends', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, MENU_BAR_PAGE)
  await page.getByRole('menuitem', { name: 'File', exact: true }).focus()
  await page.keyboard.press('ArrowDown')
  await expect
    .poll(async () => focusedItem(page))
    .toBe('menuitem|New noteCtrl+N|lit')
  const seen: string[] = []

  // Act
  for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft']) {
    await page.keyboard.press(key)
    await expect.poll(async () => focusedItem(page)).not.toContain('menu|')
    await settle(page)
    seen.push(await focusedItem(page))
  }

  // Assert
  expect(seen).toEqual([
    'menuitem|CutCtrl+X|lit',
    'menuitemcheckbox|Show ruler|lit',
    'menuitem|New noteCtrl+N|lit',
    'menuitemcheckbox|Show ruler|lit',
  ])
})

// protects=the Right and Left arrows hand over to the neighbour menu also when the menu was opened with the mouse, where
// the focus stands on the menu's box and Firefox's own arrows moved the focus to the neighbour's word with no menu open;
// fails_when=the neighbour menu stays closed or its first item is not lit; no_claim=a touch screen, which has no arrow keys
test('with a menu opened by a mouse press, the Right and Left arrows light the first usable item of the neighbour menu', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, MENU_BAR_PAGE)
  await openMenu(page, 'File')

  // Act
  await page.keyboard.press('ArrowRight')
  await expect
    .poll(async () => focusedItem(page))
    .toBe('menuitem|CutCtrl+X|lit')
  const afterRight = await focusedItem(page)
  await page.keyboard.press('ArrowLeft')
  await expect
    .poll(async () => focusedItem(page))
    .toBe('menuitem|New noteCtrl+N|lit')
  const afterLeft = await focusedItem(page)

  // Assert
  expect([afterRight, afterLeft]).toEqual([
    'menuitem|CutCtrl+X|lit',
    'menuitem|New noteCtrl+N|lit',
  ])
  await expect(
    page.getByRole('menuitem', { name: 'File', exact: true }),
  ).toHaveAttribute('aria-expanded', 'true')
})

// protects=the menu bar's other keys keep working after the arrows were fixed: Down and Enter on a word open its menu
// on the first usable item, Escape closes it and puts the focus back on the word, Home and End go to the ends, a typed
// letter goes to the item that starts with it, and the arrows stop on an item that is switched off;
// fails_when=any of them stops, or the arrows skip a switched-off item; no_claim=the keys of a submenu, which the bar has
// none of
test('Down and Enter open a menu on its first usable item, and Home, End, a typed letter and the arrows move through the Edit menu, stopping on the switched-off items', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, MENU_BAR_PAGE)
  const edit = page.getByRole('menuitem', { name: 'Edit', exact: true })
  await edit.focus()

  // Act
  await page.keyboard.press('Enter')
  await expect
    .poll(async () => focusedItem(page))
    .toBe('menuitem|CutCtrl+X|lit')
  const afterEnter = await focusedItem(page)
  await page.keyboard.press('ArrowUp')
  await expect.poll(async () => focusedItem(page)).toContain('|Redo')
  const afterUp = await focusedItem(page)
  await page.keyboard.press('Home')
  await expect.poll(async () => focusedItem(page)).toContain('|Undo')
  const afterHome = await focusedItem(page)
  await page.keyboard.press('End')
  await expect.poll(async () => focusedItem(page)).toContain('|Paste')
  const afterEnd = await focusedItem(page)
  await page.keyboard.press('c')
  await expect.poll(async () => focusedItem(page)).toContain('|Cut')
  const afterLetter = await focusedItem(page)
  await page.keyboard.press('Escape')

  // Assert
  expect([afterEnter, afterUp, afterHome, afterEnd, afterLetter]).toEqual([
    'menuitem|CutCtrl+X|lit',
    'menuitem|RedoCtrl+Y|lit',
    'menuitem|UndoCtrl+Z|lit',
    'menuitem|PasteCtrl+V|lit',
    'menuitem|CutCtrl+X|lit',
  ])
  await expect(page.getByRole('menu')).toBeHidden()
  await expect(edit).toBeFocused()
})

// protects=the "Last choice" line of the menu bar is always readable: no open menu, at any of the four widths, covers
// it; fails_when=a popup's box meets the line's box;
// no_claim=where a menu opens when the window is far shorter than the specimen
test('no open menu covers the Last choice line at 342, 390, 768 and 1280 px', async ({
  page,
}) => {
  // Arrange
  const covered: string[] = []

  // Each width reads the three menus in turn
  for (const size of WIDTHS) {
    await page.setViewportSize(size)
    await openSpecimen(page, MENU_BAR_PAGE)

    // Act
    for (const word of ['File', 'Edit', 'View']) {
      await openMenu(page, word)
      const meeting = await page.evaluate(() => {
        const menu = document
          .querySelector('[role="menu"]')
          ?.getBoundingClientRect()
        const line = document
          .querySelector('[role="status"]')
          ?.getBoundingClientRect()
        // A page without the two has nothing to compare
        if (menu === undefined || line === undefined) {
          return 'a box is missing'
        }
        const isOverlapping =
          menu.left < line.right &&
          line.left < menu.right &&
          menu.top < line.bottom &&
          line.top < menu.bottom
        return isOverlapping ? 'covered' : 'clear'
      })
      // A menu that meets the line is named with its width and its word
      if (meeting !== 'clear') {
        covered.push(`${String(size.width)} ${word}: ${meeting}`)
      }
      await page.keyboard.press('Escape')
      await waitForNoMenu(page)
    }
  }

  // Assert
  expect(covered).toEqual([])
})

// protects=a switch from one menu to its neighbour by the Right arrow is one swap: at no frame are two menus drawn, and
// none is left without a menu in the middle of it; fails_when=the old menu fades out over the new one as it did for 165 ms,
// or the new menu comes a frame after the old one went (a test below builds that page); no_claim=the
// pointer's switch (the next test), what a screen reader says, and the opening's fade, which the sampler starts after
// (a loaded runner began it as late as the sampler's first frame, which read the File menu at opacity 0: #745)
test('switching to the neighbour menu with the Right arrow never draws two menus at one frame', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, MENU_BAR_PAGE)
  await openMenu(page, 'File')
  await waitForMenuToHaveEntered(page)
  await startMenuSampler(page)

  // Act
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('menuitem', { name: /^Cut/u })).toBeFocused()
  await page.waitForTimeout(300)
  const samples = await stopMenuSampler(page)

  // Assert
  expect(Math.max(...samples.map((sample) => sample.drawn))).toBe(1)
  expect(Math.min(...samples.map((sample) => sample.drawn))).toBe(1)
})

// protects=a switch by the pointer is the same single swap: with the File menu open, moving to the Edit word draws one
// menu at every frame; fails_when=two menus cross-fade, or a frame has none (the next test builds that page);
// no_claim=a touch screen, which has no hover, and the opening's fade, which the sampler starts after (#745)
test(
  'switching to the neighbour menu by hovering its word never draws two menus at one frame',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await openSpecimen(page, MENU_BAR_PAGE)
    await openMenu(page, 'File')
    await waitForMenuToHaveEntered(page)
    await startMenuSampler(page)
    const edit = await page
      .getByRole('menuitem', { name: 'Edit', exact: true })
      .boundingBox()

    // Act
    await page.mouse.move((edit?.x ?? 0) + 10, (edit?.y ?? 0) + 10)
    await expect(page.getByRole('menuitem', { name: /^Cut/u })).toBeVisible()
    await page.waitForTimeout(300)
    const samples = await stopMenuSampler(page)

    // Assert
    expect(Math.max(...samples.map((sample) => sample.drawn))).toBe(1)
    expect(Math.min(...samples.map((sample) => sample.drawn))).toBe(1)
  },
)

// protects=the two switch tests above find a switch that leaves a frame with no menu: on a page built wrong, where the
// new menu keeps its starting style's opacity of 0 for the frame before Base UI takes that style off (as a switch in
// two steps draws the old menu gone and the new one not yet there), the sampler reads a frame with no menu drawn, for
// the pointer and for the Right arrow; fails_when=the sampler no longer reads the frames of the switch, or starts after
// them; no_claim=the real specimen, which the tests above read
test(
  'a switch that draws one frame with no menu, on a page built wrong, is a frame the sampler finds, by the pointer and by the Right arrow',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    const fewestDrawn: number[] = []

    // Act
    // The pointer's switch, and then the Right arrow's, each from a fresh page
    for (const move of ['pointer', 'Right arrow']) {
      await openSpecimen(page, MENU_BAR_PAGE)
      // The page built wrong: a menu that comes by a switch is not drawn until Base UI takes its starting style off
      await page.addStyleTag({
        content:
          '[role="menu"][data-instant="group"][data-starting-style] { opacity: 0 !important; }',
      })
      await openMenu(page, 'File')
      await waitForMenuToHaveEntered(page)
      await startMenuSampler(page)
      // The pointer moves onto the next word, or the Right arrow hands the bar over to it
      if (move === 'pointer') {
        const edit = await page
          .getByRole('menuitem', { name: 'Edit', exact: true })
          .boundingBox()
        await page.mouse.move((edit?.x ?? 0) + 10, (edit?.y ?? 0) + 10)
        await expect(
          page.getByRole('menuitem', { name: /^Cut/u }),
        ).toBeVisible()
      } else {
        await page.keyboard.press('ArrowRight')
        await expect(
          page.getByRole('menuitem', { name: /^Cut/u }),
        ).toBeFocused()
      }
      await page.waitForTimeout(300)
      const samples = await stopMenuSampler(page)
      fewestDrawn.push(Math.min(...samples.map((sample) => sample.drawn)))
    }

    // Assert
    expect(fewestDrawn).toEqual([0, 0])
  },
)

// protects=a close still fades, and quickly: the menu's opacity runs a transition that lasts 150 ms at most (an opening
// takes 150 ms), read from the transition's own timeline and not from the frames a machine happens to draw while it
// runs; fails_when=a close is abrupt (no transition on the menu's opacity) or slower than an opening; no_claim=the exact
// curve
test('closing a menu with Escape fades it out over 150 ms or less', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, MENU_BAR_PAGE)
  await openMenu(page, 'File')
  // The opening's fade has ended, so that the fade the recorder notes is the close's
  await waitForMenuToHaveEntered(page)
  await startMenuFadeRecorder(page)

  // Act
  await page.keyboard.press('Escape')
  await waitForNoMenu(page)
  const fades = await stopMenuFadeRecorder(page)

  // Assert
  expect(fades).toHaveLength(1)
  expect(fades[0]).toBeGreaterThan(0)
  expect(fades[0]).toBeLessThanOrEqual(150)
})

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  // protects=a reader who asked for no motion sees the menus open, switch and close in one frame, with no transition
  // running; fails_when=any transition or animation runs while a menu opens, switches or closes; no_claim=the length of
  // the frame
  test('a menu opens, switches to its neighbour and closes with no animation running', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, MENU_BAR_PAGE)
    await startMenuSampler(page)

    // Act
    await openMenu(page, 'File')
    await page.keyboard.press('ArrowRight')
    await expect(page.getByRole('menuitem', { name: /^Cut/u })).toBeFocused()
    await page.keyboard.press('Escape')
    await waitForNoMenu(page)
    const samples = await stopMenuSampler(page)

    // Assert
    expect(Math.max(...samples.map((sample) => sample.running))).toBe(0)
    expect(Math.max(...samples.map((sample) => sample.drawn))).toBe(1)
    expect(Math.max(...samples.map((sample) => sample.fading))).toBe(0)
  })
})

// protects=the ring inside an item is the keyboard's: Down on a word lights the first item with the 2 px outline;
// fails_when=the keyboard's highlight loses its outline; no_claim=the colour of the outline
test('the item that the keys light draws a 2 px outline and a fill', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, MENU_BAR_PAGE)
  await page.getByRole('menuitem', { name: 'File', exact: true }).focus()

  // Act
  await page.keyboard.press('ArrowDown')
  await expect
    .poll(async () => focusedItem(page))
    .toBe('menuitem|New noteCtrl+N|lit')
  const lit = await lookOf(page, /^New note/u)
  const plain = await lookOf(page, /^Close note/u)

  // Assert
  expect([lit.outline, lit.style]).toEqual(['2px', 'solid'])
  expect(lit.fill).not.toBe(plain.fill)
})

// protects=an item under the pointer lightens and draws no outline, and the outline comes back as soon as a key moves
// the highlight and goes again when the pointer does; fails_when=the pointer draws the keyboard's 2 px ring;
// no_claim=touch, which the next group reads
test(
  'the item under the pointer has the fill and no outline, and the outline is the keys',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await openSpecimen(page, MENU_BAR_PAGE)
    await openMenu(page, 'File')
    const save = await page
      .getByRole('menuitem', { name: /^Save/u })
      .boundingBox()
    const saveAt = { x: (save?.x ?? 0) + 30, y: (save?.y ?? 0) + 10 }

    // Act
    await page.mouse.move(saveAt.x, saveAt.y)
    await expect(
      page.getByRole('menuitem', { name: /^Save/u }),
    ).toHaveAttribute('data-highlighted', '')
    const underPointer = await lookOf(page, /^Save/u)
    const other = await lookOf(page, /^New note/u)
    await page.keyboard.press('ArrowDown')
    await expect.poll(async () => focusedItem(page)).toContain('|Close note')
    const byKeys = await lookOf(page, /^Close note/u)
    await page.mouse.move(saveAt.x + 5, saveAt.y + 2)
    await expect(
      page.getByRole('menuitem', { name: /^Save/u }),
    ).toHaveAttribute('data-highlighted', '')
    const backUnderPointer = await lookOf(page, /^Save/u)

    // Assert
    expect(underPointer.outline).toBe('0px')
    expect(underPointer.fill).not.toBe(other.fill)
    expect([byKeys.outline, byKeys.style]).toEqual(['2px', 'solid'])
    expect(backUnderPointer.outline).toBe('0px')
  },
)

test.describe('with a finger', () => {
  test.use({ hasTouch: true })

  // protects=a finger leaves no ring on the row it tapped while the menu stays open, and the tapped items change
  // their setting; fails_when=a tapped checkbox or radio row keeps the outline, or the tap does nothing;
  // no_claim=a finger that holds a row down (the press shade)
  test('tapping the ruler checkbox and the Large radio item leaves no outline on any row while the menu stays open', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, MENU_BAR_PAGE)
    await page.getByRole('menuitem', { name: 'View', exact: true }).tap()
    await expect(page.getByRole('menu')).toBeVisible()
    await settle(page)

    // Act
    await page.getByRole('menuitemcheckbox', { name: 'Show ruler' }).tap()
    await expect(
      page.getByRole('menuitemcheckbox', { name: 'Show ruler' }),
    ).toHaveAttribute('aria-checked', 'true')
    await page.getByRole('menuitemradio', { name: 'Large' }).tap()
    await expect(
      page.getByRole('menuitemradio', { name: 'Large' }),
    ).toHaveAttribute('aria-checked', 'true')
    await settle(page)
    const outlines = await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          '[role="menuitemcheckbox"], [role="menuitemradio"]',
        ),
      ].map((item) => {
        const look = getComputedStyle(item)
        return look.outlineStyle === 'none' || look.outlineWidth === '0px'
          ? 'none'
          : look.outlineWidth
      }),
    )

    // Assert
    expect(outlines).toEqual(['none', 'none', 'none', 'none'])
    await expect(page.getByRole('menu')).toBeVisible()
  })

  // protects=every row of each open menu of the bar is a target that a finger presses over 44 by 44 px, the switched-off
  // rows left out; fails_when=a row is lower than 44 px or something lies over it; no_claim=the words on the bar, which the
  // sweep of every page reads (`touch.spec.ts`)
  test('every row of the File, Edit and View menus is a target over 44 by 44 px for a finger', async ({
    page,
  }) => {
    // Arrange
    // A menu that is still growing into place (95 % of its size) would be measured 2 px short
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 390, height: 844 })
    await openSpecimen(page, MENU_BAR_PAGE)
    const small: string[] = []

    // Act
    // Each menu is opened by a tap and its rows measured where a finger lands
    for (const word of ['File', 'Edit', 'View']) {
      await page.getByRole('menuitem', { name: word, exact: true }).tap()
      await expect(page.getByRole('menu')).toBeVisible()
      await settle(page)
      const areas = await measureHitAreas(page.getByRole('menu'))
      small.push(
        ...areas
          .filter((area) => !area.isEnough)
          .map(
            (area) =>
              `${word}: ${area.target}: box ${String(area.box.width)}x${String(area.box.height)}, hit ${String(area.hit.width)}x${String(area.hit.height)}`,
          ),
      )
      await page.keyboard.press('Escape')
      await waitForNoMenu(page)
    }

    // Assert
    expect(small).toEqual([])
  })

  // protects=every action of the menu bar works with a finger: tapping a word opens its menu and tapping Save chooses it;
  // fails_when=a tap on a word or an item does nothing; no_claim=a swipe
  test('tapping File and then Save opens the menu, chooses Save and closes the menu', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, MENU_BAR_PAGE)

    // Act
    await page.getByRole('menuitem', { name: 'File', exact: true }).tap()
    await page.getByRole('menuitem', { name: /^Save/u }).tap()

    // Assert
    await expect(page.getByRole('status')).toHaveText(
      'Last choice: Chose Save. The menu closed.',
    )
    await expect(page.getByRole('menu')).toBeHidden()
  })
})

// Each width, a test of its own, so that the width that fails names itself and no test runs near its time limit: the
// four widths in one test took 21.4 s of its 30 s on the iPhone (#1061)
for (const size of WIDTHS) {
  // protects=the menu bar and the meter fit their window: no horizontal scroll at the stage's 342 px window, a phone, a
  // tablet and a laptop, also with the widest menu open; fails_when=a menu or a line is wider than the window;
  // no_claim=the height
  test(`the menu bar and the meter never scroll sideways at ${String(size.width)} px`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize(size)

    // Act
    // The menu bar, with its widest menu open, then the meter
    await openSpecimen(page, MENU_BAR_PAGE)
    await openMenu(page, 'View')
    const withMenu = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )
    await openSpecimen(page, METER_PAGE)
    const withMeter = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )

    // Assert
    expect(
      withMenu,
      'how far the menu bar with View open reaches past the window, in px',
    ).toBeLessThanOrEqual(0)
    expect(
      withMeter,
      'how far the meter reaches past the window, in px',
    ).toBeLessThanOrEqual(0)
  })
}

/** What the meter's sampler notes at each frame. */
interface MeterSample {
  /** The slider's value. */
  readonly value: number
  /** How much of the track the fill paints, in percent of the track's width. */
  readonly fillPercent: number
  /** The fill's colour. */
  readonly fillColour: string
  /** The region dot's colour. */
  readonly dotColour: string
  /** The words of the region chip. */
  readonly chip: string
  /** How many transitions run on the fill, and the longest of them in milliseconds. */
  readonly easing: { readonly count: number; readonly longestMs: number }
}

/**
 * Starts a sampler that notes, at every frame, the slider's value and what the fill, the dot and the chip show.
 *
 * @param page - The page of the meter specimen.
 */
async function startMeterSampler(page: Page): Promise<void> {
  await page.evaluate(() => {
    const samples: MeterSample[] = []
    Reflect.set(window, 'meterSamples', samples)
    Reflect.set(window, 'meterSamplerStopped', false)
    const sample = (): void => {
      const fill = document.querySelector('[role="meter"] [data-region]')
      const dot = document.querySelector('p > span[aria-hidden][data-region]')
      const chip = document.querySelector('p > span:not([aria-hidden])')
      const slider = document.querySelector('input[type="range"]')
      const track = fill?.parentElement
      // A page that has none of them yet has nothing to note
      if (
        fill !== null &&
        dot !== null &&
        chip !== null &&
        slider instanceof HTMLInputElement &&
        track instanceof Element
      ) {
        const widths = fill
          .getAnimations()
          .map((animation) => Number(animation.effect?.getTiming().duration))
        const fillBox = fill.getBoundingClientRect()
        const trackBox = track.getBoundingClientRect()
        // The fill is as wide as its track and slides in from the left (`translate`), so the box of the fill is always
        // the track's width: what it paints is what its right edge leaves inside the track
        const paintedPx = Math.min(
          Math.max(fillBox.right - trackBox.left, 0),
          trackBox.width,
        )
        samples.push({
          value: Number(slider.value),
          fillPercent: (paintedPx / trackBox.width) * 100,
          fillColour: getComputedStyle(fill).backgroundColor,
          dotColour: getComputedStyle(dot).backgroundColor,
          chip: chip.textContent,
          easing: { count: widths.length, longestMs: Math.max(0, ...widths) },
        })
      }
      // Sampling goes on until the test stops it
      if (Reflect.get(window, 'meterSamplerStopped') !== true) {
        requestAnimationFrame(sample)
      }
    }
    requestAnimationFrame(sample)
  })
}

/**
 * Stops the meter's sampler and gives what it saw.
 *
 * @param page - The page.
 * @returns One sample for each frame since {@link startMeterSampler}.
 */
async function stopMeterSampler(page: Page): Promise<MeterSample[]> {
  return page.evaluate(() => {
    Reflect.set(window, 'meterSamplerStopped', true)
    const samples: MeterSample[] = Reflect.get(window, 'meterSamples')
    return samples
  })
}

/**
 * Names the region a value is in for a drive, where a lower value is the good one.
 *
 * @param value - The meter's value.
 * @returns The chip's words for it.
 */
function regionNameOfDrive(value: number): string {
  // Up to 40 is the good part of the range, 80 and over the bad part
  if (value <= 40) {
    return 'Optimum'
  }
  return value < 80 ? 'Sub-optimal' : 'Even less good'
}

/**
 * Says how far the fill, the dot and the chip stood from the slider across a run of frames.
 *
 * @param samples - The frames.
 * @returns The widest gap between the value and the fill in percentage points, how many frames the dot's colour differed
 * from the fill's, and how many frames the chip's words differed from the value's region.
 */
function followingOf(samples: readonly MeterSample[]): {
  widestGap: number
  dotApart: number
  chipApart: number
} {
  return {
    widestGap: Math.max(
      ...samples.map((sample) => Math.abs(sample.value - sample.fillPercent)),
    ),
    dotApart: samples.filter((sample) => sample.dotColour !== sample.fillColour)
      .length,
    chipApart: samples.filter(
      (sample) => sample.chip !== regionNameOfDrive(sample.value),
    ).length,
  }
}

// protects=the meter's fill is where the slider is while it is held: dragged from 30 % to 90 % of its length in steps of
// 17 ms, the fill's width is the value within one percentage point at every frame, and the chip, the dot and the fill
// change region together; fails_when=a transition that restarts at each input leaves the fill behind (it stayed at
// 62 % for 240 ms and reached 91 % at 423 ms); no_claim=a touch drag, which makes the same input events
test(
  'dragging the slider keeps the fill within one point of the value at every frame, and the chip and the dot change region with it',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await openSpecimen(page, METER_PAGE)
    const box = await page
      .getByRole('slider', { name: 'Set the value' })
      .boundingBox()
    const middle = (box?.y ?? 0) + (box?.height ?? 0) / 2
    const at = (share: number): number =>
      (box?.x ?? 0) + (box?.width ?? 0) * share
    await startMeterSampler(page)

    // Act
    await page.mouse.move(at(0.3), middle)
    await page.mouse.down()
    // The pointer moves in twenty steps, 17 ms apart, as a hand drags
    for (let step = 1; step <= 20; step++) {
      await page.mouse.move(at(0.3 + (0.6 * step) / 20), middle)
      await page.waitForTimeout(17)
    }
    await page.mouse.up()
    await page.waitForTimeout(100)
    const samples = await stopMeterSampler(page)
    const following = followingOf(samples)
    const values = samples.map((sample) => sample.value)

    // Assert
    expect(Math.max(...values) - Math.min(...values)).toBeGreaterThan(40)
    expect(following.widestGap).toBeLessThanOrEqual(1)
    expect(following.dotApart).toBe(0)
    expect(following.chipApart).toBe(0)
  },
)

// protects=the same holds for a key held on the slider: twenty-five presses of the Right arrow take the value across the
// bad limit at 80 and the fill, the dot and the chip follow it frame by frame; fails_when=the fill lags or the colours
// part; no_claim=the key's repeat rate
test('holding the Right arrow on the slider keeps the fill on the value, across the limit at 80', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, METER_PAGE)
  await page.getByRole('slider', { name: 'Set the value' }).focus()
  await startMeterSampler(page)

  // Act
  for (let press = 0; press < 25; press++) {
    await page.keyboard.press('ArrowRight')
  }
  await expect(page.getByRole('meter')).toHaveAttribute('aria-valuenow', '87')
  await page.waitForTimeout(100)
  const samples = await stopMeterSampler(page)
  const following = followingOf(samples)

  // Assert
  expect(following.widestGap).toBeLessThanOrEqual(1)
  expect(following.dotApart).toBe(0)
  expect(following.chipApart).toBe(0)
  expect(samples.at(-1)?.chip).toBe('Even less good')
})

/** The meter's parts that its film looks at, in the page's order: the track, the fill that slides in it, the region dot and the chip's words. */
const METER_PARTS = [
  '[role="meter"] :has(> [data-region])',
  '[role="meter"] [data-region]',
  'p > [data-region]',
  'p:has(> [data-region]) > span:not([aria-hidden])',
].join(', ')

/** One picture of the meter's film, as the test of its four buttons reads it. */
interface MeterPicture {
  /** How much of the track the fill paints, in percent of the track's width. */
  readonly paintedPercent: number
  /** The length of the transition on the fill, in milliseconds: 0 where none runs. */
  readonly fillTransitionMs: number
  /** Whether the region dot has the fill's colour. */
  readonly isDotWithFill: boolean
  /** The words of the region chip. */
  readonly chip: string
}

/**
 * Gives one part of a picture of the meter's film, by its place in {@link METER_PARTS}.
 *
 * @param picture - The looks of one picture.
 * @param place - The part's place: 0 the track, 1 the fill, 2 the dot, 3 the chip.
 * @returns The part's look.
 * @throws When the picture lacks the part: the selector no longer finds it.
 */
function meterPartOf(
  picture: readonly TransitionLook[],
  place: number,
): TransitionLook {
  const look = picture[place]
  // A picture without the part is a mistake of the test
  if (look === undefined) {
    throw new Error(`The picture holds no part ${String(place)} of the meter.`)
  }
  return look
}

/**
 * Reads one picture of the meter's film: how much of the track the fill paints, the transition on it, the dot's colour
 * against the fill's and the chip's words.
 *
 * @param picture - The looks of one picture, the parts of {@link METER_PARTS} in order.
 * @returns The picture, read.
 */
function meterPictureOf(picture: readonly TransitionLook[]): MeterPicture {
  const track = meterPartOf(picture, 0)
  const fill = meterPartOf(picture, 1)
  const trackWidth = track.drawnRightPx - track.drawnLeftPx
  // The fill is as wide as its track and slides in from the left (`translate`): what it paints is what its right edge
  // leaves inside the track
  const paintedPx = Math.min(
    Math.max(fill.drawnRightPx - track.drawnLeftPx, 0),
    trackWidth,
  )
  return {
    paintedPercent: (paintedPx / trackWidth) * 100,
    fillTransitionMs: fill.transitionMs,
    isDotWithFill:
      meterPartOf(picture, 2).backgroundColor === fill.backgroundColor,
    chip: meterPartOf(picture, 3).text,
  }
}

/**
 * Says whether a picture shows the fill on its way: its transition held and the fill more than one point from where it
 * started and from where it ends.
 *
 * @param picture - One picture of the film.
 * @param lowest - The least the fill paints in the film.
 * @param highest - The most the fill paints in the film.
 * @returns Whether the fill stands between the two with its transition running.
 */
function isFillOnItsWay(
  picture: MeterPicture,
  lowest: number,
  highest: number,
): boolean {
  return (
    picture.fillTransitionMs > 0 &&
    picture.paintedPercent > lowest + 1 &&
    picture.paintedPercent < highest - 1
  )
}

/**
 * Tells how the fill went to a button's value in one film: whether it eased (a picture of the transition's own timeline
 * stands between the fill's start and its end), where it ended, the longest transition, and in how many pictures the
 * dot's colour or the chip's words parted from the fill's region.
 *
 * @param film - The pictures, the page before the press first and the page after the transitions last.
 * @param value - The button's value.
 * @returns One line, such as `eases to 100, at most 200 ms, dot apart 0, chip apart 0`.
 */
function easingOf(film: readonly MeterPicture[], value: number): string {
  const shares = film.map((picture) => picture.paintedPercent)
  const lowest = Math.min(...shares)
  const highest = Math.max(...shares)
  const isEasing = film.some((picture) =>
    isFillOnItsWay(picture, lowest, highest),
  )
  const end = Math.round(film.at(-1)?.paintedPercent ?? -1)
  const longest = Math.max(...film.map((picture) => picture.fillTransitionMs))
  const dotApart = film.filter((picture) => !picture.isDotWithFill).length
  const chipApart = film
    .slice(1)
    .filter((picture) => picture.chip !== regionNameOfDrive(value)).length
  return `${isEasing ? 'eases' : 'jumps'} to ${String(end)}, at most ${String(longest)} ms, dot apart ${String(dotApart)}, chip apart ${String(chipApart)}`
}

// protects=the four buttons still ease the fill to their value, in 200 ms or less, while the region's colours change at
// once with the chip; fails_when=a button's jump has no easing, or the colour eases behind the chip; no_claim=the curve.
// The fill is read on its transition's own timeline (`filmOfTransitionsWhile`): a sampler of the frames that the iPad
// drew saw one frame of Full's transition and then its end, and called it a jump (#913)
test('Down 5, Up 5, Empty and Full ease the fill in 200 ms or less, with the dot and the chip changing at once', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, METER_PAGE)
  const eased: string[] = []

  // Act
  // Each button in turn, from where the one before left the fill
  for (const [button, value] of [
    ['Full', 100],
    ['Down 5', 95],
    ['Empty', 0],
    ['Up 5', 5],
  ] as const) {
    const pictures = await filmOfTransitionsWhile(
      page,
      METER_PARTS,
      async () => {
        await page.getByRole('button', { name: button, exact: true }).click()
        await expect(page.getByRole('meter')).toHaveAttribute(
          'aria-valuenow',
          String(value),
        )
      },
    )
    eased.push(`${button}: ${easingOf(pictures.map(meterPictureOf), value)}`)
  }

  // Assert
  expect(eased).toEqual([
    'Full: eases to 100, at most 200 ms, dot apart 0, chip apart 0',
    'Down 5: eases to 95, at most 200 ms, dot apart 0, chip apart 0',
    'Empty: eases to 0, at most 200 ms, dot apart 0, chip apart 0',
    'Up 5: eases to 5, at most 200 ms, dot apart 0, chip apart 0',
  ])
})

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  // protects=a reader who asked for no motion sees the fill stand on the value the moment a button is pressed, with no
  // transition running; fails_when=a transition runs on the fill; no_claim=the length of the frame
  test('Full puts the fill at 100 % at once and runs no transition on it', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, METER_PAGE)
    await startMeterSampler(page)

    // Act
    await page.getByRole('button', { name: 'Full', exact: true }).click()
    await expect(page.getByRole('meter')).toHaveAttribute(
      'aria-valuenow',
      '100',
    )
    await page.waitForTimeout(100)
    const samples = await stopMeterSampler(page)
    const afterPress = samples.filter((sample) => sample.value === 100)

    // Assert
    expect(afterPress.length).toBeGreaterThan(0)
    expect(afterPress.map((sample) => sample.fillPercent)).toEqual(
      afterPress.map(() => 100),
    )
    expect(Math.max(...samples.map((sample) => sample.easing.count))).toBe(0)
  })
})

test.describe('with a finger', () => {
  test.use({ hasTouch: true })

  // protects=every control of the meter works with a finger: the step buttons and the switch of the good end;
  // fails_when=a tap does nothing; no_claim=dragging the slider with a finger
  test('tapping Up 5, Full and the battery switch moves the value and rewords the meter', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, METER_PAGE)

    // Act
    await page.getByRole('button', { name: 'Up 5', exact: true }).tap()
    const afterUp = await page.getByRole('meter').getAttribute('aria-valuenow')
    await page.getByRole('button', { name: 'Full', exact: true }).tap()
    await page.getByRole('radio', { name: 'High (a battery)' }).tap()

    // Assert
    expect(afterUp).toBe('67')
    await expect(page.getByRole('meter')).toHaveAttribute(
      'aria-valuetext',
      '100 percent charged',
    )
  })
})
