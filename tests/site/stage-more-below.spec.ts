import { expect, test } from '@playwright/test'
import type { FrameLocator, Locator, Page } from '@playwright/test'

/**
 * The name of the stage's way into its running specimen: "Operate the specimen" where something in it takes the focus,
 * "Scroll the specimen" where it only scrolls (#636). The cut's words describe either, and the specimens these tests
 * read may be either, as their drawings gain controls.
 */
const WAY_IN = /^(?:Operate|Scroll) the specimen$/u

/**
 * Entries whose first variant runs in the stage: two whose document is taller than its window, an app screen whose
 * inner `<main>` scrolls past the window, and one that fits its window at every screen width, so that the sign is
 * judged on all three kinds.
 */
const ENTRIES = [
  '/atlas/layout/anchor-positioning',
  '/atlas/color/apca',
  '/atlas/components/chip',
  '/atlas/devices/touch-target-size',
]

/** The screens the stage is read at: a phone (a touch screen, a mobile window), a tablet and a laptop. */
const SCREENS = [
  { name: 'a phone', width: 390, height: 844, isPhone: true },
  { name: 'a tablet', width: 768, height: 1024, isPhone: false },
  { name: 'a laptop', width: 1280, height: 800, isPhone: false },
]

/**
 * Opens an entry and waits until its specimen runs in the stage.
 *
 * @param page - The browser's page.
 * @param address - The entry's address.
 */
async function openStage(page: Page, address: string): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(address)
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
}

/** Scroll sizes of a document or scrolling box. */
interface ScrollBox {
  readonly scrollTop: number
  readonly clientHeight: number
  readonly scrollHeight: number
}

/** Scroll sizes and computed vertical overflow of an inner `main` scroller. */
interface InnerScrollBox extends ScrollBox {
  readonly overflowY: string
  /** Whether a modal drawer or dialog makes the app screen around it inert, so that nobody scrolls it. */
  readonly isInert: boolean
}

/**
 * Says whether a box has more content below its current scroll position.
 *
 * @param box - The box's scroll metrics.
 * @returns Whether more lies below.
 */
function hasMoreInBox(box: ScrollBox): boolean {
  return box.scrollTop + box.clientHeight < box.scrollHeight - 1
}

/**
 * Says whether the frame's document or its inner scrolling `main` has more below what the stage shows.
 *
 * @param doc - The frame document's scroll metrics.
 * @param inner - The frame `main`'s scroll metrics, when present.
 * @returns Whether more lies below.
 */
function frameHasMoreBelow(
  doc: ScrollBox | null,
  inner: InnerScrollBox | null,
): boolean {
  // Without a readable document, nothing is known to lie below
  if (doc === null) {
    return false
  }
  // A document taller than its window decides the fade directly
  if (doc.scrollHeight > doc.clientHeight + 1) {
    return hasMoreInBox(doc)
  }
  // An app screen holds its document to the window and scrolls inside `main`, unless a modal holds it back
  if (
    inner === null ||
    inner.isInert ||
    !/auto|scroll/u.test(inner.overflowY)
  ) {
    return false
  }
  return hasMoreInBox(inner)
}

/**
 * Reads the frame's raw document and inner `<main>` scroll metrics inside the page.
 *
 * @returns Whether the view carries `data-more-below`, the document sizes, and the inner `main` sizes.
 */
function readStageSizes(): {
  readonly isMarked: boolean
  readonly doc: ScrollBox | null
  readonly inner: InnerScrollBox | null
} {
  const view = document.querySelector('.stage-view')
  const isMarked = view !== null && view.hasAttribute('data-more-below')
  const frame = document.querySelector<HTMLIFrameElement>('iframe.stage-frame')
  const doc = frame?.contentDocument
  const win = frame?.contentWindow
  // Without a readable same-origin document, neither the document nor any inner scroller can be read
  if (!doc || !win) {
    return { isMarked, doc: null, inner: null }
  }
  const root = doc.documentElement
  const main = doc.querySelector('main')
  return {
    isMarked,
    doc: {
      scrollTop: root.scrollTop,
      clientHeight: root.clientHeight,
      scrollHeight: root.scrollHeight,
    },
    inner:
      main === null
        ? null
        : {
            scrollTop: main.scrollTop,
            clientHeight: main.clientHeight,
            scrollHeight: main.scrollHeight,
            overflowY: win.getComputedStyle(main).overflowY,
            // The root's own inert is the stage's hold on a page the reader has not entered, not a modal
            isInert: main.closest('body [inert]') !== null,
          },
  }
}

