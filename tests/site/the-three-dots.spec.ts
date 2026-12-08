import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { pressTab } from './tab-key.ts'

/** The page of The Three Dots specimen, which the tests open on its own, with every menu closed. */
const DOTS_PAGE = '/specimens/the-three-dots--overflow-menu?state=closed'

/** The same page asked for its open state: the menu of the second row is out when the page appears. */
const DOTS_PAGE_OPEN = '/specimens/the-three-dots--overflow-menu?state=open'

/** The documents of the list, top to bottom, as the page starts. */
const DOCUMENTS = [
  'Quarterly plan',
  'Release notes',
  'Team handbook',
  'Budget sheet',
  'Design review',
  'Launch checklist',
]

/**
 * Opens the page and waits until its island has run.
 *
 * @param page - The page.
 * @param address - The specimen page's address.
 */
async function openPage(
  page: Page,
  address: string = DOTS_PAGE,
): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Finds the three dots button of a document.
 *
 * @param page - The specimen page.
 * @param name - The document's name.
 * @returns The button.
 */
function dotsOf(page: Page, name: string): Locator {
  return page.getByRole('button', { name: `More actions for ${name}` })
}

/**
 * Finds an item of the open menu by its words.
 *
 * @param page - The specimen page.
 * @param words - The start of the item's name.
 * @returns The item.
 */
function item(page: Page, words: string): Locator {
  return page.getByRole('menuitem', { name: new RegExp(`^${words}`) })
}

/**
 * Reads the colours that make a control look as it does: its fill, its outline and its text colour.
 *
 * @param locator - The control or its sample.
 * @returns The computed values.
 */
async function lookOf(locator: Locator): Promise<{
  background: string
  filter: string
  outline: string
  color: string
}> {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element)
    return {
      background: style.backgroundColor,
      filter: style.filter,
      outline: `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}`,
      color: style.color,
    }
  })
}

/**
 * Waits until every animation and transition of the page that ends has ended, so that a rule checked is the rule of the
 * state, not of a frame on its way.
 *
 * @param page - The specimen page.
 */
async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await Promise.all(
      document
        .getAnimations()
        .filter(
          (animation) =>
            animation.effect?.getComputedTiming().endTime !== Infinity,
        )
        .map(async (animation) => animation.finished.catch(() => undefined)),
    )
  })
}

test('a mouse press on the three dots of a row opens that row’s menu of five items under the button, and a press outside closes it and puts the focus back', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPage(page)

  // Act
  await dotsOf(page, 'Budget sheet').click()
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  const items = await page.getByRole('menuitem').allTextContents()
  const expanded = await dotsOf(page, 'Budget sheet').getAttribute(
    'aria-expanded',
  )
  // A press on the empty part of the title's row, which no control of the page takes
  await page.mouse.click(600, 34)

  // Assert
  expect(items).toEqual([
    'Rename…',
    'Duplicate',
    'Move to…',
    'PublishOffline',
    'Delete',
  ])
  expect(expanded).toBe('true')
  await expect(menu).toBeHidden()
  await expect(dotsOf(page, 'Budget sheet')).toBeFocused()
  await expect(page.getByRole('status')).toHaveText('Menu closed.')
})

test('the keyboard opens a menu with Enter, the arrow keys, Home and End move over the items, the disabled one included, and Escape closes it and returns the focus to the three dots', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPage(page)
  await dotsOf(page, 'Team handbook').focus()

  // Act
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menu')).toBeVisible()
  await expect(item(page, 'Rename')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(item(page, 'Duplicate')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(item(page, 'Move to')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  const afterThree = await page.evaluate(
    () => document.activeElement?.textContent,
  )
  await page.keyboard.press('ArrowDown')
  const afterFour = await page.evaluate(
    () => document.activeElement?.textContent,
  )
  await page.keyboard.press('End')
  const afterEnd = await page.evaluate(
    () => document.activeElement?.textContent,
  )
  await page.keyboard.press('Home')
  const afterHome = await page.evaluate(
    () => document.activeElement?.textContent,
  )
  await page.keyboard.press('Escape')

  // Assert
  expect(afterThree).toBe('PublishOffline')
  expect(afterFour).toBe('Delete')
  expect(afterEnd).toBe('Delete')
  expect(afterHome).toBe('Rename…')
  await expect(page.getByRole('menu')).toBeHidden()
  await expect(dotsOf(page, 'Team handbook')).toBeFocused()
})

test('typing a letter jumps to the item that starts with it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPage(page)
  await dotsOf(page, 'Team handbook').focus()
  await page.keyboard.press('Enter')
  await expect(item(page, 'Rename')).toBeFocused()

  // Act
  await page.keyboard.press('m')

  // Assert
  await expect(item(page, 'Move to')).toBeFocused()
})

test('choosing Rename with Enter closes the menu, says what was chosen, names the row in words and returns the focus to its three dots', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPage(page)
  await dotsOf(page, 'Budget sheet').focus()
  await page.keyboard.press('Enter')
  await expect(item(page, 'Rename')).toBeFocused()

  // Act
  await page.keyboard.press('Enter')

  // Assert
  await expect(page.getByRole('menu')).toBeHidden()
  await expect(page.getByRole('status')).toHaveText(
    'Rename chosen for Budget sheet.',
  )
  await expect(page.locator('[data-list-phase]')).toHaveText('Chosen')
  await expect(page.locator('[data-document-id="budget-sheet"]')).toContainText(
    'Rename chosen',
  )
  await expect(dotsOf(page, 'Budget sheet')).toBeFocused()
})

