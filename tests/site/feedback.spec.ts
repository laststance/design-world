import { expect, test, type Locator, type Page } from '@playwright/test'

import { waitForArrivalToEnd } from './arrival-settled.ts'
import { pageHasAnswered } from './page-clock.ts'
import { searchIsBuilt } from './search-index.ts'

/** The shade of a pressed control: `--press-brightness`, as the browser computes the filter. */
const PRESSED_FILTER = 'brightness(0.82)'

/** The control kinds that answer a press, each found on a page of the build and each with the element that darkens. */
const CONTROLS: readonly {
  readonly kind: string
  readonly address: string
  readonly find: (page: Page) => Locator
  /** Where the shade lands: the control itself, or the row that the link's target is. */
  readonly shaded: 'self' | 'row'
}[] = [
  {
    kind: 'a button drawn as a pill ("Copy page")',
    address: '/atlas/components/drawer',
    find: (page) => page.getByRole('button', { name: 'Copy page' }),
    shaded: 'self',
  },
  {
    // At 1280 px the bar's last pill is "Connect your agent": "GitHub" gives way to it below 84rem (DESIGN.md, "The frame")
    kind: 'a link drawn as a pill ("Connect your agent")',
    address: '/atlas/components/drawer',
    find: (page) =>
      page
        .locator('[data-blume-header]')
        .getByRole('link', { name: 'Connect your agent' }),
    shaded: 'self',
  },
  {
    kind: 'a link drawn as a pill ("Open in a new tab")',
    address: '/atlas/components/drawer',
    find: (page) => page.getByRole('link', { name: 'Open in a new tab' }),
    shaded: 'self',
  },
  {
    kind: 'a tab of the stage',
    address: '/atlas/components/drawer',
    find: (page) => page.getByRole('tab').first(),
    shaded: 'self',
  },
  {
    kind: 'the search field',
    address: '/atlas/components/drawer',
    find: (page) =>
      page.locator('[data-blume-header]').getByRole('button', {
        name: 'Search',
      }),
    shaded: 'self',
  },
  {
    kind: 'the link that reports a problem',
    address: '/atlas/components/drawer',
    find: (page) => page.getByRole('link', { name: 'Report a problem' }),
    shaded: 'self',
  },
  {
    kind: 'a row of the page tree',
    address: '/atlas/components/drawer',
    find: (page) =>
      page
        .locator('[data-blume-nav-tree] a:visible:not([aria-current])')
        .first(),
    shaded: 'self',
  },
  {
    kind: 'a link of the footer',
    address: '/atlas/components/drawer',
    find: (page) =>
      page.locator('[data-blume-footer] a', { hasText: 'Variants' }),
    shaded: 'self',
  },
  {
    kind: 'a row of an index',
    address: '/atlas',
    find: (page) => page.locator('.link-rows li a').first(),
    shaded: 'row',
  },
  {
    kind: 'an exhibition tile',
    address: '/exhibitions',
    find: (page) => page.locator('.exhibition-tile').first(),
    shaded: 'self',
  },
]

/**
 * Reads the filter an element computes, on the control itself or on the row that holds the control's link.
 *
 * @param control - The control, or the link whose row is shaded.
 * @param shaded - Where the shade lands.
 * @returns The computed `filter`, `none` at rest.
 */
async function filterOf(
  control: Locator,
  shaded: 'self' | 'row',
): Promise<string> {
  return control.evaluate(
    (element, where) =>
      getComputedStyle(
        where === 'row' ? (element.closest('li') ?? element) : element,
      ).filter,
    shaded,
  )
}