/**
 * Reads whether the view says that more lies below, and whether the frame's document (or an app screen's inner
 * scrolling `main`) is in fact taller than its window.
 *
 * @param page - The browser's page, with a stage whose specimen runs.
 * @returns The mark, and the fact it should follow.
 */
async function markAndFact(
  page: Page,
): Promise<{ readonly isMarked: boolean; readonly isTaller: boolean }> {
  const sizes = await page.evaluate(readStageSizes)
  return {
    isMarked: sizes.isMarked,
    isTaller: frameHasMoreBelow(sizes.doc, sizes.inner),
  }
}

// Each screen the stage is read at, a test of its own so that the width that fails names itself
for (const screen of SCREENS) {
  test.describe(screen.name, () => {
    test.use({
      viewport: { width: screen.width, height: screen.height },
      hasTouch: screen.isPhone,
      isMobile: screen.isPhone,
    })

    test(`at ${String(screen.width)} px the view says it is a part exactly while its specimen has more below, and a specimen that fits its window says nothing`, async ({
      page,
    }) => {
      // Arrange
      const facts: Record<string, boolean> = {}

      // Act
      // Each entry: the mark comes a moment after the frame is ready, and agrees with the frame's own document
      for (const address of ENTRIES) {
        await openStage(page, address)
        await expect
          .poll(async () => {
            const { isMarked, isTaller } = await markAndFact(page)
            return isMarked === isTaller
          })
          .toBe(true)
        facts[address] = (await markAndFact(page)).isTaller
      }

      // Assert
      // Tall documents, a scrolling app screen, and one that fits were all judged by what their frames hold
      expect(facts).toEqual({
        '/atlas/layout/anchor-positioning': true,
        '/atlas/color/apca': true,
        '/atlas/components/chip': true,
        '/atlas/devices/touch-target-size': false,
      })
    })
  })
}

test.describe('on a phone', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })

  test('the fade is a picture 64 px high at the view’s lower edge that takes no press', async ({
    page,
  }) => {
    // Arrange
    await openStage(page, '/atlas/layout/anchor-positioning')
    const view = page.locator('.stage-view')
    await expect(view).toHaveAttribute('data-more-below', '')

    // Act
    const fade = await view.evaluate((element) => {
      const style = getComputedStyle(element, '::after')
      return {
        position: style.position,
        height: style.height,
        bottom: style.bottom,
        pointerEvents: style.pointerEvents,
        content: style.content,
      }
    })

    // Assert
    expect(fade).toEqual({
      position: 'absolute',
      height: '64px',
      bottom: '0px',
      pointerEvents: 'none',
      content: '""',
    })
  })

  test('a reader inside the specimen who presses End takes the fade off at the end, and Home puts it back', async ({
    page,
  }) => {
    // Arrange
    await openStage(page, '/atlas/layout/anchor-positioning')
    const view = page.locator('.stage-view')
    await expect(view).toHaveAttribute('data-more-below', '')
    await page.getByRole('button', { name: WAY_IN }).click()
    await expect(view).toHaveAttribute('data-entered', '')

    // Act
    await page.keyboard.press('End')
    await expect(view).not.toHaveAttribute('data-more-below')
    const atTheEnd = await view.evaluate((element) =>
      element.hasAttribute('data-more-below'),
    )
    await page.keyboard.press('Home')
    await expect(view).toHaveAttribute('data-more-below', '')

    // Assert
    expect(atTheEnd).toBe(false)
  })

  test('a dialog that holds its app screen back stands under no fade, and the fade comes back once it is answered', async ({
    page,
  }) => {
    // Arrange
    await openStage(
      page,
      '/atlas/patterns/cookie-consent-banner?variant=cookie-consent-banner--modal-decline-accept',
    )
    const view = page.locator('.stage-view')
    const frame = page.frameLocator('iframe.stage-frame')
    await expect(
      frame.locator('[data-specimen-overlay][data-open]'),
    ).toBeVisible()
    await expect
      .poll(async () => {
        const { isMarked, isTaller } = await markAndFact(page)
        return isMarked === isTaller
      })
      .toBe(true)
    const whileOpen = await markAndFact(page)
    await page.getByRole('button', { name: WAY_IN }).click()
    await expect(view).toHaveAttribute('data-entered', '')

    // Act
    await frame.getByRole('button', { name: 'Decline', exact: true }).click()

    // Assert
    // The fade over the dialog's foot washed out Accept, the last button, though the page behind it could not scroll
    expect(whileOpen).toEqual({ isMarked: false, isTaller: false })
    await expect(view).toHaveAttribute('data-more-below', '')
  })

  test('the accessibility tree has no fade over it: the tree is the whole of the variant’s page', async ({
    page,
  }) => {
    // Arrange
    await openStage(page, '/atlas/layout/anchor-positioning')
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-more-below',
      '',
    )

    // Act
    await page.getByRole('button', { name: 'Accessibility tree' }).click()
    const visibility = await page
      .locator('.stage-view')
      .evaluate((element) => getComputedStyle(element, '::after').visibility)

    // Assert
    expect(visibility).toBe('hidden')
  })
})

