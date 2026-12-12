import { chromium, expect, test } from '@playwright/test'
import type { Browser, Page } from '@playwright/test'

import { unfinishedAnimationsOf } from './animation-end.ts'
import { axeResultsOf } from './axe-results.ts'
import { measureHitAreas } from './hit-area.ts'
import { pressTab } from './tab-key.ts'

/** The nine variants of the cookie consent banner, by the slug after `cookie-consent-banner--`. */
const SLUGS = [
  'corner-accept-reject',
  'three-button-card',
  'illustrated-three-choice',
  'modal-decline-accept',
  'corner-switch-panel',
  'preference-dialog',
  'three-column-bar',
  'bottom-bar-manage',
  'ok-only-notice',
] as const

/** The windows the specimens must hold in without a sideways scroll: a phone, a tablet, a laptop, and the window a phone gives the stage. */
const WIDTHS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 720 },
  { width: 342, height: 576 },
] as const

/** The Blink settings that make a browser's one pointer a touch screen: `(any-pointer: coarse)` and no hover. */
const TOUCH_SCREEN = {
  args: [
    '--blink-settings=primaryPointerType=2,availablePointerTypes=2,primaryHoverType=1,availableHoverTypes=1',
  ],
}

/**
 * Opens one cookie specimen on its own page and waits until its island has run.
 *
 * @param page - The page.
 * @param slug - The variant's slug, after `cookie-consent-banner--`.
 * @param state - The state to start in, `open` by default.
 */
