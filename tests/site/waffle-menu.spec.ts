import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { pressTab, pressTabToControl } from './tab-key.ts'

/** The page of the Waffle menu specimen, which the tests open on its own, with the panel closed. */
const WAFFLE_PAGE = '/specimens/waffle-menu--app-launcher?state=closed'

/** The same page asked to start with the panel open: the variant arrives shut (v1-scan-S04-1), and the address gives the open panel. */
const WAFFLE_PAGE_ASKED_OPEN = '/specimens/waffle-menu--app-launcher?state=open'

/**
 * Opens the page and waits until its island has run.
 *
 * @param page - The page.
 * @param address - The specimen page's address.
 */
async function openPage(
  page: Page,
  address: string = WAFFLE_PAGE,
): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Finds the Apps button.
 *
 * @param page - The specimen page.
 * @returns The button.
 */
function appsButton(page: Page): Locator {
  return page.getByRole('button', { name: 'Apps', exact: true })
}

/**
 * Finds a tile of the panel by its app's id.
 *
 * @param page - The specimen page.
 * @param appId - The app's id.
 * @returns The tile.
 */
function tile(page: Page, appId: string): Locator {
  return page.locator(`[data-tile="${appId}"]`)
}

/**
 * Reads the colours that make a control look as it does: its fill, its outline and its border.
 *
 * @param locator - The control or its sample.
 * @returns The computed values.
 */
async function lookOf(locator: Locator): Promise<{
  background: string
  filter: string
  outline: string
  border: string
  color: string
}> {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element)
    return {
      background: style.backgroundColor,
      filter: style.filter,
      outline: `${style.outlineStyle} ${style.outlineWidth} ${style.outlineColor}`,
      border: `${style.borderTopStyle} ${style.borderTopColor}`,
      color: style.color,
    }
  })
}

/**
 * Reads the opacity of a computed colour, which a browser writes as `rgb(...)`, `rgba(...)` or `oklab(... / 0.2)`.
 *
 * @param color - A computed colour.
 * @returns Its alpha, 1 when the colour has none.
 */
function alphaOf(color: string): number {
  const alpha = (/\/\s*([\d.]+)\s*\)$/u.exec(color) ??
    /,\s*([\d.]+)\)$/u.exec(color))?.[1]
  // A colour with no alpha written is opaque
  return alpha === undefined ? 1 : Number(alpha)
}