test.describe('the cut of the view, at a laptop with a mouse', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('the fade comes in and goes over the 200 ms of the running specimen’s own fade where motion is welcome, and is a state where it is not', async ({
    browser,
  }) => {
    // Arrange
    const fadeTransitions = async (
      reducedMotion: 'no-preference' | 'reduce',
    ): Promise<{
      readonly afterOpening: number
      readonly afterEnd: number
      readonly duration: string
    }> => {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        reducedMotion,
      })
      const page = await context.newPage()
      // The record starts before the page's own scripts, so that the first change of the fade is in it
      await page.addInitScript(() => {
        const started: string[] = []
        Reflect.set(window, 'startedTransitions', started)
        document.addEventListener(
          'transitionrun',
          (event) => {
            const where = event.target
            // Only the lower fade of the stage's view counts here
            if (
              where instanceof Element &&
              where.classList.contains('stage-view') &&
              event.pseudoElement === '::after'
            ) {
              started.push(event.propertyName)
            }
          },
          true,
        )
      })
      await page.goto('/atlas/layout/anchor-positioning')
      const view = page.locator('.stage-view')
      await expect(view).toHaveAttribute('data-more-below', '')
      await page.waitForTimeout(300)
      const afterOpening = await page.evaluate(
        () => Reflect.get(window, 'startedTransitions').length,
      )
      await page.getByRole('button', { name: WAY_IN }).click()
      await expect(view).toHaveAttribute('data-entered', '')
      await page.keyboard.press('End')
      await expect(view).not.toHaveAttribute('data-more-below')
      await page.waitForTimeout(300)
      const afterEnd = await page.evaluate(
        () => Reflect.get(window, 'startedTransitions').length,
      )
      const duration = await view.evaluate(
        (element) => getComputedStyle(element, '::after').transitionDuration,
      )
      await context.close()
      return { afterOpening, afterEnd, duration }
    }

    // Act
    const withMotion = await fadeTransitions('no-preference')
    const withoutMotion = await fadeTransitions('reduce')

    // Assert
    // With motion the fade eases in as the specimen arrives (one change of opacity or more) and again as it leaves
    expect(withMotion.afterOpening).toBeGreaterThan(0)
    expect(withMotion.afterEnd).toBeGreaterThan(withMotion.afterOpening)
    expect(withMotion.duration).toBe('0.2s')
    // Under reduced motion it is the state alone: nothing starts
    expect(withoutMotion).toEqual({
      afterOpening: 0,
      afterEnd: 0,
      duration: '0s',
    })
  })

  test('the cut says how to see the rest while the fade shows: words that take no press and are the description of "Operate the specimen", with no stop of their own', async ({
    page,
  }) => {
    // Arrange
    await openStage(page, '/atlas/layout/anchor-positioning')
    const view = page.locator('.stage-view')
    await expect(view).toHaveAttribute('data-more-below', '')
    const hint = page.locator('.stage-more')

    // Act
    const geometry = await page.evaluate(() => {
      const viewBox = document
        .querySelector('.stage-view')
        ?.getBoundingClientRect()
      const hintElement = document.querySelector('.stage-more')
      const box = hintElement?.getBoundingClientRect()
      return {
        pointerEvents: hintElement
          ? getComputedStyle(hintElement).pointerEvents
          : '',
        isInTheFadesFoot:
          box !== undefined &&
          viewBox !== undefined &&
          box.top >= viewBox.bottom - 64 &&
          box.bottom <= viewBox.bottom,
      }
    })
    const stops = await view.evaluate((element) =>
      [
        ...element.querySelectorAll(
          'button, a[href], input, select, textarea, [tabindex], iframe',
        ),
      ]
        .filter(
          (stop) =>
            stop.closest('[inert]') === null &&
            !(stop instanceof HTMLElement && stop.tabIndex < 0) &&
            stop.checkVisibility(),
        )
        .map((stop) => stop.textContent.trim() || stop.localName),
    )

    // Assert
    await expect(hint).toBeVisible()
    await expect(hint).toHaveText('Press the stage to scroll it')
    expect(geometry).toEqual({ pointerEvents: 'none', isInTheFadesFoot: true })
    await expect(
      page.getByRole('button', { name: WAY_IN }),
    ).toHaveAccessibleDescription('Press the stage to scroll it')
    // The one keyboard stop of the view is the button that lets the reader in, as before
    expect(stops).toHaveLength(1)
    expect(stops[0]).toMatch(WAY_IN)
  })

  test(
    'the words give their place to the label of "Operate the specimen" under the pointer, which stands at the same place',
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openStage(page, '/atlas/layout/anchor-positioning')
      const view = page.locator('.stage-view')
      await expect(view).toHaveAttribute('data-more-below', '')
      const hint = page.locator('.stage-more')
      const box = await view.boundingBox()

      // Act
      await page.mouse.move(
        (box?.x ?? 0) + (box?.width ?? 0) / 2,
        (box?.y ?? 0) + (box?.height ?? 0) / 2,
      )

      // Assert
      await expect(hint).toHaveCSS('opacity', '0')
      await expect(page.locator('.stage-operate .stage-pill')).toHaveCSS(
        'opacity',
        '1',
      )
    },
  )

  test('the words are gone once the reader is inside the specimen and under the accessibility tree, and a specimen that fits its window has none', async ({
    page,
  }) => {
    // Arrange
    await openStage(page, '/atlas/layout/anchor-positioning')
    const view = page.locator('.stage-view')
    await expect(view).toHaveAttribute('data-more-below', '')
    const hint = page.locator('.stage-more')

    // Act
    await page.getByRole('button', { name: WAY_IN }).click()
    await expect(view).toHaveAttribute('data-entered', '')
    const isHiddenInside = await hint.evaluate(
      (element) => getComputedStyle(element).visibility === 'hidden',
    )
    await page.keyboard.press('Escape')
    await expect(view).not.toHaveAttribute('data-entered')
    await page.getByRole('button', { name: 'Accessibility tree' }).click()
    const isHiddenUnderTheTree = await hint.evaluate(
      (element) => getComputedStyle(element).visibility === 'hidden',
    )
    await openStage(page, '/atlas/devices/touch-target-size')
    const isHiddenWhereTheSpecimenFits = await page
      .locator('.stage-more')
      .evaluate((element) => getComputedStyle(element).visibility === 'hidden')

    // Assert
    expect([
      isHiddenInside,
      isHiddenUnderTheTree,
      isHiddenWhereTheSpecimenFits,
    ]).toEqual([true, true, true])
  })
})