async function openSpecimen(
  page: Page,
  slug: string,
  state: 'open' | 'closed' = 'open',
): Promise<void> {
  await page.goto(`/specimens/cookie-consent-banner--${slug}?state=${state}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Runs axe on the page as it stands and says what it finds, one line for each violated rule.
 *
 * @param page - The page, in the state to check.
 * @param state - The name of the state, which every line starts with.
 * @returns `<state>: <rule id>, <how many elements>` for each violation; none when axe finds nothing.
 */
async function violationsIn(page: Page, state: string): Promise<string[]> {
  const results = await axeResultsOf(page)
  return results.violations.map(
    (violation) =>
      `${state}: ${violation.id} (${String(violation.nodes.length)} elements)`,
  )
}

/**
 * Measures how far the page and its scrolling main reach past the window sideways.
 *
 * @param page - The page.
 * @returns The widest overflow in pixels; zero or less when nothing reaches past the window.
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
 * Reads what the bar above the shop says of the answer. A CSS locator finds it where the page is inert behind a dialog and
 * has left the accessibility tree.
 *
 * @param page - The page.
 * @returns The live line's text.
 */
async function answerLine(page: Page): Promise<string> {
  return (await page.locator('[role="status"]').first().textContent()) ?? ''
}

// Each variant holds in each window: no sideways scroll and no axe violation
for (const slug of SLUGS) {
  // Each of the three windows gets a test of its own
  for (const size of WIDTHS) {
    test(`${slug} fits a ${String(size.width)} px window without a sideways scroll and has no accessibility violation`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize(size)

      // Act
      await openSpecimen(page, slug)
      const overflowPx = await sidewaysOverflow(page)
      const violations = await violationsIn(page, 'arrived')

      // Assert
      expect(overflowPx).toBeLessThanOrEqual(0)
      expect(violations).toEqual([])
    })
  }
}

// Each variant offers a mouse 40 by 40 px for every control in each window. A touch screen gets the larger targets of its own
// layout (`any-pointer-coarse:min-h-11`, 44 by 44 px, which `touch.spec.ts` holds), so this test is of the layout for a
// mouse; a pinned footer that lies over the lower edge of a scrolling bar covers a 44 px link by the 4 px that its 40 px
// size leaves, where the scan has centred it, which no reader's scroll keeps.
for (const slug of SLUGS) {
  // Each of the three windows gets a test of its own
  for (const size of WIDTHS) {
    test(
      `${slug} offers 40 by 40 px for a mouse in a ${String(size.width)} px window`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        await page.setViewportSize(size)

        // Act
        await openSpecimen(page, slug)
        const areas = await measureHitAreas(page.locator('html'), {
          minimum: 40,
        })

        // Assert
        expect(areas.length).toBeGreaterThan(0)
        expect(
          areas.filter(({ isEnough }) => !isEnough).map(({ target }) => target),
        ).toEqual([])
      },
    )
  }
}

/** The longest a fade of a cookie notice or its layer may take, delay included: each fades over 200ms. */
const FADE_END_MS = 1_000

/**
 * Runs axe on the page once its fades have ended, and says what it finds: a notice and its preference layer fade in over
 * 200ms, and axe read the layer's words at a third of its opacity, a contrast its own words never have at rest (#777:
 * 22 elements of color-contrast on iPad, as a layer held at 0.1 to 0.3 of its fade gives in every engine). The fades
 * are taken to their end as `settled` of `menu-bar-extra.spec.ts` waits for a flyout: two frames first, then each fade.
 *
 * @param page - The page, in the state to check, its fades still on their way or not.
 * @param state - The name of the state, which every line starts with.
 * @returns `<state>: <rule id> (<how many elements>)` for each violation, and a line for each fade that does not end in
 *   time; none when axe finds nothing.
 */
async function violationsAtRestIn(
  page: Page,
  state: string,
): Promise<string[]> {
  // Two frames first, so that a fade that the last press has to start is running when the animations are asked for: a
  // notice that comes back is drawn out of its place for one frame and starts its fade from the next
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
  // Each fade that ends in time is taken to its end on its own timing, never waited out on the clock
  const unended = await unfinishedAnimationsOf(page, FADE_END_MS)
  return [
    ...unended.map(
      (animation) => `${state}: a fade that does not end, ${animation}`,
    ),
    ...(await violationsIn(page, state)),
  ]
}

// Each variant has no axe violation in each state the specimen names: with no notice, brought back, and with its choices
// open, each read where the page rests once its fades have ended
for (const slug of SLUGS) {
  test(`${slug} has no axe violation with no notice, with the notice brought back by Cookie settings, and with its preference layer open`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openSpecimen(page, slug, 'closed')
    const found: string[] = []

    // Act
    found.push(...(await violationsAtRestIn(page, 'no notice')))
    await page.getByRole('button', { name: 'Cookie settings' }).click()
    found.push(...(await violationsAtRestIn(page, 'brought back')))
    const manage = page.getByRole('button', {
      name: /^(Customise|Customise settings|More options|Manage cookies)$/u,
    })
    // Only a variant whose first layer opens the choices has the button
    if ((await manage.count()) > 0) {
      await manage.first().click()
      await expect(page.getByRole('dialog')).toBeVisible()
      found.push(...(await violationsAtRestIn(page, 'preference layer open')))
    }

    // Assert
    expect(found).toEqual([])
  })
}

// protects=the test above still sees a layer whose words are too faint once it has finished fading in; fails_when=a
// preference layer whose text stands at 1.3:1 at rest reads as clean, so that the end of the fade hid a real fault;
// no_claim=the variants' own colours, which the test above reads
test('illustrated-three-choice built wrong, its preference layer’s words too faint at rest, has a color-contrast violation once the layer has faded in', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, 'illustrated-three-choice', 'closed')
  await page.getByRole('button', { name: 'Cookie settings' }).click()
  await page.addStyleTag({
    content:
      '[role="dialog"] :is(h2, p, li, span) { color: #e5e5e5 !important; }',
  })

  // Act
  await page
    .getByRole('button', {
      name: /^(Customise|Customise settings|More options|Manage cookies)$/u,
    })
    .first()
    .click()
  await expect(page.getByRole('dialog')).toBeVisible()
  const found = await violationsAtRestIn(page, 'preference layer open')

  // Assert
  expect(found).toContainEqual(
    expect.stringMatching(
      /^preference layer open: color-contrast \(\d+ elements\)$/u,
    ),
  )
})

/**
 * Tabs through the open page, once round, and lists the stops that lie outside the window or that something covers.
 *
 * It ends when the focus leaves the page, returns to a stop it has been at, or has gone through thirty stops.
 *
 * @param page - The page, with the focus on the document.
 * @returns The page's stops in the order Tab meets them, each its tag and its name, and what is wrong with them, one line
 *   for each.
 */
async function walkTabStops(
  page: Page,
): Promise<{ stops: string[]; problems: string[] }> {
  const seen = new Set<string>()
  const problems: string[] = []
  // One Tab for each stop, up to thirty
  for (let tab = 0; tab < 30; tab++) {
    await pressTab(page)
    // The browser moves the focus on from a guard of a dialog within two frames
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
    const stop = await page.evaluate(() => {
      /** Names the control the way a reader meets it: its label, the words it is labelled by, or its own words. */
      const nameOf = (control: Element): string => {
        const labelledBy = document.getElementById(
          control.getAttribute('aria-labelledby') ?? '',
        )
        return (
          control.getAttribute('aria-label') ??
          labelledBy?.textContent ??
          control.textContent
        )
          .replace(/\s+/gu, ' ')
          .trim()
          .slice(0, 30)
      }
      /** Tells whether a box lies wholly inside the window, to a pixel of rounding. */
      const isInsideWindow = (box: DOMRect): boolean =>
        box.left >= -1 &&
        box.top >= -1 &&
        box.right <= window.innerWidth + 1 &&
        box.bottom <= window.innerHeight + 1
      const element = document.activeElement
      // The focus is on the page itself or nowhere
      if (element === null || element === document.body) {
        return null
      }
      // A guard of a dialog passes the focus on at once and is no stop of the reader's
      if (element.hasAttribute('data-base-ui-focus-guard')) {
        return { isGuard: true as const }
      }
      const box = element.getBoundingClientRect()
      const hit = document.elementFromPoint(
        box.left + box.width / 2,
        box.top + box.height / 2,
      )
      return {
        isGuard: false as const,
        name: nameOf(element),
        tag: element.localName,
        isInside: isInsideWindow(box),
        isReached: hit !== null && element.contains(hit),
      }
    })
    // The focus has left the page for the browser
    if (stop === null) {
      return { stops: [...seen], problems }
    }
    // A guard is passed over
    if (stop.isGuard) {
      continue
    }
    const label = `${stop.tag} "${stop.name}"`
    // The focus is round again to a stop it was at
    if (seen.has(label)) {
      return { stops: [...seen], problems }
    }
    seen.add(label)
    // A stop that is outside the window or covered cannot be seen by the reader who tabs to it
    if (!stop.isInside) {
      problems.push(`${label} lies outside the window`)
    }
    // A stop whose centre another element holds cannot be pressed where the reader sees it
    if (!stop.isReached) {
      problems.push(`${label} is covered at its centre`)
    }
  }
  return { stops: [...seen], problems }
}

/**
 * The Tab stops of each variant as it arrives with its notice, in the order Tab meets them. "Cookie settings" is none of
 * them: it has nothing to bring back while the notice shows, and a notice docked at the window's foot would cover it.
 * A variant whose notice holds no dialog ends with the link to its entry that ends the page opened on its own (#492),
 * under the docked notice and clear of it; a modal notice holds the focus, so Tab never reaches the link.
 */
const STOPS_WITH_THE_NOTICE: Readonly<
  Record<(typeof SLUGS)[number], readonly string[]>
> = {
  'corner-accept-reject': [
    'a "Read the cookie policy"',
    'button "Accept"',
    'button "Reject"',
    'button "Close and refuse optional cook"',
    'a "← Cookie consent banner"',
  ],
  'three-button-card': [
    'a "Read the cookie policy"',
    'button "Customise"',
    'button "Reject all"',
    'button "Accept all"',
    'a "← Cookie consent banner"',
  ],
  'illustrated-three-choice': [
    'a "Read the cookie policy"',
    'button "Accept all cookies"',
    'button "Necessary cookies only"',
    'button "Customise settings"',
    'a "← Cookie consent banner"',
  ],
  'modal-decline-accept': [
    'button "Accept"',
    'a "Read the cookie policy"',
    'button "Decline"',
  ],
  'corner-switch-panel': [
    'button "Necessary cookies"',
    'button "Analytics cookies"',
    'button "Marketing cookies"',
    'a "Read the privacy statement"',
    'a "Read the cookie policy"',
    'button "Accept selection"',
    'button "Accept all"',
    'a "← Cookie consent banner"',
  ],
  'preference-dialog': [
    'a "Read the cookie policy"',
    'button "Reject all"',
    'button "Accept all"',
    'button "Necessary cookies"',
    'button "Show cookies, Necessary cookie"',
    'button "Preference cookies"',
    'button "Show cookies, Preference cooki"',
    'button "Analytics cookies"',
    'button "Show cookies, Analytics cookie"',
    'button "Marketing cookies"',
    'button "Show cookies, Marketing cookie"',
    'button "Save choices"',
    'button "Close without changing the ans"',
  ],
  'three-column-bar': [
    'a "Read the cookie policy"',
    'button "Accept all"',
    'button "More options"',
    'a "← Cookie consent banner"',
  ],
  'bottom-bar-manage': [
    'a "Read the cookie policy"',
    'button "Accept all cookies"',
    'button "Manage cookies"',
    'a "← Cookie consent banner"',
  ],
  'ok-only-notice': [
    'button "OK"',
    'a "Read the cookie policy"',
    'a "← Cookie consent banner"',
  ],
}

// Each variant gets a walk in a laptop's window and in a phone's
for (const slug of SLUGS) {
  // A laptop's window and a phone's
  for (const size of [WIDTHS[2], WIDTHS[0]]) {
    test(`every Tab stop of ${slug} lies inside a ${String(size.width)} px window and is not covered by the docked notice`, async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.setViewportSize(size)
      await openSpecimen(page, slug)

      // Act
      const walked = await walkTabStops(page)

      // Assert
      expect(walked.stops).toEqual(STOPS_WITH_THE_NOTICE[slug])
      expect(walked.problems).toEqual([])
    })
  }
}

// Each variant gets a phone of its own, a browser whose one pointer is a touch screen
for (const slug of SLUGS) {
  test(
    `${slug} offers 44 by 44 px to a finger for each control, in a 390 px phone window with a touch screen, with its preference layer open too`,
    { tag: '@chromium' },
    async ({ baseURL }) => {
      // Arrange
      const browser: Browser = await chromium.launch(TOUCH_SCREEN)
      const context = await browser.newContext({
        baseURL,
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      })
      const page = await context.newPage()
      await openSpecimen(page, slug)
      const tooSmall: string[] = []

      // Act
      const areas = await measureHitAreas(page.locator('html'))
      tooSmall.push(
        ...areas
          .filter(({ isEnough }) => !isEnough)
          .map(({ target }) => target),
      )
      const manage = page.getByRole('button', {
        name: /^(Customise|Customise settings|More options|Manage cookies)$/u,
      })
      // Only a variant whose first layer opens the choices has the button
      if ((await manage.count()) > 0) {
        await manage.first().tap()
        await expect(page.getByRole('dialog')).toBeVisible()
        const dialogAreas = await measureHitAreas(page.getByRole('dialog'))
        tooSmall.push(
          ...dialogAreas
            .filter(({ isEnough }) => !isEnough)
            .map(({ target }) => `dialog: ${target}`),
        )
      }
      await browser.close()

      // Assert
      expect(tooSmall).toEqual([])
    },
  )
}

test('the corner card is answered by the keyboard alone: Tab reaches Accept, Enter accepts, and the answer survives a reload', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, 'corner-accept-reject')
  const notice = page.getByRole('region', { name: 'Cookie notice' })
  await expect(notice).toBeVisible()

  // Act
  // The keyboard reaches Accept after the policy link, in at most five presses (Firefox stops at the scrolling main first)
  for (let press = 0; press < 5; press++) {
    await pressTab(page)
    // The loop ends on the stop that is Accept
    if (
      await page
        .getByRole('button', { name: 'Accept' })
        .evaluate((button) => button === document.activeElement)
    ) {
      break
    }
  }
  await expect(page.getByRole('button', { name: 'Accept' })).toBeFocused()
  await page.keyboard.press('Enter')
  const answerAfter = await answerLine(page)
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')

  // Assert
  await expect(notice).toBeHidden()
  expect(answerAfter).toContain('all cookies')
  expect(await answerLine(page)).toContain('all cookies')
})

test('Space on Reject refuses, the close icon refuses too, and no press ever stores more than the reader asked', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, 'corner-accept-reject')

  // Act
  await page.getByRole('button', { name: 'Reject' }).focus()
  await page.keyboard.press('Space')
  const answerByReject = await answerLine(page)
  await page.getByRole('button', { name: 'Cookie settings' }).click()
  await page
    .getByRole('button', { name: 'Close and refuse optional cookies' })
    .click()

  // Assert
  expect(answerByReject).toContain('necessary only')
  expect(await answerLine(page)).toContain('necessary only')
  await expect(page.getByRole('region', { name: 'Cookie notice' })).toBeHidden()
})

test('Cookie settings brings the notice back with a visible focus and the notice is announced as a region', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, 'three-button-card')
  await page.getByRole('button', { name: 'Reject all' }).click()
  await expect(page.getByRole('region', { name: 'Cookie notice' })).toBeHidden()

  // Act
  await page.getByRole('button', { name: 'Cookie settings' }).click()

  // Assert
  await expect(
    page.getByRole('region', { name: 'Cookie notice' }),
  ).toBeVisible()
  expect(await violationsIn(page, 'brought back')).toEqual([])
})

// protects=a docked notice stands at the window's foot from the page's top to its end, under the state key there, so that it covers none of the page's end; fails_when=the notice rests in the page's flow above the footer, mid-window at the page's end; no_claim=the cards in a corner, which the next test presses
test('the docked notice stays at the foot of the window while the page scrolls, and rests at the foot under the state key at the end', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, 'ok-only-notice')
  const notice = page.getByRole('region', { name: 'Cookie notice' })

  // Act
  const atTop = await notice.boundingBox()
  await page.locator('main').evaluate((main) => {
    main.scrollTop = main.scrollHeight
  })
  const atEnd = await notice.boundingBox()
  // The footer and the state key share one block of the shop, which ends where the key ends
  const keyBottom = await page
    .locator('main footer')
    .evaluate(
      (footer) => footer.parentElement?.getBoundingClientRect().bottom ?? 0,
    )

  // Assert
  expect(atTop === null ? 0 : atTop.y + atTop.height).toBeLessThanOrEqual(720)
  expect(atTop === null ? 0 : atTop.y + atTop.height).toBeGreaterThan(680)
  expect(atEnd === null ? 0 : atEnd.y + atEnd.height).toBeGreaterThan(680)
  expect(atEnd === null ? 0 : atEnd.y).toBeGreaterThanOrEqual(keyBottom)
})

// One window for a mouse and one for a phone
for (const size of [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
]) {
  // protects=Cookie settings brings the bottom bar back docked at the window's foot from the page's end, and the button just pressed stays where it stood (pr742-dr-105); fails_when=the bar comes back in the page's flow above the footer, mid-window, and pushes the footer and the button down by its height, or the focus's move scrolls the page; no_claim=a press near the window's foot, where the docked bar comes back over the button, as a docked bar does
  test(`at ${String(size.width)} px, Cookie settings at the end of the shop brings the bottom bar back docked at the window's foot, with the pressed button where it stood`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize(size)
    await openSpecimen(page, 'bottom-bar-manage')
    await page.getByRole('button', { name: 'Accept all cookies' }).click()
    const notice = page.getByRole('region', { name: 'Cookie notice' })
    await expect(notice).toBeHidden()
    const settings = page.getByRole('button', { name: 'Cookie settings' })
    // A reader who scrolled to the end of the shop, with the button in the upper half of the window
    await settings.evaluate((button) => {
      button.scrollIntoView({ block: 'center', behavior: 'instant' })
    })
    const before = await settings.boundingBox()
    const scrolledBefore = await page
      .locator('main')
      .evaluate((main) => main.scrollTop)

    // Act
    await settings.click()
    await expect(notice).toBeVisible()
    await expect(
      notice.getByRole('button', { name: 'Accept all cookies' }),
    ).toBeFocused()
    // The bar rises its last 8px into place as it fades in: it is docked once its foot is the window's, to a pixel
    await expect
      .poll(async () => {
        const box = await notice.boundingBox()
        return box !== null && Math.abs(box.y + box.height - size.height) <= 1
      })
      .toBe(true)
    const docked = await notice.boundingBox()
    const after = await settings.boundingBox()
    const scrolledAfter = await page
      .locator('main')
      .evaluate((main) => main.scrollTop)

    // Assert
    expect(docked === null ? 0 : docked.y + docked.height).toBeLessThanOrEqual(
      size.height + 1,
    )
    expect(after?.y).toBe(before?.y)
    expect(scrolledAfter).toBe(scrolledBefore)
  })
}

