import { expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { pagesInParts } from './built-pages.ts'
import { hitAreaOf, measureHitAreas } from './hit-area.ts'
import {
  measureOpenedByLocator,
  measureOpenedOnSpecimen,
  openerSpecimenAddresses,
} from './opened-surface.ts'
import { searchIsBuilt } from './search-index.ts'
import { touchScreenTest as test } from './touch-screen.ts'

// A browser is launched once for the file with a touch screen as its one pointer, as a tablet's is (`touch-screen.ts`).
test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
})

/** The time allowed per opener specimen page in a swept part. */
const MS_PER_SPECIMEN = 15_000

/** A query that matches no page of the site, to open the search dialog's miss state. */
const MISS_QUERY = 'zxqvj kwpf'

/** The three touch screens every opened surface must pass on: phone and the two tablet widths. */
const SCREENS = [
  { name: 'a phone', width: 390, height: 844, isPhone: true },
  { name: 'a tablet 768 px wide', width: 768, height: 1024, isPhone: false },
  { name: 'a tablet 1024 px wide', width: 1024, height: 1366, isPhone: false },
] as const

/** Every built specimen page whose source contains an opener, computed once from the build. */
const OPENER_PAGES = openerSpecimenAddresses()

/** Specimens that reveal controls on keyboard focus (Tab) or focus-within rather than a click opener. */
const FOCUS_REVEALED_SPECIMENS = [
  {
    address: '/specimens/hover-card--states',
    focusSelector: '.st .lk',
    surfaceSelector: '.st .hc',
  },
  {
    address: '/specimens/submenu--states',
    focusSelector: '.sm > button[aria-haspopup="menu"]',
    surfaceSelector: '.sm > .sub',
  },
  {
    address: '/specimens/skip-link--states',
    focusSelector: 'a.skip:not([inert])',
    surfaceSelector: 'a.skip:not([inert])',
  },
  {
    address: '/specimens/menu-bar-extra--icon-ring',
    focusSelector: 'button:not([disabled]):not([inert])',
    surfaceSelector: 'body',
  },
  {
    address: '/specimens/menu-bar-extra--leading-chip',
    focusSelector: 'button:not([disabled]):not([inert])',
    surfaceSelector: 'body',
  },
  {
    address: '/specimens/menu-bar-extra--notch-island',
    focusSelector: 'button:not([disabled]):not([inert])',
    surfaceSelector: 'body',
  },
  {
    address: '/specimens/menu-bar-extra--overflow-fold',
    focusSelector: 'button:not([disabled]):not([inert])',
    surfaceSelector: 'body',
  },
  {
    address: '/specimens/menu-bar-extra--stop-pill',
    focusSelector: 'button:not([disabled]):not([inert])',
    surfaceSelector: 'body',
  },
] as const

/**
 * Formats any target under 44 by 44 px in one {@link measureHitAreas} result list.
 *
 * @param label - Context label for the failure message.
 * @param areas - Hit-area measurements.
 * @returns Failing target lines, empty when all targets are enough.
 */
function undersizedLinesOf(
  label: string,
  areas: Awaited<ReturnType<typeof measureHitAreas>>,
): string[] {
  return areas
    .filter((area) => !area.isEnough)
    .map(
      (area) =>
        `${label} ${area.target}: ${String(area.hit.width)}x${String(area.hit.height)}`,
    )
}

/**
 * Opens Blume's search dialog by tapping the top bar's Search button and returns its dialog locator, once it can answer
 * a question.
 *
 * @param page - The browser's page on a touch screen.
 * @returns The open search dialog locator.
 */
async function openSearchDialog(page: Page): Promise<Locator> {
  await page.route('**/search-meaning.bin.gz', async (route) => route.abort())
  await page.goto('/')
  await page
    .locator('[data-blume-header]')
    .getByRole('button', { name: 'Search' })
    .tap()
  const dialog = page.getByRole('dialog', { name: 'Search Design World' })
  await expect(dialog.getByRole('option').first()).toBeVisible()
  await searchIsBuilt(page)
  return dialog
}