// Each kind of control, with motion welcome and with a preference for less
for (const motion of ['no-preference', 'reduce'] as const) {
  // Every kind of control the site has
  for (const { kind, address, find, shaded } of CONTROLS) {
    test(`with ${motion === 'reduce' ? 'a preference for reduced motion' : 'motion welcome'} ${kind} darkens under the press and is back as it was when the button is let go`, async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: motion })
      await page.setViewportSize({ width: 1280, height: 900 })
      await page.goto(address)
      // The blocks of the page rise into place after the load: the pointer is aimed at where a control stays
      await waitForArrivalToEnd(page)
      const control = find(page)
      await control.scrollIntoViewIfNeeded()
      // Firefox sends the click of a press that ends away from a row of the page tree to that row, which would take the page
      // to the row's address: the test lets go of a press and clicks nothing, so a click is called off whichever control gets it
      await page.evaluate(() => {
        document.addEventListener(
          'click',
          (event) => {
            event.preventDefault()
          },
          true,
        )
      })
      // A link that the pointer leaves with the button down is dragged by the browser, and Firefox keeps its press (`:active`)
      // until the drag ends, which a script's release does not do: the test lets go of a press, not of a drag
      await control.evaluate((element) => {
        element.setAttribute('draggable', 'false')
      })
      const box = await control.boundingBox()
      // A control the page does not show cannot be pressed
      if (box === null) {
        throw new Error(`${kind} has no box on ${address}`)
      }
      const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 }

      // Act
      await page.mouse.move(centre.x, centre.y)
      await page.mouse.down()

      // Assert
      // The shade is the static cue: the same under reduced motion as with motion (a transition, where welcome, is 150ms)
      await expect
        .poll(async () => filterOf(control, shaded), {
          message: `${kind} under the press`,
        })
        .toBe(PRESSED_FILTER)

      // Act
      // Let the button go away from the control, so that nothing is clicked and the page stays
      await page.mouse.move(2, 2)
      await page.mouse.up()

      // Assert
      await expect
        .poll(async () => filterOf(control, shaded), {
          message: `${kind} after the press`,
        })
        .toBe('none')
    })
  }
}

// A card: protects = a link of the footer answers the pointer in three steps a reader can tell apart, rest, hover and press (the
// review's FD5: hover and press were the same pixels in the three engines), and its line under the words arrives as a
// transition where motion is welcome and at once where it is not; fails_when = a press looks like a hover, a hover looks like
// rest, or the line is drawn in one frame under `no-preference`; no_claim = the shade's value, which `feedback-rules.test.ts`
// and the loop above hold.
test(
  'a link of the footer looks different at rest, under the pointer and pressed, and its line under the words fades in over a hint only for a reader who welcomes motion',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/about')
    await waitForArrivalToEnd(page)
    const link = page.locator('[data-blume-footer] a', { hasText: 'Variants' })
    await link.scrollIntoViewIfNeeded()
    // A link that the pointer leaves with the button down is dragged by the browser: the press is of the link itself
    await link.evaluate((element) => {
      element.setAttribute('draggable', 'false')
    })
    const box = await link.boundingBox()
    // A link the page does not show cannot be pressed
    if (box === null) {
      throw new Error('The footer link has no box')
    }
    const clip = {
      x: box.x - 4,
      y: box.y - 4,
      width: box.width + 8,
      height: box.height + 8,
    }
    /**
     * Names the transitions that a link starts when the pointer comes onto it. The link tells of each (`transitionrun`)
     * to a listener that stands before the pointer comes, so that the names are the ones that were started, and not the
     * ones that are still running when a frame is read: a machine that stalls for a moment has run a transition of 150 ms
     * to its end by then, and Firefox applies the hover a frame after the pointer has moved.
     */
    const transitionsAfterHover = async (): Promise<string[]> => {
      await page.mouse.move(2, 2)
      await page.waitForTimeout(400)
      // The listener goes on once the page has answered the move away (#1081)
      await pageHasAnswered(page)
      const started = await link.evaluateHandle((element) => {
        const names: string[] = []
        element.addEventListener('transitionrun', (event) => {
          // Only a transition's own event has the name of its property
          if (event instanceof TransitionEvent) {
            names.push(event.propertyName)
          }
        })
        return names
      })
      // The pointer goes to where the link stands now: Firefox scrolls the page by 70 px when the press of the test ends, and
      // the box measured before that would point under the link
      await link.hover({ position: { x: 30, y: box.height / 2 } })
      // The pointer is on the link when the browser has applied the hover
      await expect
        .poll(async () => link.evaluate((element) => element.matches(':hover')))
        .toBe(true)
      // A frame later the browser has told of the transitions it started
      await page.evaluate(async () => {
        await new Promise((done) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(done)
          })
        })
      })
      return started.jsonValue()
    }

    // Act
    await page.mouse.move(2, 2)
    await page.waitForTimeout(400)
    // The picture waits for the page's answer to the move away: the link at rest (#1081)
    await pageHasAnswered(page)
    const rest = await page.screenshot({ clip })
    await page.mouse.move(box.x + 30, box.y + box.height / 2)
    await page.waitForTimeout(400)
    // The picture waits for the page's answer to the move: the link under the pointer (#1081)
    await pageHasAnswered(page)
    const hover = await page.screenshot({ clip })
    await page.mouse.down()
    await page.waitForTimeout(400)
    const press = await page.screenshot({ clip })
    await page.mouse.move(2, 2)
    await page.mouse.up()
    const transitionsUnderReducedMotion = await transitionsAfterHover()
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const transitionsWithMotion = await transitionsAfterHover()

    // Assert
    expect(hover.equals(rest)).toBe(false)
    expect(press.equals(hover)).toBe(false)
    expect(transitionsUnderReducedMotion).toEqual([])
    expect(transitionsWithMotion).toContain('text-decoration-color')
    expect(transitionsWithMotion).toContain('color')
  },
)