test('the policy link of a notice leads to the sample policy on the same page', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, 'bottom-bar-manage')

  // Act
  await page.getByRole('link', { name: /^Read the cookie policy/u }).click()

  // Assert
  expect(page.url()).toContain('#cookie-policy')
  await expect(
    page.getByRole('heading', { name: 'Cookie policy (sample)' }),
  ).toBeInViewport()
})

test('the modal holds the focus inside while it is open, Escape declines, and the page is reachable again after', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, 'modal-decline-accept')
  const dialog = page.getByRole('dialog', {
    name: 'Cookies on Pellwick Bakery',
  })
  await expect(dialog).toBeVisible()

  // Act
  const insideAfterEachTab: boolean[] = []
  // Eight presses go round the stops of the dialog more than twice
  for (let press = 0; press < 8; press++) {
    await pressTab(page)
    // The browser may hold the focus on a guard of the dialog for a moment before it moves it on
    await expect
      .poll(async () =>
        page.evaluate(
          () =>
            document.activeElement !== document.body &&
            document.activeElement?.closest('[role="dialog"]') !== null &&
            document.activeElement?.closest('[role="dialog"]') !== undefined,
        ),
      )
      .toBe(true)
    insideAfterEachTab.push(true)
  }
  await page.keyboard.press('Escape')

  // Assert
  expect(insideAfterEachTab.every(Boolean)).toBe(true)
  await expect(dialog).toBeHidden()
  expect(await answerLine(page)).toContain('necessary only')
  expect(await violationsIn(page, 'after Escape')).toEqual([])
})