// Measure Blume's search dialog, every opener specimen, focus-revealed controls and toggletip triggers on all three touch screens
for (const screen of SCREENS) {
  test.describe(screen.name, () => {
    test.use({
      viewport: { width: screen.width, height: screen.height },
      hasTouch: true,
      isMobile: screen.isPhone,
    })

    test(`on ${screen.name} every control in Blume's opened search dialog (initial areas, results and miss state) takes a 44 by 44 px press`, async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      const dialog = await openSearchDialog(page)

      // Act
      const initialAreas = await measureHitAreas(dialog)
      await dialog.getByRole('combobox').fill('drawer')
      await expect(dialog.getByRole('option').first()).toBeVisible()
      await expect(
        dialog.getByRole('button', { name: 'Components' }),
      ).toBeVisible()
      const resultAreas = await measureHitAreas(dialog)
      await dialog.getByRole('combobox').fill(MISS_QUERY)
      await expect(dialog.locator('[data-blume-search-miss]')).toBeVisible()
      const missAreas = await measureHitAreas(dialog)

      // Assert
      expect(initialAreas.length).toBeGreaterThan(5)
      expect(resultAreas.length).toBeGreaterThan(8)
      expect(missAreas.length).toBeGreaterThan(5)
      expect([
        ...undersizedLinesOf('initial', initialAreas),
        ...undersizedLinesOf('results', resultAreas),
        ...undersizedLinesOf('miss', missAreas),
      ]).toEqual([])
    })

    test(`on ${screen.name} every control revealed by focus (hover-card, submenu, skip-link, menu-bar-extra) and the opened toggletip trigger take a 44 by 44 px press`, async ({
      page,
    }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      const smallTargets: string[] = []
      let measuredTotal = 0

      // Act
      // Check each focus-revealed specimen after moving keyboard focus to its trigger
      for (const spec of FOCUS_REVEALED_SPECIMENS) {
        await page.goto(spec.address)
        await expect(page.locator('html')).toHaveAttribute(
          'data-specimen-ready',
          '',
        )
        await page.locator(spec.focusSelector).first().focus()
        const areas = await measureHitAreas(
          page.locator(spec.surfaceSelector).first(),
          { stopWhenEnough: true },
        )
        measuredTotal += areas.length
        smallTargets.push(...undersizedLinesOf(spec.address, areas))
      }
      // Opening a toggletip must leave its own trigger a full 44 by 44 px target so a second tap can close it
      await page.goto('/specimens/toggletip--tap-term-arrow?state=closed')
      await expect(page.locator('html')).toHaveAttribute(
        'data-specimen-ready',
        '',
      )
      const anchor = page.getByRole('button', { name: 'anchor' })
      await anchor.click()
      await expect(anchor).toHaveAttribute('aria-expanded', 'true')
      const triggerArea = await hitAreaOf(anchor)

      // Assert
      expect(measuredTotal).toBeGreaterThan(20)
      expect(smallTargets).toEqual([])
      expect(triggerArea?.isEnough).toBe(true)
    })

    // Walk every opener specimen of the build in parts of ten pages so shards run in parallel
    for (const part of pagesInParts(OPENER_PAGES)) {
      test(`on ${screen.name} every control opened by pressing an opener in ${part.name} takes a 44 by 44 px press`, async ({
        page,
      }) => {
        // Arrange
        test.setTimeout(MS_PER_SPECIMEN * part.addresses.length)
        await page.emulateMedia({ reducedMotion: 'reduce' })
        const smallTargets: string[] = []
        let measuredTotal = 0

        // Act
        // Press each specimen's distinct openers and measure every target inside what opened
        for (const address of part.addresses) {
          const result = await measureOpenedOnSpecimen(page, address)
          measuredTotal += result.measured
          smallTargets.push(...result.small)
        }

        // Assert
        expect(measuredTotal).toBeGreaterThan(0)
        expect(smallTargets).toEqual([])
      })
    }
  })
}