test.describe('the cut of the view, on a phone', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })

  test('the words stand at the foot of the fade while the label of "Operate the specimen" stands in its strip at the top, so that they never meet', async ({
    page,
  }) => {
    // Arrange
    await openStage(page, '/atlas/layout/anchor-positioning')
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-more-below',
      '',
    )

    // Act
    const places = await page.evaluate(() => {
      const viewBox = document
        .querySelector('.stage-view')
        ?.getBoundingClientRect()
      const hintBox = document
        .querySelector('.stage-more')
        ?.getBoundingClientRect()
      const labelBox = document
        .querySelector('.stage-operate .stage-pill')
        ?.getBoundingClientRect()
      return {
        hintFromBottom: Math.round(
          (viewBox?.bottom ?? 0) - (hintBox?.bottom ?? 0),
        ),
        labelFromTop: Math.round((labelBox?.top ?? 0) - (viewBox?.top ?? 0)),
      }
    })

    // Assert
    await expect(page.locator('.stage-more')).toBeVisible()
    expect(places).toEqual({ hintFromBottom: 8, labelFromTop: 8 })
  })
})

/**
 * A layer that a specimen pins to its window's foot, and its last controls or lines, which the stage's fade must never
 * lie over (#653: `DESIGN.md`, "The fade marks only what a reader can scroll to").
 */
interface PinnedLayer {
  /** The entry page, with the variant on its stage. */
  readonly address: string
  /** What the layer is and which of its parts are read: it names the test. */
  readonly label: string
  /** The layer's last control or line, or every row of it where the window cuts it, in the stage's frame. */
  readonly parts: (frame: FrameLocator) => Locator
  /** Whether the layer stands on arrival, before the reader is in. */
  readonly isOpenOnArrival: boolean
  /** The press inside the specimen that opens the layer once the reader is in, for a layer that entering shuts or that is shut. */
  readonly open?: (frame: FrameLocator) => Promise<void>
}

/**
 * Every variant whose specimen pins a layer to its window's foot (fixed, or sticky by its bottom) with a control or a
 * line in the fade's band: those a survey of the 634 variants found on arrival, in the window of a variant and in a
 * phone's stage of 342px (2026-12-11), and the four that open one at a press, which the reviews named (the check
 * answers panel, the HUD's settings card, menu and panel). A part inside a named box finds the box by its role and name.
 */