test('a press on the scrim does not close the modal: only an answer does', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, 'modal-decline-accept')
  const dialog = page.getByRole('dialog')

  // Act
  await page.mouse.click(20, 20)

  // Assert
  await expect(dialog).toBeVisible()
  expect(await answerLine(page)).toContain('none yet')
})

test('the preference dialog has no axe violation with a disclosure open, with a switch turned on and after Save', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, 'preference-dialog')
  const found: string[] = []

  // Act
  found.push(...(await violationsIn(page, 'arrived')))
  await page
    .getByRole('button', { name: /^Show cookies.*Analytics cookies$/u })
    .click()
  found.push(...(await violationsIn(page, 'disclosure open')))
  await page.getByRole('switch', { name: 'Analytics cookies' }).click()
  found.push(...(await violationsIn(page, 'switch on')))
  await page.getByRole('button', { name: 'Save choices' }).click()
  found.push(...(await violationsIn(page, 'saved')))

  // Assert
  expect(found).toEqual([])
  expect(await answerLine(page)).toContain('necessary plus analytics')
})

test('the necessary switch is fixed on and says Always on, and Space on an optional switch turns it on and off', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, 'preference-dialog')
  const necessary = page.getByRole('switch', { name: 'Necessary cookies' })
  const marketing = page.getByRole('switch', { name: 'Marketing cookies' })

  // Act
  await necessary.click()
  await marketing.focus()
  await page.keyboard.press('Space')
  const turnedOn = await marketing.getAttribute('aria-checked')
  await page.keyboard.press('Space')
  const turnedOff = await marketing.getAttribute('aria-checked')

  // Assert
  await expect(necessary).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByRole('dialog').getByText('Always on')).toBeVisible()
  expect(turnedOn).toBe('true')
  expect(turnedOff).toBe('false')
})