/** The HUD settings surfaces that scroll inside themselves on a phone, each with a switch row near its end. */
const SCROLLING_HUD_SURFACES = [
  { address: '/specimens/hud-panel--settings-card', row: 'Stop shortcut' },
  { address: '/specimens/hud-panel--settings-menu', row: 'Stop shortcut' },
] as const

/**
 * Opens a HUD settings surface by a tap on its button and scrolls it to its end, as a swipe inside it leaves it.
 *
 * @param page - The browser's page on a touch screen.
 * @param address - The specimen page of the surface.
 * @returns The open surface, and how far it scrolled to reach its end, in whole px.
 */
async function openHudSurfaceAtItsEnd(
  page: Page,
  address: string,
): Promise<{ opened: Locator; scrollEnd: number }> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await page.locator('button[popovertarget^="settings-"]').tap()
  const opened = page.locator('[popover]:popover-open[role="group"]')
  await expect(opened).toBeVisible()
  const scrollEnd = await opened.evaluate((element) => {
    element.scrollTop = element.scrollHeight
    return Math.round(element.scrollTop)
  })
  return { opened, scrollEnd }
}

/**
 * Gives the words of each row that a click has reached since the page began to note them, a click that reached no row
 * by the element it reached.
 *
 * @param page - The browser's page.
 * @returns The rows' words, in the order the clicks came.
 */
async function rowsReachedIn(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const reached: string[] = Reflect.get(window, 'rowsReached')
    return reached
  })
}

/**
 * Taps a row 40px in from its right end, where its switch stands, and says which row the press reached, whichever row
 * that is.
 *
 * @param page - The browser's page on a touch screen.
 * @param row - The row to tap, where it stands now.
 * @returns The words of the row the press reached, or the element it reached when that is no row.
 */
async function tapRowAndReadWhatItReached(
  page: Page,
  row: Locator,
): Promise<string> {
  await page.evaluate(() => {
    const reached: string[] = []
    Reflect.set(window, 'rowsReached', reached)
    document.addEventListener(
      'click',
      (event) => {
        const target = event.target
        // A click that reaches no row is noted as the element it reached
        if (target instanceof Element) {
          const rowReached = target.closest('label, button')
          reached.push(
            rowReached === null
              ? target.localName
              : (rowReached.textContent ?? '').replace(/\s+/gu, ' ').trim(),
          )
        }
      },
      { capture: true },
    )
  })
  const box = await row.boundingBox()
  // A row with no box stands nowhere a finger can press
  if (box === null) {
    return 'no row on the page'
  }
  await page.touchscreen.tap(box.x + box.width - 40, box.y + box.height / 2)
  await expect
    .poll(async () => (await rowsReachedIn(page)).length)
    .toBeGreaterThan(0)
  const [firstReached] = await rowsReachedIn(page)
  return firstReached ?? 'nothing'
}

/**
 * Says in one line what a tap on a row at the end of a scrolled surface did.
 *
 * @param tap - The surface's page, how far it scrolled to its end, the row's name, the row the press reached, whether
 * the row's switch is still on, and where the surface's scroll stood after the tap.
 * @returns The line the test compares.
 *
 * @example
 * ```ts
 * lineOfTap({ address: '/specimens/a', scrollEnd: 173, row: 'Stop shortcut', reached: 'Stop shortcut', isStillOn: false, scrollAfter: 173 })
 * // => '/specimens/a: scrolls more than a row, the press reached "Stop shortcut", Stop shortcut turned off, scroll at its end'
 * ```
 */