const PINNED_LAYERS: readonly PinnedLayer[] = [
  {
    address: '/atlas/patterns/check-answers?variant=check-answers--review-page',
    isOpenOnArrival: false,
    label: 'the check answers panel’s Close link',
    parts: (frame) =>
      frame
        .getByRole('region', {
          name: 'Where Change leads: full name',
          exact: true,
        })
        .getByRole('link', { name: 'Close this panel' }),
    open: async (frame): Promise<void> => {
      await frame.getByRole('link', { name: 'Change full name' }).click()
    },
  },
  {
    address: '/atlas/patterns/check-answers?variant=check-answers--review-page',
    isOpenOnArrival: false,
    label: 'the check answers panel’s last line',
    parts: (frame) =>
      frame
        .getByRole('region', {
          name: 'Where Change leads: full name',
          exact: true,
        })
        .locator('p'),
    open: async (frame): Promise<void> => {
      await frame.getByRole('link', { name: 'Change full name' }).click()
    },
  },
  {
    address:
      '/atlas/patterns/cookie-consent-banner?variant=cookie-consent-banner--bottom-bar-manage',
    isOpenOnArrival: true,
    label: 'the bottom bar’s "Manage cookies"',
    parts: (frame) =>
      frame.getByRole('button', { name: 'Manage cookies', exact: true }),
  },
  {
    address:
      '/atlas/patterns/cookie-consent-banner?variant=cookie-consent-banner--three-column-bar',
    isOpenOnArrival: true,
    label: 'the three-column bar’s "More options"',
    parts: (frame) =>
      frame.getByRole('button', { name: 'More options', exact: true }),
  },
  {
    address:
      '/atlas/patterns/cookie-consent-banner?variant=cookie-consent-banner--three-button-card',
    isOpenOnArrival: true,
    label: 'the three-button card’s "Accept all"',
    parts: (frame) =>
      frame.getByRole('button', { name: 'Accept all', exact: true }),
  },
  {
    address:
      '/atlas/patterns/cookie-consent-banner?variant=cookie-consent-banner--corner-accept-reject',
    isOpenOnArrival: true,
    label: 'the corner card’s "Reject"',
    parts: (frame) =>
      frame.getByRole('button', { name: 'Reject', exact: true }),
  },
  {
    address:
      '/atlas/patterns/cookie-consent-banner?variant=cookie-consent-banner--corner-switch-panel',
    isOpenOnArrival: true,
    label: 'the corner panel’s "Accept all"',
    parts: (frame) =>
      frame.getByRole('button', { name: 'Accept all', exact: true }),
  },
  {
    address:
      '/atlas/patterns/cookie-consent-banner?variant=cookie-consent-banner--illustrated-three-choice',
    isOpenOnArrival: true,
    label: 'the illustrated card’s "Customise settings"',
    parts: (frame) =>
      frame.getByRole('button', { name: 'Customise settings', exact: true }),
  },
  {
    address:
      '/atlas/patterns/cookie-consent-banner?variant=cookie-consent-banner--ok-only-notice',
    isOpenOnArrival: true,
    label: 'the OK notice’s policy link',
    parts: (frame) =>
      frame.getByRole('link', { name: /^Read the cookie policy/u }),
  },
  {
    address:
      '/atlas/patterns/cookie-consent-banner?variant=cookie-consent-banner--modal-decline-accept',
    isOpenOnArrival: true,
    label: 'the cookie modal’s "Accept"',
    parts: (frame) =>
      frame.getByRole('button', { name: 'Accept', exact: true }),
  },
  {
    address:
      '/atlas/patterns/cookie-consent-banner?variant=cookie-consent-banner--preference-dialog',
    isOpenOnArrival: true,
    label: 'the dialog of choices’ "Save choices"',
    parts: (frame) =>
      frame.getByRole('button', { name: 'Save choices', exact: true }),
  },
  {
    address: '/atlas/components/bottom-sheet?variant=bottom-sheet--standard',
    isOpenOnArrival: true,
    label: 'the open bottom sheet’s last row, Parking',
    parts: (frame) => frame.getByText('Parking', { exact: true }),
  },
  {
    address: '/atlas/components/hud-panel?variant=hud-panel--settings-card',
    isOpenOnArrival: false,
    label: 'every row of the HUD settings card in the window',
    parts: (frame) =>
      frame
        .getByRole('group', { name: 'Settings card', exact: true })
        .locator('.row'),
    open: async (frame): Promise<void> => {
      await frame
        .getByRole('button', { name: 'Settings', exact: true })
        .first()
        .click()
    },
  },
  {
    address: '/atlas/components/hud-panel?variant=hud-panel--settings-menu',
    isOpenOnArrival: false,
    label: 'every row of the HUD settings menu in the window',
    parts: (frame) =>
      frame
        .getByRole('group', { name: 'Settings menu', exact: true })
        .locator('.row'),
    open: async (frame): Promise<void> => {
      await frame
        .getByRole('button', { name: 'Settings', exact: true })
        .first()
        .click()
    },
  },
  {
    address: '/atlas/components/hud-panel?variant=hud-panel--settings-panel',
    isOpenOnArrival: false,
    label: 'every row of the HUD settings panel in the window',
    parts: (frame) =>
      frame
        .getByRole('group', { name: 'Settings panel', exact: true })
        .locator('.row'),
    open: async (frame): Promise<void> => {
      await frame
        .getByRole('button', { name: 'Settings', exact: true })
        .first()
        .click()
    },
  },
  {
    address:
      '/atlas/components/bulk-action-bar?variant=bulk-action-bar--inspector',
    isOpenOnArrival: true,
    label: 'the inspector’s last line',
    parts: (frame) =>
      frame
        .getByRole('region', { name: 'Selection', exact: true })
        .getByText(/^Select a pack to see/u),
  },
  {
    address:
      '/atlas/components/choice-cards?variant=choice-cards--billing-period-bar',
    isOpenOnArrival: true,
    label: 'the billing bar’s last line',
    parts: (frame) => frame.getByText(/^Renews each year/u),
  },
  {
    address:
      '/atlas/components/confirmation-dialog?variant=confirmation-dialog--name-and-phrase',
    isOpenOnArrival: true,
    label: 'the confirmation dialog’s "Delete project"',
    parts: (frame) =>
      frame.getByRole('button', { name: 'Delete project', exact: true }),
  },
  {
    address:
      '/atlas/patterns/express-checkout?variant=express-checkout--wallet-first-payment-modal',
    isOpenOnArrival: true,
    label: 'the payment modal’s last line',
    parts: (frame) => frame.getByText(/^Payment is handled by/u),
  },
  {
    address:
      '/atlas/layout/fixed-positioning?variant=fixed-positioning--viewport',
    isOpenOnArrival: true,
    label: 'the fixed bar’s "Back to top"',
    parts: (frame) =>
      frame.getByRole('link', { name: 'Back to top', exact: true }),
  },
  {
    address:
      '/atlas/components/floating-toolbar?variant=floating-toolbar--folding-pill',
    isOpenOnArrival: true,
    label: 'the floating toolbar’s "Undo"',
    parts: (frame) => frame.getByRole('button', { name: 'Undo', exact: true }),
  },
  {
    address:
      '/atlas/layout/holy-grail-layout?variant=holy-grail-layout--docs-three-column',
    isOpenOnArrival: true,
    label: 'the docs page’s "Ask the guide"',
    parts: (frame) =>
      frame.getByRole('button', { name: 'Ask the guide', exact: true }),
  },
  {
    address:
      '/atlas/components/keyboard-shortcuts-dialog?variant=keyboard-shortcuts-dialog--two-column-keycaps',
    isOpenOnArrival: true,
    label: 'the shortcuts dialog’s last row',
    parts: (frame) => frame.getByText(/^Show the shortcuts/u),
  },
  {
    address: '/atlas/pages/landing-page?variant=landing-page--phone',
    isOpenOnArrival: true,
    label: 'the phone landing page’s docked "Start free"',
    parts: (frame) =>
      frame
        .locator('.dock')
        .getByRole('link', { name: 'Start free', exact: true }),
  },
  {
    // The Edit menu arrives closed, so that it covers none of its own key (#525): the reader opens it from Edit
    address: '/atlas/components/menu?variant=menu--edit',
    isOpenOnArrival: false,
    label: 'the open menu’s "Text size"',
    parts: (frame) =>
      frame.getByRole('menuitem', { name: 'Text size', exact: true }),
    open: async (frame): Promise<void> => {
      await frame.getByRole('button', { name: 'Edit', exact: true }).click()
    },
  },
  {
    address:
      '/atlas/components/scheduler?variant=scheduler--week-grid-with-suggestion',
    isOpenOnArrival: true,
    label: 'the suggestion’s "No"',
    parts: (frame) => frame.getByRole('button', { name: 'No', exact: true }),
  },
  {
    address:
      '/atlas/components/status-bar?variant=status-bar--engine-and-resource-status-bar',
    isOpenOnArrival: true,
    label: 'the status bar’s version',
    parts: (frame) => frame.getByText('v2.8.1', { exact: true }),
  },
  {
    address:
      '/atlas/components/virtual-keyboard?variant=virtual-keyboard--contact-card',
    isOpenOnArrival: true,
    label: 'every key of the on-screen keyboard',
    parts: (frame) =>
      frame
        .getByRole('region', { name: 'On-screen keyboard', exact: true })
        .getByRole('button'),
    // Entering moves the focus off the field, which lowers the keyboard: a press on the field raises it again
    open: async (frame): Promise<void> => {
      await frame.getByRole('textbox').first().click()
    },
  },
]