test('the disabled Publish item says Offline, cannot be chosen by a press, and the danger item is red and stands apart under a line', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPage(page)
  await dotsOf(page, 'Budget sheet').click()
  await expect(page.getByRole('menu')).toBeVisible()
  await settle(page)
  const disabledLook = await lookOf(item(page, 'Publish'))
  const restingDangerLook = await lookOf(item(page, 'Delete'))
  const plainLook = await lookOf(item(page, 'Duplicate'))
  await page.keyboard.press('End')
  await expect(item(page, 'Delete')).toBeFocused()
  // The item's wash eases in over 150 ms, and the look is read where the ease has ended
  await settle(page)
  const dangerLook = await lookOf(item(page, 'Delete'))

  // Act
  await item(page, 'Publish').click({ force: true })

  // Assert
  await expect(item(page, 'Publish')).toHaveAttribute('aria-disabled', 'true')
  await expect(item(page, 'Publish')).toContainText('Offline')
  await expect(page.getByRole('menu')).toBeVisible()
  await expect(page.getByRole('status')).toHaveText(
    'Menu open for Budget sheet.',
  )
  expect(disabledLook.color).toBe(
    (await lookOf(page.locator('[data-sample="disabled-item"]'))).color,
  )
  expect(restingDangerLook.color).not.toBe(plainLook.color)
  expect(dangerLook.color).toBe(
    (await lookOf(page.locator('[data-sample="danger-item"]'))).color,
  )
  expect(dangerLook.background).toBe(
    (await lookOf(page.locator('[data-sample="danger-item"]'))).background,
  )
  await expect(page.getByRole('menu').getByRole('separator')).toHaveCount(1)
})

test(
  'the three dots at rest, under the pointer, pressed, open and focused look like their samples on the key',
  { tag: '@chromium' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openPage(page)
    const dots = dotsOf(page, 'Quarterly plan')
    const rest = await lookOf(dots)

    // Act
    await dots.hover()
    const hover = await lookOf(dots)
    // A real press opens the menu at once, and the focus moves into it a frame later, which ends the button's :active:
    // a read after `mouse.down()` races that frame. So the press look is read with :active held on the button.
    const session = await page.context().newCDPSession(page)
    await session.send('DOM.enable')
    await session.send('CSS.enable')
    const { root } = await session.send('DOM.getDocument', { depth: 0 })
    const { nodeId } = await session.send('DOM.querySelector', {
      nodeId: root.nodeId,
      selector: '#file-quarterly-plan',
    })
    await session.send('CSS.forcePseudoState', {
      nodeId,
      forcedPseudoClasses: ['active'],
    })
    const press = await lookOf(dots)
    await session.send('CSS.forcePseudoState', {
      nodeId,
      forcedPseudoClasses: [],
    })
    await page.mouse.down()
    await page.mouse.up()
    await expect(page.getByRole('menu')).toBeVisible()
    await page.mouse.move(640, 20)
    const open = await lookOf(dots)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('menu')).toBeHidden()
    await page.getByRole('radio', { name: 'Vertical' }).focus()
    await dots.focus()
    await pressTab(page, 'back')
    await pressTab(page)
    const focus = await lookOf(dots)

    // Assert
    expect(rest.background).toBe(
      (await lookOf(page.locator('[data-sample="rest"]'))).background,
    )
    expect(hover.background).toBe(
      (await lookOf(page.locator('[data-sample="hover"]'))).background,
    )
    expect(press.background).toBe(
      (await lookOf(page.locator('[data-sample="press"]'))).background,
    )
    expect(press.filter).toBe(
      (await lookOf(page.locator('[data-sample="press"]'))).filter,
    )
    expect(press.filter).toBe('brightness(0.82)')
    expect(open.background).toBe(
      (await lookOf(page.locator('[data-sample="open-button"]'))).background,
    )
    expect(focus.outline).toBe(
      (await lookOf(page.locator('[data-sample="focus"]'))).outline,
    )
  },
)