test('the give of a press, what is on the control drawn at 0.96 of its size, moves only for a reader who welcomes motion, and the control keeps its size', async ({
  browser,
}) => {
  // Arrange
  const scalesWhilePressed: Record<string, string> = {}
  const widthsWhilePressed: Record<string, number> = {}

  // Act
  for (const motion of ['no-preference', 'reduce'] as const) {
    const context = await browser.newContext({
      reducedMotion: motion,
      viewport: { width: 1280, height: 900 },
    })
    const page = await context.newPage()
    await page.goto('/atlas/components/drawer')
    // The blocks of the page rise into place after the load: the pointer is aimed at where a control stays
    await waitForArrivalToEnd(page)
    const copyPage = page.getByRole('button', { name: 'Copy page' })
    // The page's actions stand under the first screen: the pointer presses what is in view
    await copyPage.scrollIntoViewIfNeeded()
    const box = await copyPage.boundingBox()
    // A control the page does not show cannot be pressed
    if (box === null) {
      throw new Error('"Copy page" has no box')
    }
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    // The give runs over 150ms where motion is welcome: wait for the move's own end (the next frame has started it), not
    // for a count of milliseconds, which a phone's engine overran with the give still at 0.960003
    await copyPage
      .locator('> *')
      .first()
      .evaluate(async (child) => {
        await new Promise((resolve) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(resolve)
          })
        })
        await Promise.allSettled(
          child.getAnimations().map(async (animation) => animation.finished),
        )
      })
    scalesWhilePressed[motion] = await copyPage
      .locator('> *')
      .first()
      .evaluate((child) => getComputedStyle(child).scale)
    widthsWhilePressed[motion] = (await copyPage.boundingBox())?.width ?? 0
    await page.mouse.move(2, 2)
    await page.mouse.up()
    await context.close()
  }

  // Assert
  expect(scalesWhilePressed).toEqual({
    'no-preference': '0.96',
    reduce: 'none',
  })
  expect(widthsWhilePressed['no-preference']).toBe(widthsWhilePressed['reduce'])
})

test.describe('on a touch screen, where nothing hovers', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  })

  // Stays @chromium: holding :hover on tapped pills uses Chromium's DevTools CSS.forcePseudoState protocol
  test(
    'a tap on a pill leaves it as it was at rest: no hover shade stays on it until the next tap elsewhere',
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await page.goto('/atlas/components/drawer')
      const copyPage = page.getByRole('button', { name: 'Copy page' })
      const accessibilityTree = page.getByRole('button', {
        name: 'Accessibility tree',
      })
      // The ground a control has once its colour transitions are over, where a hover would have faded in
      const backgroundOf = async (control: Locator): Promise<string> =>
        control.evaluate(async (element) => {
          // A transition that the page cancels meanwhile (a pill that changes its words) rejects: it is over all the same
          await Promise.allSettled(
            element
              .getAnimations()
              .map(async (animation) => animation.finished),
          )
          return getComputedStyle(element).backgroundColor
        })
      const doesPointerHover = await page.evaluate(
        () => matchMedia('(hover: hover)').matches,
      )
      const backgroundAtRest = await backgroundOf(accessibilityTree)

      // Act
      await accessibilityTree.tap()
      await accessibilityTree.tap()
      await copyPage.tap()
      // A touch browser keeps :hover on what was tapped last, which a hover rule would paint. Whether it still does by the
      // time a test reads is the browser's own business (on a slow machine it did not), so :hover is held on both pills,
      // as the browser holds it, and the page is asked what it paints
      await Promise.all(
        [copyPage, accessibilityTree].map(async (pill) =>
          pill.evaluate((element) => {
            element.setAttribute('data-held-hover', '')
          }),
        ),
      )
      const session = await page.context().newCDPSession(page)
      await session.send('DOM.enable')
      await session.send('CSS.enable')
      const { root } = await session.send('DOM.getDocument', { depth: 0 })
      const { nodeIds } = await session.send('DOM.querySelectorAll', {
        nodeId: root.nodeId,
        selector: '[data-held-hover]',
      })
      // Each tapped pill is held in its hovered state
      for (const nodeId of nodeIds) {
        await session.send('CSS.forcePseudoState', {
          nodeId,
          forcedPseudoClasses: ['hover'],
        })
      }
      const isTappedPillHovered = await copyPage.evaluate((element) =>
        element.matches(':hover'),
      )

      // Assert
      expect(doesPointerHover).toBe(false)
      expect(backgroundAtRest).toBe('rgb(46, 46, 46)')
      expect(nodeIds).toHaveLength(2)
      expect(isTappedPillHovered).toBe(true)
      expect(await backgroundOf(copyPage)).toBe('rgb(46, 46, 46)')
      expect(await backgroundOf(accessibilityTree)).toBe('rgb(46, 46, 46)')
    },
  )
})