function lineOfTap(tap: {
  readonly address: string
  readonly scrollEnd: number
  readonly row: string
  readonly reached: string
  readonly isStillOn: boolean
  readonly scrollAfter: number
}): string {
  const scrolls = tap.scrollEnd > 48 ? 'more than a row' : 'a row or less'
  const turned = tap.isStillOn ? 'still on' : 'turned off'
  const scroll =
    tap.scrollAfter === tap.scrollEnd
      ? 'at its end'
      : `at ${String(tap.scrollAfter)} of ${String(tap.scrollEnd)}`
  return `${tap.address}: scrolls ${scrolls}, the press reached "${tap.reached}", ${tap.row} ${turned}, scroll ${scroll}`
}

// protects=a finger presses the row it is on in an opened surface that scrolls inside itself: the HUD settings card and
// menu, placed by their bar, keep their scroll through a press (#713); fails_when=a change of style inside the surface
// (WebKit) or of its layout (Chromium: the row's press shade) makes the browser try its placements again from one that
// lays it out whole, which puts its scroll back at the top, so that the tap turns another row;
// no_claim=a swipe's own motion (the scroll is set where a swipe inside the surface leaves it)
test("on a phone a finger that scrolls the HUD settings card and menu to their end and taps the Stop shortcut row turns that row's switch, and the surface stays scrolled", async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const seen: string[] = []

  // Act
  // Each surface is opened, scrolled to its end as a swipe inside it leaves it, and its row tapped where it stands
  for (const surface of SCROLLING_HUD_SURFACES) {
    const { opened, scrollEnd } = await openHudSurfaceAtItsEnd(
      page,
      surface.address,
    )
    const row = opened.locator('label.row', { hasText: surface.row })
    const reached = await tapRowAndReadWhatItReached(page, row)
    seen.push(
      lineOfTap({
        address: surface.address,
        scrollEnd,
        row: surface.row,
        reached,
        isStillOn: await row.locator('input').isChecked(),
        scrollAfter: await opened.evaluate((element) =>
          Math.round(element.scrollTop),
        ),
      }),
    )
  }

  // Assert
  expect(seen).toEqual([
    '/specimens/hud-panel--settings-card: scrolls more than a row, the press reached "Stop shortcut Ctrl+Opt+Cmd+S", Stop shortcut turned off, scroll at its end',
    '/specimens/hud-panel--settings-menu: scrolls more than a row, the press reached "Stop shortcut Ctrl+Opt+Cmd+S", Stop shortcut turned off, scroll at its end',
  ])
})

/** The switches of the HUD settings card that stand whole in the stage's window once the card is scrolled to its end. */
const SWITCHES_AT_THE_CARD_END = ['Sound on confirm', 'Stop shortcut'] as const