/** How many frames the page draws while a test watches the fade: the stage decides in the task after a change. */
const FRAMES_TO_WATCH = 12

/**
 * Watches the parts of the running specimen for a number of the page's frames, and says whether the view's fade, or its
 * words, lay over one of them at any of those frames: each part's box as the page draws it (the frame scaled or not)
 * against the fade's lowest 64px while its opacity is above 0, and against the words while they show.
 *
 * It counts the frames the page draws, not the wall's clock, so a stalled runner draws the same frames later.
 *
 * @param parts - The parts, in the stage's frame: there must be one at least.
 * @returns Whether the fade or its words lay over a part at one frame or more.
 */
async function liesUnderTheFade(parts: Locator): Promise<boolean> {
  await expect(parts.first()).toBeAttached()
  return parts.evaluateAll(async (elements, framesToWatch) => {
    const host = window.frameElement
    const view = host?.closest('.stage-view') ?? null
    const hint = view?.querySelector('.stage-more') ?? null
    // Parts outside the stage's frame have no fade over them
    if (host === null || view === null || hint === null) {
      return false
    }
    const overlaps = (
      box: { top: number; bottom: number; left: number; right: number },
      other: { top: number; bottom: number; left: number; right: number },
    ): boolean =>
      box.top < other.bottom &&
      box.bottom > other.top &&
      box.left < other.right &&
      box.right > other.left
    // What the window shows of a part: its box cut by each box around it that clips (a card that scrolls inside itself)
    const shownBoxOf = (
      element: Element,
    ): { top: number; bottom: number; left: number; right: number } => {
      const box = element.getBoundingClientRect()
      const own = {
        top: box.top,
        bottom: box.bottom,
        left: box.left,
        right: box.right,
      }
      // Each box around the part, up to the frame's root
      for (
        let around = element.parentElement;
        around !== null && around !== document.documentElement;
        around = around.parentElement
      ) {
        // A box that clips what it holds hides what lies past its edges
        if (
          /hidden|clip|auto|scroll/u.test(getComputedStyle(around).overflowY)
        ) {
          const edge = around.getBoundingClientRect()
          own.top = Math.max(own.top, edge.top)
          own.bottom = Math.min(own.bottom, edge.bottom)
        }
      }
      return own
    }
    const isUnderAtThisFrame = (element: Element): boolean => {
      const frameBox = host.getBoundingClientRect()
      const scale = frameBox.height / window.innerHeight
      const own = shownBoxOf(element)
      // A part clipped away is under no fade
      if (own.bottom <= own.top) {
        return false
      }
      const drawn = {
        top: frameBox.top + own.top * scale,
        bottom: frameBox.top + own.bottom * scale,
        left: frameBox.left + own.left * scale,
        right: frameBox.left + own.right * scale,
      }
      const viewBox = view.getBoundingClientRect()
      const fade = window.parent.getComputedStyle(view, '::after')
      const fadeBox = {
        top: viewBox.bottom - Number.parseFloat(fade.height),
        bottom: viewBox.bottom,
        left: viewBox.left,
        right: viewBox.right,
      }
      const isFadeDrawn =
        Number.parseFloat(fade.opacity) > 0 && fade.visibility !== 'hidden'
      const words = window.parent.getComputedStyle(hint)
      const areWordsDrawn =
        Number.parseFloat(words.opacity) > 0 && words.visibility !== 'hidden'
      return (
        (isFadeDrawn && overlaps(drawn, fadeBox)) ||
        (areWordsDrawn && overlaps(drawn, hint.getBoundingClientRect()))
      )
    }
    let wasUnder = elements.some(isUnderAtThisFrame)
    // Each frame the page draws, while the stage may still be deciding
    for (let frame = 0; frame < framesToWatch; frame += 1) {
      await new Promise((resolve) => {
        window.parent.requestAnimationFrame(resolve)
      })
      wasUnder ||= elements.some(isUnderAtThisFrame)
    }
    return wasUnder
  }, FRAMES_TO_WATCH)
}