test('Delete takes the row away, says how many are left, and moves the focus to the three dots of the row that took its place', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPage(page)
  await dotsOf(page, 'Team handbook').focus()
  await page.keyboard.press('Enter')
  await expect(item(page, 'Rename')).toBeFocused()
  await page.keyboard.press('End')
  await expect(item(page, 'Delete')).toBeFocused()

  // Act
  await page.keyboard.press('Enter')

  // Assert
  await expect(page.locator('li[data-document-id]')).toHaveCount(5)
  await expect(dotsOf(page, 'Team handbook')).toHaveCount(0)
  await expect(page.getByRole('status')).toHaveText(
    'Deleted Team handbook. 5 documents left.',
  )
  await expect(dotsOf(page, 'Budget sheet')).toBeFocused()
})

test('deleting every document shows No documents and a way back, and Restore brings the six rows back with the focus on the first', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPage(page)

  // Act
  // Each row is deleted from its own menu, top to bottom, by the keyboard
  for (const name of DOCUMENTS) {
    await dotsOf(page, name).focus()
    await page.keyboard.press('Enter')
    await expect(item(page, 'Rename')).toBeFocused()
    await page.keyboard.press('End')
    await page.keyboard.press('Enter')
    await expect(dotsOf(page, name)).toHaveCount(0)
  }
  const restore = page.getByRole('button', {
    name: 'Restore the sample documents',
  })

  // Assert
  await expect(page.getByText('No documents').first()).toBeVisible()
  await expect(page.locator('[data-list-phase]')).toHaveText('Empty list')
  await expect(restore).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('li[data-document-id]')).toHaveCount(6)
  await expect(dotsOf(page, 'Quarterly plan')).toBeFocused()
  await expect(page.getByRole('status')).toHaveText('Restored 6 documents.')
})

test('Duplicate puts a copy under its row', async ({ page }) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPage(page)
  await dotsOf(page, 'Budget sheet').click()

  // Act
  await item(page, 'Duplicate').click()

  // Assert
  await expect(page.locator('li[data-document-id]')).toHaveCount(7)
  await expect(dotsOf(page, 'Budget sheet copy')).toBeVisible()
  await expect(page.getByRole('status')).toHaveText(
    'Duplicated Budget sheet as Budget sheet copy.',
  )
})

test('the dots of every row stand up when Vertical is chosen, and lie flat again with Horizontal', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPage(page)
  const shapeOf = async (): Promise<string> =>
    dotsOf(page, 'Quarterly plan').evaluate((button) => {
      const icon = button.firstElementChild?.getBoundingClientRect()
      return (icon?.height ?? 0) > (icon?.width ?? 0) ? 'tall' : 'wide'
    })

  // Act
  const lying = await shapeOf()
  await page.getByRole('radio', { name: 'Vertical' }).click()
  const standing = await shapeOf()
  await page.getByRole('radio', { name: 'Horizontal' }).click()
  const lyingAgain = await shapeOf()

  // Assert
  expect(lying).toBe('wide')
  expect(standing).toBe('tall')
  expect(lyingAgain).toBe('wide')
})

/**
 * Reads how a choice of the Dots switch looks to the reader: how lit it is (its opacity and that of everything around
 * it), the cursor it asks for, whether a pointer can reach it, and its fill.
 *
 * @param choice - The choice's radio, which stays in the page's tree but not in the accessibility tree while it is inert.
 * @returns The computed values.
 */
async function choiceLookOf(choice: Locator): Promise<{
  opacity: number
  cursor: string
  pointerEvents: string
  background: string
}> {
  return choice.evaluate((element) => {
    let opacity = 1
    // The opacity of a parent dims everything in it, so the choice's own is multiplied by each parent's
    for (let node: Element | null = element; node; node = node.parentElement) {
      opacity *= Number(getComputedStyle(node).opacity)
    }
    const style = getComputedStyle(element)
    return {
      opacity: Math.round(opacity * 100) / 100,
      cursor: style.cursor,
      pointerEvents: style.pointerEvents,
      background: style.backgroundColor,
    }
  })
}