test(
  'bare-text pills also scale to 0.96 under a press when motion is welcome and stay still under reduced motion',
  { tag: '@desktop' },
  async ({ browser }) => {
    // Arrange
    const scales: Record<string, string> = {}

    // Act
    for (const motion of ['no-preference', 'reduce'] as const) {
      const context = await browser.newContext({
        reducedMotion: motion,
        viewport: { width: 1280, height: 900 },
      })
      const page = await context.newPage()
      await page.goto('/')
      await waitForArrivalToEnd(page)
      const pill = page.getByRole('link', { name: 'Browse the Atlas' })
      await pill.evaluate((element) => {
        element.setAttribute('draggable', 'false')
      })
      const box = await pill.boundingBox()
      // A hidden CTA cannot be pressed
      if (box === null) {
        throw new Error('Browse the Atlas has no box')
      }
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await page.mouse.down()
      await pill.evaluate(async (element) => {
        await new Promise((resolve) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(resolve)
          })
        })
        await Promise.allSettled(
          element.getAnimations().map(async (animation) => animation.finished),
        )
      })
      scales[motion] = await pill.evaluate(
        (element) => getComputedStyle(element).scale,
      )
      await page.mouse.move(2, 2)
      await page.mouse.up()
      await context.close()
    }

    // Assert
    expect(scales).toEqual({
      'no-preference': '0.96',
      reduce: 'none',
    })
  },
)

test(
  'selected filter pills on Galleries, Variants, Changelog, and the search dialog take a distinct hover shade under a pointer',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 1280, height: 900 })
    const unchanged: string[] = []
    const checkHover = async (
      name: string,
      control: Locator,
    ): Promise<void> => {
      await page.mouse.move(2, 2)
      // The read waits for the page's answer to the move away: the pill's shade at rest (#1081)
      await pageHasAnswered(page)
      const restBg = await control.evaluate(
        (element) => getComputedStyle(element).backgroundColor,
      )
      await control.hover()
      // The read waits for the page's answer to the hover: the pill's shade under the pointer (#1081)
      await pageHasAnswered(page)
      const hoverBg = await control.evaluate(
        (element) => getComputedStyle(element).backgroundColor,
      )
      // An active filter pill must change background shade on hover
      if (restBg === hoverBg) {
        unchanged.push(`${name}: stayed ${restBg}`)
      }
    }

    // Act
    await page.goto('/galleries')
    await checkHover(
      '/galleries All',
      page.locator('.gallery-kinds .pill[aria-pressed="true"]').first(),
    )

    await page.goto('/variants')
    await expect(page.locator('astro-island[ssr]')).toHaveCount(0)
    await checkHover(
      '/variants All',
      page.locator('.variants-chip[aria-pressed="true"]').first(),
    )

    await page.goto('/changelog')
    await checkHover(
      '/changelog All areas',
      page.locator('.changelog .pill[aria-pressed="true"]').first(),
    )

    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    await dialog.getByRole('combobox').fill('drawer')
    const searchChip = dialog
      .locator('[data-blume-search-filters] button[aria-pressed="true"]')
      .first()
    await expect(searchChip).toBeVisible()
    await checkHover('search All', searchChip)

    // Assert
    expect(unchanged).toEqual([])
  },
)