/**
 * Scrolls the running specimen half way down what it scrolls: its document where that is taller than its window, else
 * an app screen's `main`, as a reader's wheel or finger inside it does, which the wheel's own event starts.
 *
 * A reader's scroll always comes after the input that makes it, and a page may tell the two apart: for a moment after a
 * key or a script hands a docked notice's control the focus, the cookie notices put back each scroll that no input made,
 * which is the browser's own reveal of the control ({@link holdPageOnDockedFocus}, #724), and let go at the reader's wheel.
 * In Firefox under `isMobile` no `pointerdown` follows a press of "Operate the specimen", so the notice took its focus
 * for a key's, put this scroll back, and the fade stood over its buttons for the frame between (#853).
 *
 * @param frame - The stage's frame.
 */
async function scrollTheSpecimenHalfWay(frame: FrameLocator): Promise<void> {
  await frame.locator('body').evaluate(() => {
    const root = document.documentElement
    const main = document.querySelector('main')
    const scroller =
      root.scrollHeight > root.clientHeight + 1 || main === null ? root : main
    const halfWay = (scroller.scrollHeight - scroller.clientHeight) / 2
    scroller.dispatchEvent(
      new WheelEvent('wheel', {
        bubbles: true,
        cancelable: true,
        deltaY: halfWay - scroller.scrollTop,
      }),
    )
    scroller.scrollTop = halfWay
  })
}