test('while a menu is open the Dots choice under it is dimmed to 0.6, asks for the default cursor and shows no hover, a press on it only closes the menu, and once the menu is closed it is as lit as before', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPage(page)
  const vertical = page.locator('[role="radio"]', { hasText: 'Vertical' })
  const atRest = await choiceLookOf(vertical)

  // Act
  await dotsOf(page, 'Quarterly plan').click()
  await expect(page.getByRole('menu')).toBeVisible()
  await settle(page)
  const middle = await vertical.boundingBox()
  await page.mouse.move(
    (middle?.x ?? 0) + (middle?.width ?? 0) / 2,
    (middle?.y ?? 0) + (middle?.height ?? 0) / 2,
  )
  await settle(page)
  const whileMenuIsOpen = await choiceLookOf(vertical)
  await page.mouse.down()
  await page.mouse.up()
  await expect(page.getByRole('menu')).toBeHidden()
  await settle(page)
  await page.mouse.move(0, 0)
  await settle(page)
  const afterMenuCloses = await choiceLookOf(vertical)

  // Assert
  expect(atRest).toEqual({
    opacity: 1,
    cursor: 'pointer',
    pointerEvents: 'auto',
    background: 'rgba(0, 0, 0, 0)',
  })
  expect(whileMenuIsOpen).toEqual({
    opacity: 0.6,
    cursor: 'default',
    pointerEvents: 'none',
    background: 'rgba(0, 0, 0, 0)',
  })
  expect(afterMenuCloses).toEqual(atRest)
  // The press only closed the menu: the choice did not change
  await expect(page.getByRole('radio', { name: 'Horizontal' })).toBeChecked()
})

test('the menu of the last row flips above its button where the screen has no room below, and stays inside the screen', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 600 })
  await openPage(page)
  // The list is scrolled until the last row stands at the bottom edge of the window
  await page.evaluate(() => {
    const scroller = document.querySelector('main')
    const last = document.querySelector(
      '[aria-label="More actions for Launch checklist"]',
    )
    // A page without either has nothing to scroll
    if (scroller === null || last === null) {
      return
    }
    scroller.scrollTop += last.getBoundingClientRect().bottom - innerHeight + 16
  })

  const button = await dotsOf(page, 'Launch checklist').boundingBox()

  // Act
  await page.mouse.click(
    (button?.x ?? 0) + (button?.width ?? 0) / 2,
    (button?.y ?? 0) + (button?.height ?? 0) / 2,
  )
  const popup = page.getByRole('menu')
  await expect(popup).toBeVisible()
  const placement = await popup.evaluate((menu) => {
    const box = menu.getBoundingClientRect()
    const button = document
      .querySelector('[aria-label="More actions for Launch checklist"]')
      ?.getBoundingClientRect()
    return {
      side: menu.closest('[data-side]')?.getAttribute('data-side'),
      bottom: box.bottom,
      top: box.top,
      buttonTop: button?.top ?? 0,
      innerHeight,
    }
  })

  // Assert
  expect(placement.side).toBe('top')
  expect(placement.top).toBeGreaterThanOrEqual(0)
  expect(placement.bottom).toBeLessThanOrEqual(placement.buttonTop)
  expect(placement.bottom).toBeLessThanOrEqual(placement.innerHeight)
})

test('the menu of the first row opens below its button', async ({ page }) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPage(page)

  // Act
  await dotsOf(page, 'Quarterly plan').click()
  const side = await page
    .getByRole('menu')
    .evaluate((menu) => menu.closest('[data-side]')?.getAttribute('data-side'))

  // Assert
  expect(side).toBe('bottom')
})

test('the page asked for its open state starts with the menu of Release notes open, and Escape closes the menu and leaves the page', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })

  // Act
  await openPage(page, DOTS_PAGE_OPEN)

  // Assert
  await expect(page.getByRole('menu')).toBeVisible()
  await expect(page.locator('[data-list-phase]')).toHaveText('Menu open')
  await expect(dotsOf(page, 'Release notes')).toHaveAttribute(
    'aria-expanded',
    'true',
  )
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toBeHidden()
})

test('every state of the three dots and of its menu is named on the key, each with a sample that nothing can focus', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })

  // Act
  await openPage(page)

  // Assert
  // The section is found by its attribute: a role with a name makes Playwright read the reflected ARIA properties of the
  // page's menu, which crashes Firefox's content process (Mozilla bug 2090055)
  const names = await page
    .locator('section[aria-labelledby="states-heading"] h3')
    .allTextContents()
  expect(names).toEqual([
    'Rest',
    'Hover',
    'Focus',
    'Press',
    'Open',
    'Disabled item',
    'Danger item',
    'Chosen',
    'Vertical dots',
    'Empty list',
  ])
  const focusableInSamples = await page.evaluate(
    () =>
      document.querySelectorAll(
        '[data-sample] button, [data-sample] a, [data-sample] [tabindex]',
      ).length,
  )
  expect(focusableInSamples).toBe(0)
  const hiddenSamples = await page.evaluate(() =>
    Array.from(document.querySelectorAll('[data-sample]')).every(
      (sample) => sample.closest('[aria-hidden="true"]') !== null,
    ),
  )
  expect(hiddenSamples).toBe(true)
})