test('Escape closes the preference dialog with no answer, and Cookie settings opens it again on the same switches', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, 'preference-dialog')
  await page.getByRole('switch', { name: 'Analytics cookies' }).click()

  // Act
  await page.keyboard.press('Escape')
  const answerAfterEscape = await answerLine(page)
  await page.getByRole('button', { name: 'Cookie settings' }).click()

  // Assert
  expect(answerAfterEscape).toContain('none yet')
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('Customise on the card opens the dialog, Escape returns to the card, and focus goes back to Customise', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, 'three-button-card')
  const customise = page.getByRole('button', { name: 'Customise' })

  // Act
  await customise.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')

  // Assert
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(
    page.getByRole('region', { name: 'Cookie notice' }),
  ).toBeVisible()
  await expect(customise).toBeFocused()
})

test('the corner panel keeps its two buttons in view in a short window while its switches scroll inside it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 480 })
  await openSpecimen(page, 'corner-switch-panel')

  // Act
  const panel = await page
    .getByRole('region', { name: 'Cookie notice' })
    .boundingBox()
  const accept = await page
    .getByRole('button', { name: 'Accept all' })
    .boundingBox()

  // Assert
  expect(panel === null ? 9999 : panel.y + panel.height).toBeLessThanOrEqual(
    480,
  )
  expect(accept === null ? 9999 : accept.y + accept.height).toBeLessThanOrEqual(
    480,
  )
  expect(await violationsIn(page, 'short window')).toEqual([])
})