// Each screen the stage is read at, a describe of its own so that the width that fails names itself
for (const screen of SCREENS) {
  test.describe(`a layer pinned to the window’s foot, on ${screen.name}`, () => {
    test.use({
      viewport: { width: screen.width, height: screen.height },
      hasTouch: screen.isPhone,
      isMobile: screen.isPhone,
    })

    // Each pinned layer, a test of its own so that the layer that fails names itself
    for (const layer of PINNED_LAYERS) {
      test(`at ${String(screen.width)} px ${layer.label} stands clear of the stage’s fade and its words on arrival, once the reader is in, with the layer open and with the page scrolled`, async ({
        page,
      }) => {
        // Arrange
        await openStage(page, layer.address)
        const frame = page.frameLocator('iframe.stage-frame')
        const view = page.locator('.stage-view')
        const looks: Record<string, boolean> = {}

        // Act
        // A layer that is shut on arrival has nothing to read until it is open
        if (layer.isOpenOnArrival) {
          looks.onArrival = await liesUnderTheFade(layer.parts(frame))
        }
        await page.getByRole('button', { name: WAY_IN }).click()
        await expect(view).toHaveAttribute('data-entered', '')
        await layer.open?.(frame)
        looks.inside = await liesUnderTheFade(layer.parts(frame))
        await scrollTheSpecimenHalfWay(frame)
        looks.scrolled = await liesUnderTheFade(layer.parts(frame))

        // Assert
        expect(looks).toEqual({
          ...(layer.isOpenOnArrival ? { onArrival: false } : {}),
          inside: false,
          scrolled: false,
        })
      })
    }
  })
}

/** The HUD's surfaces that scroll inside themselves in a phone's stage and leave the window's foot to the specimen. */
const HUD_SURFACES_IN_A_PHONE_STAGE = ['card', 'menu'] as const

test.describe('the HUD settings surfaces on a phone', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })

  // Each surface, a test of its own so that the surface that fails names itself
  for (const surface of HUD_SURFACES_IN_A_PHONE_STAGE) {
    // protects=the stage draws its foot fade over a specimen that goes on below while the HUD settings surface is open
    // and ends well above the fade (#840); fails_when=the rows the surface's own scroll hides, whose boxes still lie in the
    // window's lowest band, count as a pinned layer under the fade; no_claim=a row the surface shows in the band
    test(`with the HUD settings ${surface} open in the stage the foot fade is drawn, since the rows its own scroll hides are not under it`, async ({
      page,
    }) => {
      // Arrange
      await openStage(
        page,
        `/atlas/components/hud-panel?variant=hud-panel--settings-${surface}`,
      )
      const view = page.locator('.stage-view')
      const frame = page.frameLocator('iframe.stage-frame')
      await page.getByRole('button', { name: WAY_IN }).click()
      await expect(view).toHaveAttribute('data-entered', '')

      // Act
      await frame
        .getByRole('button', { name: 'Settings', exact: true })
        .first()
        .tap()
      await expect(frame.locator(`#settings-${surface}`)).toBeVisible()

      // Assert
      await expect
        .poll(async () =>
          view.evaluate((element) =>
            Number.parseFloat(getComputedStyle(element, '::after').opacity),
          ),
        )
        .toBeGreaterThan(0)
    })
  }
})