test('with the reduced motion setting on, the menu opens with no transition, and with motion welcome it eases in', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPage(page)
  const durationOf = async (): Promise<string> => {
    await dotsOf(page, 'Quarterly plan').click()
    const menu = page.getByRole('menu')
    await expect(menu).toBeVisible()
    // In the menu's first frame (`data-starting-style`) a phone's engine reports no transition at all (`none`, 0s): the
    // duration is read once the menu says that frame is over
    await expect(menu).not.toHaveAttribute('data-starting-style')
    const duration = await menu.evaluate(
      (element) => getComputedStyle(element).transitionDuration,
    )
    await page.keyboard.press('Escape')
    await expect(menu).toBeHidden()
    return duration
  }

  // Act
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const withMotion = await durationOf()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const withReducedMotion = await durationOf()

  // Assert
  expect(withMotion).toBe('0.15s')
  expect(withReducedMotion).toBe('0s')
})

// One test for each width the page has to hold at
for (const { width, height } of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
]) {
  test(`at ${String(width)} px the page does not scroll sideways, the open menu stays inside the screen, and every control a finger presses is at least 44 px tall and wide`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height })
    await openPage(page)

    // Act
    await dotsOf(page, 'Design review').click()
    await expect(page.getByRole('menu')).toBeVisible()
    await settle(page)
    const layout = await page.evaluate(() => {
      const box = document
        .querySelector('[role="menu"]')
        ?.getBoundingClientRect()
      const controls = [
        ...document.querySelectorAll<HTMLElement>(
          '[aria-label^="More actions for"], [role="menuitem"], [role="radio"]',
        ),
      ]
      return {
        pageOverflow: document.documentElement.scrollWidth - innerWidth,
        menuLeft: box?.left ?? -1,
        menuRight: box?.right ?? -1,
        // The layout size is what a finger finds: a popup still scaling in draws its items a little smaller
        smallest: Math.min(
          ...controls.map((control) =>
            Math.min(control.offsetWidth, control.offsetHeight),
          ),
        ),
        innerWidth,
      }
    })

    // Assert
    expect(layout.pageOverflow).toBeLessThanOrEqual(0)
    expect(layout.menuLeft).toBeGreaterThanOrEqual(0)
    expect(layout.menuRight).toBeLessThanOrEqual(layout.innerWidth)
    expect(layout.smallest).toBeGreaterThanOrEqual(44)
  })
}

test('the page has no accessibility violations that axe finds, at rest, with a menu open, and with the list empty', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPage(page)

  // Act
  const rest = await axeResultsOf(page)
  await dotsOf(page, 'Budget sheet').click()
  await expect(page.getByRole('menu')).toBeVisible()
  await settle(page)
  const open = await axeResultsOf(page)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toBeHidden()
  // Every document has its own dots
  for (const name of DOCUMENTS) {
    await dotsOf(page, name).focus()
    await page.keyboard.press('Enter')
    await expect(item(page, 'Rename')).toBeFocused()
    await page.keyboard.press('End')
    await page.keyboard.press('Enter')
    await expect(dotsOf(page, name)).toHaveCount(0)
  }
  const empty = await axeResultsOf(page)

  // Assert
  expect(rest.violations).toEqual([])
  expect(open.violations).toEqual([])
  expect(empty.violations).toEqual([])
})

test.describe('with a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  test('a tap on the three dots opens the menu inside the screen, a tap on an item chooses it, and a tap outside closes a menu', async ({
    page,
  }) => {
    // Arrange
    await openPage(page)

    // Act
    await dotsOf(page, 'Release notes').tap()
    const menu = page.getByRole('menu')
    await expect(menu).toBeVisible()
    await item(page, 'Rename').tap()
    await expect(menu).toBeHidden()
    const status = await page.getByRole('status').textContent()
    await dotsOf(page, 'Design review').tap()
    await expect(menu).toBeVisible()
    // A tap on the empty part of the title's row
    await page.touchscreen.tap(195, 34)

    // Assert
    expect(status).toBe('Rename chosen for Release notes.')
    await expect(menu).toBeHidden()
    await expect(page.getByRole('status')).toHaveText('Menu closed.')
  })
})
