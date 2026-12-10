import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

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