// protects=a finger turns the switch it taps on the HUD settings card scrolled to its end in the entry's stage on a
// phone (342 by 576 px), where the card has less room above its bar than a placement it tries first keeps (#818);
// fails_when=the browser lays the card out at a placement taller than the one it keeps while it tries them again on the
// press, which put the card's scroll 32 px back under the finger between its lift and the click, so that the click
// reached a heading and the switch stayed on; no_claim=a swipe's own motion (the scroll is set where a swipe leaves it)
test("in the entry's stage on a phone a finger that scrolls the HUD settings card to its end and taps each switch in view turns it, and the card's scroll stands still through the press", async ({
  page,
}) => {
  // Arrange
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(
    '/atlas/components/hud-panel?variant=hud-panel--settings-card',
  )
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  await page
    .getByRole('button', { name: /^(?:Operate|Scroll) the specimen$/u })
    .click()
  const frame = page.frameLocator('iframe.stage-frame')
  await expect(frame.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await frame.locator('button[popovertarget="settings-card"]').tap()
  const card = frame.locator('#settings-card')
  await expect(card).toBeVisible()
  const seen: string[] = []

  // Act
  // Each switch in view at the card's end: the card is scrolled to its end, the switch tapped where it stands, and the
  // card's scroll noted at the finger's down, its lift and the click
  for (const row of SWITCHES_AT_THE_CARD_END) {
    const scrollEnd = await card.evaluate((element) => {
      element.scrollTop = element.scrollHeight
      const scrolls: number[] = []
      Reflect.set(window, 'cardScrolls', scrolls)
      // The scroll at each moment of a press, in the order they come
      for (const type of ['pointerdown', 'pointerup', 'click']) {
        document.addEventListener(
          type,
          () => {
            scrolls.push(Math.round(element.scrollTop))
          },
          { capture: true, once: true },
        )
      }
      return Math.round(element.scrollTop)
    })
    const input = card.locator('label.row', { hasText: row }).locator('input')
    const wasOn = await input.isChecked()
    const box = await input.boundingBox()
    // A switch with no box stands nowhere a finger can press
    if (box === null) {
      seen.push(`${row}: not on the page`)
      continue
    }
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
    await expect
      .poll(async () =>
        card.evaluate((): number => {
          const scrolls: number[] = Reflect.get(window, 'cardScrolls')
          return scrolls.length
        }),
      )
      .toBe(3)
    const scrolls = await card.evaluate((): number[] =>
      Reflect.get(window, 'cardScrolls'),
    )
    const turned = (await input.isChecked()) === wasOn ? 'not turned' : 'turned'
    const stood = scrolls.every((scroll) => scroll === scrollEnd)
      ? 'stood at its end'
      : `went ${scrolls.join(', ')} from ${String(scrollEnd)}`
    seen.push(`${row}: ${turned}, the scroll ${stood}`)
  }

  // Assert
  expect(seen).toEqual([
    'Sound on confirm: turned, the scroll stood at its end',
    'Stop shortcut: turned, the scroll stood at its end',
  ])
})

// protects=the scan measures a target inside a box fixed to the window where the box shows it, without scrolling the page
// under the box, which would move the bar the box is placed by and shrink the box under the target (#725), and still
// names a target that something covers; fails_when=the scan scrolls the page to bring such a target to the middle, or
// passes a button covered over most of its height; no_claim=a box that scrolls with the page
test('the scan of a popover placed above a bar on the page, that scrolls inside itself, names its last button, covered over its lower 30 px, passes the twenty others, and leaves the page where it was', async ({
  page,
}) => {
  // Arrange
  const buttons = Array.from(
    { length: 20 },
    (_, index) =>
      `<button type="button" style="display: block; width: 100%; height: 48px">Row ${String(index + 1)}</button>`,
  ).join('')
  await page.setContent(`
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <body style="height: 3000px; margin: 0">
      <div style="height: 44px; margin-top: 600px; background: #333; anchor-name: --proof-bar">Bar</div>
      <div id="surface" popover="manual" style="position: fixed; inset: auto; width: 300px; max-height: calc(100% - 20px); margin: 0 0 8px; padding: 0; overflow: auto; border: 0; background: #222; position-anchor: --proof-bar; position-area: top">
        ${buttons}
        <div style="position: relative">
          <button type="button" style="display: block; width: 100%; height: 48px">Last</button>
          <div style="position: absolute; right: 0; bottom: 0; left: 0; height: 30px; background: #a00"></div>
        </div>
      </div>
    </body>`)
  await page.locator('#surface').evaluate((surface) => {
    // The surface opens as the HUD's card does, into the top layer
    if (surface instanceof HTMLElement) {
      surface.showPopover()
    }
  })

  // Act
  const areas = await measureHitAreas(page.locator('#surface'))
  const pageScroll = await page.evaluate(() => scrollY)

  // Assert
  expect(
    areas.filter((area) => !area.isEnough).map((area) => area.target),
  ).toEqual(['button "Last"'])
  expect(areas).toHaveLength(21)
  expect(pageScroll).toBe(0)
})

/**
 * Boxes that look fixed to the window and scroll with the page all the same, each holding a 30 px button that stands
 * below the first screen: a popover of the top layer placed `absolute`, and a fixed box inside an ancestor that holds it
 * by `will-change: scale` or by `transform-style: preserve-3d`.
 */
const BOXES_THAT_SCROLL_WITH_THE_PAGE = [
  {
    name: 'an absolute popover',
    markup: `<div id="box" popover="manual" style="position: absolute; inset: auto; top: 1500px; left: 8px; width: 300px; margin: 0; padding: 0; border: 0"><button type="button" style="width: 30px; height: 30px">x</button></div>`,
  },
  {
    name: 'a fixed box held by will-change: scale',
    markup: `<div style="margin-top: 1500px; will-change: scale"><div id="box" style="position: fixed; top: 0; left: 8px; width: 300px"><button type="button" style="width: 30px; height: 30px">x</button></div></div>`,
  },
  {
    name: 'a fixed box held by preserve-3d',
    markup: `<div style="margin-top: 1500px; transform-style: preserve-3d"><div id="box" style="position: fixed; top: 0; left: 8px; width: 300px"><button type="button" style="width: 30px; height: 30px">x</button></div></div>`,
  },
] as const

// protects=the scan loses no target of a box that only looks fixed to the window: a box that scrolls with the page is
// brought onto the screen by the page's scroll, and its 30 px button is named (#725, the review of #734); fails_when=the
// scan takes such a box for fixed, leaves its button off the screen and measures nothing; no_claim=boxes truly fixed to
// the window, which the anchored popover's proof reads
test('the scan names a 30 px button below the first screen in an absolute popover and in fixed boxes held by will-change: scale and by preserve-3d', async ({
  page,
}) => {
  // Arrange
  const found: string[] = []

  // Act
  // Each box is built alone on a page taller than the screen, opened when it is a popover, and scanned
  for (const box of BOXES_THAT_SCROLL_WITH_THE_PAGE) {
    await page.setContent(
      `<meta name="viewport" content="width=device-width, initial-scale=1"><body style="height: 3000px; margin: 0">${box.markup}</body>`,
    )
    await page.locator('#box').evaluate((element) => {
      // A popover box opens into the top layer, as a popup does
      if (element instanceof HTMLElement && element.hasAttribute('popover')) {
        element.showPopover()
      }
    })
    const areas = await measureHitAreas(page.locator('#box'))
    found.push(
      `${box.name}: ${areas.map((area) => `${area.target} ${area.isEnough ? 'enough' : 'short'}`).join(', ') || 'nothing measured'}`,
    )
  }

  // Assert
  expect(found).toEqual([
    'an absolute popover: button "x" short',
    'a fixed box held by will-change: scale: button "x" short',
    'a fixed box held by preserve-3d: button "x" short',
  ])
})

test('the opened-surface scan catches a 30 px control inside a popup that only exists after a press and passes a 44 px one', async ({
  page,
}) => {
  // Arrange
  await page.setContent(`
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <body style="margin: 0">
      <button id="open" type="button" aria-haspopup="dialog" aria-expanded="false" style="width: 80px; height: 44px">Open</button>
      <div id="popup" role="dialog" hidden style="padding: 16px; background: #222">
        <button type="button" style="display: block; width: 120px; height: 30px">Small</button>
        <button type="button" style="display: block; width: 120px; height: 44px; margin-top: 8px">Large</button>
      </div>
      <script>
        const btn = document.getElementById('open')
        const popup = document.getElementById('popup')
        btn.addEventListener('click', () => {
          btn.setAttribute('aria-expanded', 'true')
          popup.hidden = false
        })
      </script>
    </body>`)

  // Act
  const result = await measureOpenedByLocator(
    page,
    page.getByRole('button', { name: 'Open' }),
    'proof',
  )

  // Assert
  expect(result.measured).toBe(2)
  expect(result.small).toEqual([
    expect.stringMatching(/^proof button "Small": box 120x30, hit 120x30$/u),
  ])
})