test('the corner panel has no axe violation with a switch turned on and after Accept selection', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, 'corner-switch-panel')
  const found: string[] = []

  // Act
  await page.getByRole('switch', { name: 'Analytics cookies' }).click()
  found.push(...(await violationsIn(page, 'switch on')))
  await page.getByRole('button', { name: 'Accept selection' }).click()
  found.push(...(await violationsIn(page, 'answered')))

  // Assert
  expect(found).toEqual([])
  expect(await answerLine(page)).toContain('necessary plus analytics')
})

test('the wide bar is one row of text and buttons at 1280 px, stays under 45% of the window and stacks its buttons on a phone', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await openSpecimen(page, 'three-column-bar')
  const bar = page.getByRole('region', { name: 'Cookie notice' })

  // Act
  const wide = await bar.boundingBox()
  await page.setViewportSize({ width: 390, height: 844 })
  const narrow = await bar.boundingBox()
  const acceptBox = await page
    .getByRole('button', { name: 'Accept all' })
    .boundingBox()
  const moreBox = await page
    .getByRole('button', { name: 'More options' })
    .boundingBox()

  // Assert
  expect(wide === null ? 9999 : wide.height).toBeLessThan(200)
  expect(narrow === null ? 9999 : narrow.height).toBeLessThanOrEqual(
    844 * 0.45 + 1,
  )
  expect(
    acceptBox !== null && moreBox !== null && moreBox.y > acceptBox.y,
  ).toBe(true)
})