/**
 * Waits until every animation and transition of the page that ends has ended, so that a colour read or a rule checked
 * is the colour of the state, not of a frame on its way.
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

test('a mouse press on the Apps button opens a panel of nine tiles under it, and a press outside closes it and puts the focus back on the button', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPage(page)

  // Act
  await appsButton(page).click()
  const panel = page.getByRole('dialog', { name: 'Apps' })
  await expect(panel).toBeVisible()
  const tileCount = await page.locator('[data-tile]').count()
  const expanded = await appsButton(page).getAttribute('aria-expanded')
  await page.getByRole('heading', { level: 2, name: 'States' }).click()

  // Assert
  expect(tileCount).toBe(9)
  expect(expanded).toBe('true')
  await expect(panel).toBeHidden()
  await expect(appsButton(page)).toHaveAttribute('aria-expanded', 'false')
  await expect(appsButton(page)).toBeFocused()
  await expect(page.getByRole('status')).toHaveText('Apps panel closed.')
})

/**
 * Reads how a choice of the Network switch looks to the reader: how lit it is (its opacity and that of everything around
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

test('while the panel is open the Network choice under it is dimmed to 0.6, asks for the default cursor and shows no hover, a press on it only closes the panel, and once the panel is closed it is as lit as before', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPage(page)
  const slow = page.locator('[role="radio"]', { hasText: 'Slow network' })
  const atRest = await choiceLookOf(slow)

  // Act
  await appsButton(page).click()
  await expect(page.getByRole('dialog', { name: 'Apps' })).toBeVisible()
  await settle(page)
  const middle = await slow.boundingBox()
  await page.mouse.move(
    (middle?.x ?? 0) + (middle?.width ?? 0) / 2,
    (middle?.y ?? 0) + (middle?.height ?? 0) / 2,
  )
  await settle(page)
  const whilePanelIsOpen = await choiceLookOf(slow)
  await page.mouse.down()
  await page.mouse.up()
  await expect(page.getByRole('dialog', { name: 'Apps' })).toBeHidden()
  await settle(page)
  await page.mouse.move(0, 0)
  await settle(page)
  const afterPanelCloses = await choiceLookOf(slow)

  // Assert
  expect(atRest).toEqual({
    opacity: 1,
    cursor: 'pointer',
    pointerEvents: 'auto',
    background: 'rgba(0, 0, 0, 0)',
  })
  expect(whilePanelIsOpen).toEqual({
    opacity: 0.6,
    cursor: 'default',
    pointerEvents: 'none',
    background: 'rgba(0, 0, 0, 0)',
  })
  expect(afterPanelCloses).toEqual(atRest)
  // The press only closed the panel: the choice did not change
  await expect(page.getByRole('radio', { name: 'Apps load' })).toBeChecked()
})

test('the panel is a dialog of buttons and not a menu, three tiles to a row, each an icon over its name', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPage(page)

  // Act
  await appsButton(page).click()
  await expect(page.getByRole('dialog', { name: 'Apps' })).toBeVisible()
  const rows = await page.locator('[data-tile]').evaluateAll((tiles) => {
    const tops = tiles.map((found) =>
      Math.round(found.getBoundingClientRect().top),
    )
    return Array.from(new Set(tops)).map(
      (top) => tops.filter((candidate) => candidate === top).length,
    )
  })
  const menuCount = await page.getByRole('menu').count()

  // Assert
  expect(rows).toEqual([3, 3, 3])
  expect(menuCount).toBe(0)
  await expect(tile(page, 'calendar')).toHaveText('Calendar')
  await expect(tile(page, 'calendar').locator('svg')).toBeVisible()
})

test(
  'the button keeps a paler circle while the panel is open than it has at rest, and the sample of each state on the key has the same fill',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openPage(page)
    const rest = await lookOf(appsButton(page))

    // Act
    await appsButton(page).hover()
    const hover = await lookOf(appsButton(page))
    await page.mouse.down()
    const press = await lookOf(appsButton(page))
    await page.mouse.up()
    await expect(page.getByRole('dialog', { name: 'Apps' })).toBeVisible()
    await page.mouse.move(640, 400)
    const open = await lookOf(appsButton(page))

    // Assert
    expect(rest.background).toBe('rgba(0, 0, 0, 0)')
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
      (await lookOf(page.locator('[data-sample="open"]'))).background,
    )
    expect(alphaOf(open.background)).toBe(0.2)
    expect(rest.background).toBe(
      (await lookOf(page.locator('[data-sample="closed"]'))).background,
    )
  },
)

test('the keyboard reaches the Apps button with a ring that matches the sample, opens the panel with Enter, and puts the focus on the first tile', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openPage(page)

  // Act
  await pressTabToControl(page)
  const ring = await lookOf(appsButton(page))
  await page.keyboard.press('Enter')

  // Assert
  expect(ring.outline).toBe(
    (await lookOf(page.locator('[data-sample="focus"]'))).outline,
  )
  await expect(page.getByRole('dialog', { name: 'Apps' })).toBeVisible()
  await expect(tile(page, 'notes')).toBeFocused()
  await expect(page.getByRole('status')).toHaveText('Apps panel open.')
})

test('the arrow keys, Home and End move the focus over the grid, and Enter on a tile opens that app, closes the panel and returns the focus to the button', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPage(page)
  await appsButton(page).focus()
  await page.keyboard.press('Enter')
  await expect(tile(page, 'notes')).toBeFocused()

  // Act
  await page.keyboard.press('ArrowRight')
  await expect(tile(page, 'calendar')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(tile(page, 'tables')).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(tile(page, 'chat')).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(tile(page, 'notes')).toBeFocused()
  await page.keyboard.press('End')
  await expect(tile(page, 'vault')).toBeFocused()
  await page.keyboard.press('Home')
  await expect(tile(page, 'notes')).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')

  // Assert
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Calendar')
  await expect(page.getByRole('dialog', { name: 'Apps' })).toBeHidden()
  await expect(appsButton(page)).toBeFocused()
  await expect(page.getByRole('status')).toHaveText('Opened Calendar.')
})

test('only the focused tile is a Tab stop, and a Tab from the grid leaves the panel and closes it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPage(page)
  await appsButton(page).focus()
  await page.keyboard.press('Enter')
  await expect(tile(page, 'notes')).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(tile(page, 'calendar')).toBeFocused()

  // Act
  const tabStops = await page
    .locator('[data-tile]')
    .evaluateAll((tiles) =>
      tiles
        .filter((found) => found instanceof HTMLElement && found.tabIndex === 0)
        .map((found) => found.getAttribute('data-tile')),
    )
  await pressTab(page)

  // Assert
  expect(tabStops).toEqual(['calendar'])
  await expect(page.getByRole('dialog', { name: 'Apps' })).toBeHidden()
})

test('Escape closes the panel from any tile and puts the focus back on the Apps button', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPage(page)
  await appsButton(page).focus()
  await page.keyboard.press('Enter')
  await expect(tile(page, 'notes')).toBeFocused()
  await page.keyboard.press('End')
  await expect(tile(page, 'vault')).toBeFocused()

  // Act
  await page.keyboard.press('Escape')

  // Assert
  await expect(page.getByRole('dialog', { name: 'Apps' })).toBeHidden()
  await expect(appsButton(page)).toBeFocused()
  await expect(page.getByRole('status')).toHaveText('Apps panel closed.')
})

test('the current app is marked in words and by aria-current, and the mark moves to the app that was opened', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPage(page)
  await appsButton(page).click()
  const currentLook = await lookOf(tile(page, 'notes'))

  // Act
  await tile(page, 'files').click()
  await appsButton(page).click()

  // Assert
  expect(currentLook.border).toBe(
    (await lookOf(page.locator('[data-sample="current"]'))).border,
  )
  expect(alphaOf(currentLook.background)).toBe(0.1)
  await expect(tile(page, 'files')).toHaveAttribute('aria-current', 'true')
  await expect(tile(page, 'files')).toContainText('Current')
  await expect(tile(page, 'notes')).not.toHaveAttribute('aria-current', 'true')
})

test('the locked tile is reachable by the keyboard, looks locked like its sample, says Locked in a word, and says why when pressed while the panel stays open', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPage(page)
  await appsButton(page).click()
  await expect(tile(page, 'notes')).toBeFocused()
  await page.keyboard.press('End')
  await expect(tile(page, 'vault')).toBeFocused()
  const lockedLook = await lookOf(tile(page, 'vault'))

  // Act
  await page.keyboard.press('Enter')

  // Assert
  expect(lockedLook.border).toBe(
    (await lookOf(page.locator('[data-sample="locked"]'))).border,
  )
  expect(lockedLook.color).toBe(
    (await lookOf(page.locator('[data-sample="locked"]'))).color,
  )
  await expect(tile(page, 'vault')).toHaveAttribute('aria-disabled', 'true')
  await expect(tile(page, 'vault')).toContainText('Locked')
  await expect(page.getByRole('status')).toHaveText(
    'Vault is locked. Ask an administrator for access.',
  )
  await expect(page.getByRole('dialog', { name: 'Apps' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Notes')
})

test(
  'a tile under the pointer and a tile pressed look like their samples',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openPage(page)
    await appsButton(page).click()

    // Act
    await tile(page, 'chat').hover()
    const hover = await lookOf(tile(page, 'chat'))
    await page.mouse.down()
    const press = await lookOf(tile(page, 'chat'))
    await page.mouse.up()

    // Assert
    expect(hover.background).toBe(
      (await lookOf(page.locator('[data-sample="hover"]').nth(0))).background,
    )
    expect(alphaOf(press.background)).toBe(0.1)
    expect(press.filter).toBe('brightness(0.82)')
  },
)

test('on a slow network the panel shows nine placeholders and says it is loading, then the tiles take their place and the focus goes to the first', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPage(page)
  await page.getByRole('radio', { name: 'Slow network' }).click()

  // Act
  await appsButton(page).click()
  const panel = page.getByRole('dialog', { name: 'Apps' })
  await expect(panel).toBeVisible()
  const whileWaiting = {
    busy: await panel.locator('[aria-busy="true"]').count(),
    placeholders: await panel.locator('ul[aria-hidden="true"] > li').count(),
    tiles: await page.locator('[data-tile]').count(),
    phase: await page.locator('[data-waffle-phase]').textContent(),
  }

  // Assert
  expect(whileWaiting).toEqual({
    busy: 1,
    placeholders: 9,
    tiles: 0,
    phase: 'Loading',
  })
  await expect(page.locator('[data-tile]')).toHaveCount(9)
  await expect(tile(page, 'notes')).toBeFocused()
  await expect(page.getByRole('status')).toHaveText('Apps loaded.')
})

test('with no apps the panel says No apps yet, closes with Escape and returns the focus to the button', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPage(page)
  await page.getByRole('radio', { name: 'No apps' }).click()

  // Act
  await appsButton(page).click()
  const panel = page.getByRole('dialog', { name: 'Apps' })
  await expect(panel).toContainText('No apps yet')
  const tileCount = await page.locator('[data-tile]').count()
  await page.keyboard.press('Escape')

  // Assert
  expect(tileCount).toBe(0)
  await expect(panel).toBeHidden()
  await expect(appsButton(page)).toBeFocused()
})

test('the page asked to start open has the panel open, and Escape closes the panel and leaves the page', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })

  // Act
  await openPage(page, WAFFLE_PAGE_ASKED_OPEN)

  // Assert
  await expect(page.getByRole('dialog', { name: 'Apps' })).toBeVisible()
  await expect(page.locator('[data-waffle-phase]')).toHaveText('Open')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Apps' })).toBeHidden()
})

test('every state of the Apps button and its panel is named on the key, each with a sample that nothing can focus', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })

  // Act
  await openPage(page)

  // Assert
  // The section is found by its attribute: a role with a name makes Playwright read the reflected ARIA properties of the
  // page's dialog, which crashes Firefox's content process (Mozilla bug 2090055)
  const names = await page
    .locator('section[aria-labelledby="states-heading"] h3')
    .allTextContents()
  expect(names).toEqual([
    'Closed',
    'Open',
    'Hover',
    'Focus',
    'Press',
    'Current',
    'Locked',
    'Loading',
    'Empty',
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

test('with the reduced motion setting on, the panel opens with no transition, and with motion welcome it eases in', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPage(page)
  const durationOf = async (): Promise<string> => {
    await appsButton(page).click()
    const panel = page.getByRole('dialog', { name: 'Apps' })
    await expect(panel).toBeVisible()
    const duration = await panel.evaluate(
      (element) => getComputedStyle(element).transitionDuration,
    )
    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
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
  test(`at ${String(width)} px the page does not scroll sideways, the open panel stays inside the screen, and every control a finger presses is at least 44 px square`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height })
    await openPage(page)

    // Act
    await appsButton(page).click()
    await expect(page.getByRole('dialog', { name: 'Apps' })).toBeVisible()
    await settle(page)
    const layout = await page.evaluate(() => {
      const panel = document.querySelector('[role="dialog"]')
      const box = panel?.getBoundingClientRect()
      const controls = [
        ...document.querySelectorAll<HTMLElement>(
          '[aria-label="Apps"], [data-tile], [role="radio"]',
        ),
      ]
      return {
        pageOverflow: document.documentElement.scrollWidth - innerWidth,
        panelLeft: box?.left ?? -1,
        panelRight: box?.right ?? -1,
        panelBottom: box?.bottom ?? -1,
        // The layout size is what a finger finds: a popup still scaling in draws its items a little smaller
        smallest: Math.min(
          ...controls.map((control) =>
            Math.min(control.offsetWidth, control.offsetHeight),
          ),
        ),
        innerWidth,
        innerHeight,
      }
    })

    // Assert
    expect(layout.pageOverflow).toBeLessThanOrEqual(0)
    expect(layout.panelLeft).toBeGreaterThanOrEqual(0)
    expect(layout.panelRight).toBeLessThanOrEqual(layout.innerWidth)
    expect(layout.panelBottom).toBeLessThanOrEqual(layout.innerHeight)
    expect(layout.smallest).toBeGreaterThanOrEqual(44)
  })
}

test('the page has no accessibility violations that axe finds, with the panel closed, open, loading and empty', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 800 })
  await openPage(page)

  // Act
  const closed = await axeResultsOf(page)
  await appsButton(page).click()
  await expect(page.getByRole('dialog', { name: 'Apps' })).toBeVisible()
  await settle(page)
  const open = await axeResultsOf(page)
  await page.keyboard.press('Escape')
  await page.getByRole('radio', { name: 'Slow network' }).click()
  await appsButton(page).click()
  await expect(page.locator('[aria-busy="true"]')).toBeVisible()
  await settle(page)
  const loading = await axeResultsOf(page)
  await page.keyboard.press('Escape')
  await page.getByRole('radio', { name: 'No apps' }).click()
  await appsButton(page).click()
  await expect(page.getByText('No apps yet').first()).toBeVisible()
  await settle(page)
  const empty = await axeResultsOf(page)

  // Assert
  expect(closed.violations).toEqual([])
  expect(open.violations).toEqual([])
  expect(loading.violations).toEqual([])
  expect(empty.violations).toEqual([])
})

test.describe('with a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

  test('a tap on the Apps button opens the panel inside the screen, a tap on a tile opens that app, and a tap outside closes the panel', async ({
    page,
  }) => {
    // Arrange
    await openPage(page)

    // Act
    await appsButton(page).tap()
    const panel = page.getByRole('dialog', { name: 'Apps' })
    await expect(panel).toBeVisible()
    await tile(page, 'tasks').tap()
    await expect(panel).toBeHidden()
    const title = await page.getByRole('heading', { level: 1 }).textContent()
    await appsButton(page).tap()
    await expect(panel).toBeVisible()
    // A tap below the panel, on the key
    await page.touchscreen.tap(195, 800)

    // Assert
    expect(title).toBe('Tasks')
    await expect(panel).toBeHidden()
    await expect(page.getByRole('status')).toHaveText('Apps panel closed.')
  })
})