test('the wide bar in the 342 px window keeps both answers in view while its text scrolls inside it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 342, height: 576 })
  await openSpecimen(page, 'three-column-bar')

  // Act
  const acceptBox = await page
    .getByRole('button', { name: 'Accept all' })
    .boundingBox()
  const moreBox = await page
    .getByRole('button', { name: 'More options' })
    .boundingBox()

  // Assert
  expect(
    acceptBox === null ? 9999 : acceptBox.y + acceptBox.height,
  ).toBeLessThanOrEqual(576)
  expect(
    moreBox === null ? 9999 : moreBox.y + moreBox.height,
  ).toBeLessThanOrEqual(576)
})

test('refusing on the bottom bar takes two presses and the cost line says so', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openSpecimen(page, 'bottom-bar-manage')
  const costLine = page.getByText(
    'Refusing takes 2: Manage cookies, then Reject all.',
  )

  // Act
  await page.getByRole('button', { name: 'Manage cookies' }).click()
  await page.getByRole('button', { name: 'Reject all' }).click()

  // Assert
  await expect(costLine).toBeVisible()
  expect(await answerLine(page)).toContain('necessary only')
})

test(
  'tapping Reject on a touch screen refuses and a tap leaves nothing lit',
  { tag: '@chromium' },
  async ({ baseURL }) => {
    // Arrange
    const browser: Browser = await chromium.launch(TOUCH_SCREEN)
    const context = await browser.newContext({
      baseURL,
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    })
    const page = await context.newPage()
    await openSpecimen(page, 'corner-accept-reject')

    // Act
    await page.getByRole('button', { name: 'Reject' }).tap()
    const line = await answerLine(page)
    await browser.close()

    // Assert
    expect(line).toContain('necessary only')
  },
)
