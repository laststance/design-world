import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { unfinishedAnimationsOf } from './animation-end.ts'
import { axeResultsOf } from './axe-results.ts'
import { PHONE_STAGE_WIDTH_PX, STAGE_FRAME_WIDTHS_PX } from './stage-frames.ts'
import { pressTab } from './tab-key.ts'
import { filmOfTransitionsWhile } from './transition-film.ts'

/** The five layouts of the entry, by the slug that follows `menu-bar-extra--`. */
const LAYOUTS = [
  'icon-ring',
  'leading-chip',
  'notch-island',
  'overflow-fold',
  'stop-pill',
] as const

/** A layout's slug. */
type Layout = (typeof LAYOUTS)[number]

/** The words of the four phases on the desk's switch, in the order the switch lists them. */
const PHASE_WORDS = ['Playing', 'Waiting for you', 'Stopped', 'Idle'] as const

/** One phase of the macro. */
type PhaseWords = (typeof PHASE_WORDS)[number]

/**
 * The live screen with the menu bar along its top. The key under it draws the same parts in pictures (a ring, a pill, a fan),
 * so a test of what the live bar does reads the live screen alone.
 */
const LIVE_SCREEN =
  'section[aria-label="A screen with a menu bar along its top"]'

/** What one frame of a sample holds for one element: how it was drawn. */
interface FrameLook {
  readonly visibility: string
  readonly opacity: number
}

/**
 * Opens one layout on its own page and waits until its island has run.
 *
 * @param page - The page.
 * @param layout - The layout's slug.
 */
async function openLayout(page: Page, layout: Layout): Promise<void> {
  await page.goto(`/specimens/menu-bar-extra--${layout}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Puts the macro in a phase with the desk's switch.
 *
 * @param page - The page.
 * @param phase - The phase's words.
 */
async function putInPhase(page: Page, phase: PhaseWords): Promise<void> {
  await page.getByRole('radio', { name: phase, exact: true }).check()
  await expect(stateLine(page)).toHaveText(`Macro state: ${phase}`)
}

/**
 * Finds the line under the desk that says the macro's phase in words.
 *
 * @param page - The page.
 * @returns The line.
 */
function stateLine(page: Page): Locator {
  return page.getByText(/^Macro state: /u)
}

/**
 * Finds the menu bar of the desk: the strip along the top of the made-up screen.
 *
 * @param page - The page.
 * @returns The bar.
 */
function menuBar(page: Page): Locator {
  // The bar is found by its attributes: a role with a name makes Playwright read the reflected ARIA properties of the
  // page's other sections, which crashes Firefox's content process (Mozilla bug 2090055)
  return page
    .locator('section[aria-label="A screen with a menu bar along its top"]')
    .locator('> div')
    .first()
}

/** Where a control stands, as the page draws it, and how large. */
interface Placed {
  readonly name: string
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

/**
 * Reads every control of the menu bar that is on screen: its name, where it stands and its size.
 *
 * @param page - The page.
 * @returns The controls in the order of the page.
 */
async function placedControls(page: Page): Promise<Placed[]> {
  // The buttons are found by their tag: a role query on them, read together with the page's own world, crashes Firefox
  return menuBar(page)
    .locator('button')
    .evaluateAll((buttons) =>
      buttons.flatMap((button) => {
        const box = button.getBoundingClientRect()
        // A control that is not drawn (a closed popup's, which is hidden) is not one the reader can reach
        if (getComputedStyle(button).visibility === 'hidden') {
          return []
        }
        return [
          {
            name: button.getAttribute('aria-label') ?? button.textContent ?? '',
            x: Math.round(box.x * 10) / 10,
            y: Math.round(box.y * 10) / 10,
            width: Math.round(box.width * 10) / 10,
            height: Math.round(box.height * 10) / 10,
          },
        ]
      }),
    )
}

/**
 * Says where the controls stand that a phase must not move: the three panel buttons and the stop slot, which is the last
 * control of the row (the disc of the chip, the pill of the stop pill).
 *
 * @param controls - The controls of the bar, in the order of the page.
 * @returns For each of the four, its left and top edge as "x,y" to a tenth of a pixel.
 */
function standOf(controls: readonly Placed[]): Record<string, string> {
  const stand: Record<string, string> = {}
  // Each control that a phase must not move
  for (const control of controls) {
    // The panel buttons are named; the stop slot is taken by its place
    if (/^(Steps|Log|Settings) panel$/u.test(control.name)) {
      stand[control.name] = `${String(control.x)},${String(control.y)}`
    }
  }
  const stopSlot = controls.at(-1)
  stand['stop slot'] = `${String(stopSlot?.x)},${String(stopSlot?.y)}`
  return stand
}

/**
 * Runs axe on the page as it stands and says what it finds, one line for each violated rule.
 *
 * @param page - The page, in the state to check.
 * @param state - The name of the state, which every line starts with.
 * @returns `<state>: <rule id>, <how many elements>` for each violation; none when axe finds nothing.
 */
async function violationsIn(page: Page, state: string): Promise<string[]> {
  // The transitions that the last change started end first: a layer that is part way through a fade is a colour axe would judge
  await page.evaluate(async () => {
    // Two frames first, so that a transition that the change has to start is running when the animations are asked for
    await new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(resolve)
      })
    })
    await Promise.allSettled(
      document
        .getAnimations()
        .filter((animation) => animation instanceof CSSTransition)
        .map(async (animation) => animation.finished),
    )
  })
  const results = await axeResultsOf(page)
  return results.violations.map(
    (violation) =>
      `${state}: ${violation.id} (${String(violation.nodes.length)} elements)`,
  )
}

/**
 * Looks at the elements a selector names at every picture of the film of their transitions, while the test does something.
 *
 * The film is read from the transitions' own timeline ({@link filmOfTransitionsWhile}), not from the frames the machine
 * drew: a loaded machine stalls for a few hundred milliseconds right after the first frame of a fade, and a film of the
 * frames it drew then holds one picture of a fade that has four.
 *
 * @param page - The page.
 * @param selector - The elements to look at.
 * @param action - What the test does while the page is looked at.
 * @returns For each picture, how each element was drawn: its `visibility` and its opacity.
 */
async function framesWhile(
  page: Page,
  selector: string,
  action: () => Promise<void>,
): Promise<FrameLook[][]> {
  return filmOfTransitionsWhile(page, selector, action)
}

/**
 * Picks one element's frames out of a sample of several elements.
 *
 * @param frames - The frames of a sample.
 * @param index - Which of the sampled elements, in the order of the page.
 * @returns How that element was drawn on each frame in which the page held it.
 */
function framesOf(frames: readonly FrameLook[][], index: number): FrameLook[] {
  return frames.flatMap((frame) => {
    const look = frame[index]
    return look === undefined ? [] : [look]
  })
}

/**
 * Tells whether two sampled elements were both part way through a fade on one frame, which is what a cross-fade is.
 *
 * @param frame - One frame of a sample of two elements.
 * @returns Whether both had an opacity strictly between 0 and 1.
 */
function isCrossFading(frame: readonly FrameLook[]): boolean {
  return (
    frame.length === 2 &&
    frame.every((look) => look.opacity > 0 && look.opacity < 1)
  )
}

/**
 * Lists the opacities, strictly between 0 and 1, that an element was drawn with across the frames of a sample.
 *
 * @param frames - The frames of one element.
 * @returns The distinct in-between opacities, to two decimals.
 */
function inBetweenOpacities(frames: readonly FrameLook[]): number[] {
  return [
    ...new Set(
      frames
        .map((frame) => Math.round(frame.opacity * 100) / 100)
        .filter((opacity) => opacity > 0 && opacity < 1),
    ),
  ]
}

// The layouts at the two widths of a phone: the window of a 390 px phone and the 342 px window of the stage there
for (const width of [390, PHONE_STAGE_WIDTH_PX]) {
  test.describe(`in a window ${String(width)} px wide, with a touch screen`, () => {
    test.use({
      viewport: { width, height: 844 },
      hasTouch: true,
      isMobile: true,
    })

    // Each layout has the same checks at this width
    for (const layout of LAYOUTS) {
      test(`the ${layout} bar keeps every control on one row, 44 by 44 px at least, in every phase at ${String(width)} px`, async ({
        page,
      }) => {
        // Arrange
        await openLayout(page, layout)
        const rowsByPhase: number[] = []
        const smallControls: string[] = []

        // Act
        for (const phase of PHASE_WORDS) {
          await putInPhase(page, phase)
          const controls = await placedControls(page)
          rowsByPhase.push(new Set(controls.map((control) => control.y)).size)
          smallControls.push(
            ...controls
              .filter((control) => control.width < 44 || control.height < 44)
              .map((control) => `${phase}: ${control.name}`),
          )
        }
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        )

        // Assert
        expect(rowsByPhase).toEqual([1, 1, 1, 1])
        expect(smallControls).toEqual([])
        expect(overflow).toBeLessThanOrEqual(0)
      })

      test(`the ${layout} bar keeps its status line on screen, on one line that ends in an ellipsis, at ${String(width)} px`, async ({
        page,
      }) => {
        // Arrange
        await openLayout(page, layout)
        await putInPhase(page, 'Waiting for you')
        const statusLine = menuBar(page).locator('p.truncate')

        // Act
        const look = await statusLine.evaluate((line) => {
          const style = getComputedStyle(line)
          return {
            overflow: style.textOverflow,
            lines: Math.round(
              line.getBoundingClientRect().height /
                Number.parseFloat(style.lineHeight),
            ),
          }
        })

        // Assert
        await expect(statusLine).toBeVisible()
        await expect(statusLine).toContainText('Step 3 of 8')
        expect(look).toEqual({ overflow: 'ellipsis', lines: 1 })
      })
    }
  })
}

// The leading chip and the stop pill, at every width of the entry
for (const width of [390, PHONE_STAGE_WIDTH_PX, 768, 1280]) {
  test(`the leading chip holds "Waiting for you" on one line in a chip of one width in every phase, at ${String(width)} px`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await openLayout(page, 'leading-chip')
    const chip = menuBar(page).locator('span.rounded-full.bg-slate-950')
    const widths: number[] = []
    const lines: number[] = []

    // Act
    for (const phase of PHASE_WORDS) {
      await putInPhase(page, phase)
      widths.push(Math.round((await chip.boundingBox())?.width ?? 0))
      lines.push(
        await chip.evaluate((element) => {
          const words = element.lastElementChild
          // The words are the chip's last part
          if (words === null) {
            return 0
          }
          const range = document.createRange()
          range.selectNodeContents(words)
          return new Set(
            Array.from(range.getClientRects()).map((rect) =>
              Math.round(rect.top),
            ),
          ).size
        }),
      )
    }
    await putInPhase(page, 'Waiting for you')
    const isWordCut = await chip.evaluate((element) => {
      const words = element.lastElementChild
      return words !== null && words.scrollWidth > words.clientWidth
    })

    // Assert
    expect(widths).toEqual([160, 160, 160, 160])
    expect(lines).toEqual([1, 1, 1, 1])
    expect(isWordCut).toBe(false)
  })
}

// The two layouts that promise that nothing moves, at every width of the entry
for (const layout of ['leading-chip', 'stop-pill'] as const) {
  // Each width of the entry
  for (const width of [390, PHONE_STAGE_WIDTH_PX, 768, 1280]) {
    test(`the ${layout} bar keeps Steps, Log, Settings and the stop slot where they were when the macro goes from Playing to Waiting for you, at ${String(width)} px`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height: 900 })
      await openLayout(page, layout)

      // Act
      const playing = await placedControls(page)
      await putInPhase(page, 'Waiting for you')
      const waiting = await placedControls(page)

      // Assert
      expect(standOf(waiting)).toEqual(standOf(playing))
    })
  }
}

test.describe('with a mouse, on a laptop', () => {
  test.use({
    viewport: { width: 1280, height: 800 },
    hasTouch: false,
    isMobile: false,
  })

  test('the notch island panel fades in from 95 % of its size on a hover and fades out when the pointer leaves, and is still in the page one frame after it goes', async ({
    page,
  }) => {
    // Arrange
    await openLayout(page, 'notch-island')
    const trigger = page.getByRole('button', { name: /Open the controls/u })
    const box = await trigger.boundingBox()
    await page.mouse.move(5, 400)

    // Act
    const entering = await framesWhile(page, '#island-panel', async () => {
      await page.mouse.move((box?.x ?? 0) + 20, (box?.y ?? 0) + 20)
    })
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await page.waitForTimeout(300)
    const leaving = await framesWhile(page, '#island-panel', async () => {
      await page.mouse.move(5, 400)
    })
    await page.waitForTimeout(300)

    // Assert
    expect(
      inBetweenOpacities(framesOf(entering, 0)).length,
    ).toBeGreaterThanOrEqual(2)
    expect(
      inBetweenOpacities(framesOf(leaving, 0)).length,
    ).toBeGreaterThanOrEqual(2)
    // One frame after the pointer left the panel is still drawn, faded
    const firstFrameOfLeaving = leaving.find((frame) => frame[0]?.opacity !== 1)
    expect(firstFrameOfLeaving?.[0]?.visibility).toBe('visible')
    await expect(page.locator('#island-panel')).toBeHidden()
  })

  test('the overflow fan fades in and out as the notch island panel does, and is still in the page one frame after it folds', async ({
    page,
  }) => {
    // Arrange
    await openLayout(page, 'overflow-fold')
    const trigger = page.getByRole('button', { name: /More controls/u })
    const box = await trigger.boundingBox()
    await page.mouse.move(5, 400)

    // Act
    const entering = await framesWhile(page, '#fold-panels', async () => {
      await page.mouse.move((box?.x ?? 0) + 20, (box?.y ?? 0) + 20)
    })
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    await page.waitForTimeout(300)
    const leaving = await framesWhile(page, '#fold-panels', async () => {
      await page.mouse.move(5, 400)
    })
    await page.waitForTimeout(300)

    // Assert
    expect(
      inBetweenOpacities(framesOf(entering, 0)).length,
    ).toBeGreaterThanOrEqual(2)
    expect(
      inBetweenOpacities(framesOf(leaving, 0)).length,
    ).toBeGreaterThanOrEqual(2)
    const firstFrameOfLeaving = leaving.find((frame) => frame[0]?.opacity !== 1)
    expect(firstFrameOfLeaving?.[0]?.visibility).toBe('visible')
    await expect(page.locator('#fold-panels')).toBeHidden()
  })

  test('the stop name of the leading chip fades in under the focus and fades out when the focus leaves', async ({
    page,
  }) => {
    // Arrange
    await openLayout(page, 'leading-chip')
    const stop = page.getByRole('button', { name: 'Stop the macro' })

    // Act
    const entering = await framesWhile(page, '#stop-name', async () => {
      await page.keyboard.press('Tab')
      await stop.focus()
    })
    await page.waitForTimeout(200)
    const leaving = await framesWhile(page, '#stop-name', async () => {
      await stop.blur()
    })

    // Assert
    expect(
      inBetweenOpacities(framesOf(entering, 0)).length,
    ).toBeGreaterThanOrEqual(2)
    expect(
      inBetweenOpacities(framesOf(leaving, 0)).length,
    ).toBeGreaterThanOrEqual(2)
  })

  test('the icon ring cross-fades its old drawing into the new one when the macro goes from Playing to Waiting for you, with both in view for part of the change', async ({
    page,
  }) => {
    // Arrange
    await openLayout(page, 'icon-ring')

    // Act
    const frames = await framesWhile(
      page,
      `${LIVE_SCREEN} [data-fade-layer="stop"], ${LIVE_SCREEN} [data-fade-layer="pause"]`,
      async () => {
        await page.getByRole('radio', { name: 'Waiting for you' }).check()
      },
    )

    // Assert
    expect(frames.filter(isCrossFading).length).toBeGreaterThanOrEqual(2)
    const lastFrame = frames.at(-1)
    expect(lastFrame?.map((look) => look.opacity)).toEqual([0, 1])
  })

  test('the leading chip and the stop pill cross-fade their mark and their words when the macro changes phase', async ({
    page,
  }) => {
    // Arrange
    await openLayout(page, 'leading-chip')

    // Act
    const chipFrames = await framesWhile(
      page,
      `${LIVE_SCREEN} [data-fade-layer="playing"], ${LIVE_SCREEN} [data-fade-layer="waiting"]`,
      async () => {
        await page.getByRole('radio', { name: 'Waiting for you' }).check()
      },
    )
    await openLayout(page, 'stop-pill')
    const pillFrames = await framesWhile(
      page,
      `${LIVE_SCREEN} [data-fade-layer="playing"], ${LIVE_SCREEN} [data-fade-layer="waiting"]`,
      async () => {
        await page.getByRole('radio', { name: 'Waiting for you' }).check()
      },
    )

    // Assert
    for (const frames of [chipFrames, pillFrames]) {
      expect(frames.filter(isCrossFading).length).toBeGreaterThanOrEqual(2)
    }
  })

  // Each layout gets the same test with a mouse and a keyboard
  for (const layout of LAYOUTS) {
    test(`the ${layout} layout answers the stop with a click, with Enter and with Space`, async ({
      page,
    }) => {
      // Arrange
      await openLayout(page, layout)
      const stop = page.getByRole('button', { name: /Stop the macro/u }).first()
      const state = stateLine(page)

      // Act
      await stop.click()
      const afterClick = await state.textContent()
      await putInPhase(page, 'Playing')
      await stop.focus()
      await page.keyboard.press('Enter')
      const afterEnter = await state.textContent()
      await putInPhase(page, 'Playing')
      await stop.focus()
      await page.keyboard.press('Space')
      const afterSpace = await state.textContent()

      // Assert
      expect([afterClick, afterEnter, afterSpace]).toEqual([
        'Macro state: Stopped',
        'Macro state: Stopped',
        'Macro state: Stopped',
      ])
    })
  }

  test('Escape closes an open notch island or overflow fan right after a mouse press on its opener, even when focus never moved onto the button', async ({
    page,
  }) => {
    // Arrange
    await openLayout(page, 'notch-island')
    const islandTrigger = page.getByRole('button', {
      name: /Open the controls/u,
    })

    // Act
    await islandTrigger.click()
    await expect(page.locator('#island-panel')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('#island-panel')).toBeHidden()
    const islandFocused = await islandTrigger.evaluate(
      (button) => button === document.activeElement,
    )

    await openLayout(page, 'overflow-fold')
    const foldTrigger = page.getByRole('button', { name: /More controls/u })
    await foldTrigger.click()
    await expect(page.locator('#fold-panels')).toBeVisible()
    await page.keyboard.press('Escape')

    // Assert
    expect(islandFocused).toBe(true)
    await expect(page.locator('#fold-panels')).toBeHidden()
    await expect(foldTrigger).toBeFocused()
  })

  test('the notch island opens on Enter, closes on Escape with the focus back on the capsule, and the panel is out of the page at once under reduced motion', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openLayout(page, 'notch-island')
    const trigger = page.getByRole('button', { name: /Open the controls/u })
    await trigger.focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('#island-panel')).toBeVisible()

    // Act
    const leaving = await framesWhile(page, '#island-panel', async () => {
      await page.keyboard.press('Escape')
    })

    // Assert
    await expect(trigger).toBeFocused()
    expect(leaving.at(-1)?.[0]?.visibility).toBe('hidden')
    expect(inBetweenOpacities(framesOf(leaving, 0))).toEqual([])
  })

  test('under reduced motion the overflow fan, the stop name and the ring show and go with nothing in between', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openLayout(page, 'overflow-fold')
    const trigger = page.getByRole('button', { name: /More controls/u })
    const box = await trigger.boundingBox()
    await page.mouse.move(5, 400)

    // Act
    const entering = await framesWhile(page, '#fold-panels', async () => {
      await page.mouse.move((box?.x ?? 0) + 20, (box?.y ?? 0) + 20)
    })
    await expect(trigger).toHaveAttribute('aria-expanded', 'true')
    const leaving = await framesWhile(page, '#fold-panels', async () => {
      await page.mouse.move(5, 400)
    })
    await openLayout(page, 'icon-ring')
    const swap = await framesWhile(
      page,
      `${LIVE_SCREEN} [data-fade-layer="stop"], ${LIVE_SCREEN} [data-fade-layer="pause"]`,
      async () => {
        await page.getByRole('radio', { name: 'Waiting for you' }).check()
      },
    )

    // Assert
    expect(inBetweenOpacities(framesOf(entering, 0))).toEqual([])
    expect(inBetweenOpacities(framesOf(leaving, 0))).toEqual([])
    expect(leaving.at(-1)?.[0]?.visibility).toBe('hidden')
    expect(
      swap
        .flatMap((frame) => frame.map((look) => look.opacity))
        .filter((opacity) => opacity > 0 && opacity < 1),
    ).toEqual([])
  })
})

test.describe('with a finger, on a phone', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })

  // Each layout gets the same test with a finger
  for (const layout of LAYOUTS) {
    test(`a tap on the stop of the ${layout} layout stops the macro, and a tap on the clear control takes it to idle`, async ({
      page,
    }) => {
      // Arrange
      await openLayout(page, layout)

      // Act
      await page
        .getByRole('button', { name: /Stop the macro/u })
        .first()
        .tap()
      const afterStop = await stateLine(page).textContent()
      await page
        .getByRole('button', { name: /Clear (the )?stop/u })
        .first()
        .tap()
      const afterClear = await stateLine(page).textContent()

      // Assert
      expect(afterStop).toBe('Macro state: Stopped')
      expect(afterClear).toBe('Macro state: Idle')
    })
  }

  test('a tap on the island capsule opens its panel with the labelled controls, and a tap on Stop in it stops the macro', async ({
    page,
  }) => {
    // Arrange
    await openLayout(page, 'notch-island')
    const trigger = page.getByRole('button', { name: /Open the controls/u })

    // Act
    await trigger.tap()
    await expect(page.locator('#island-panel')).toBeVisible()
    // The panel grows in over 150 ms: the tap waits for the end of it, so that it lands on the button it aims at (#637)
    await settled(page)
    await page
      .locator('#island-panel')
      .getByRole('button', { name: 'Stop', exact: true })
      .tap()

    // Assert
    await expect(stateLine(page)).toHaveText('Macro state: Stopped')
  })

  test('a tap outside an open notch island or overflow fan closes it on a touch screen', async ({
    page,
  }) => {
    // Arrange
    await openLayout(page, 'notch-island')
    const islandTrigger = page.getByRole('button', {
      name: /Open the controls/u,
    })

    // Act
    await islandTrigger.tap()
    await expect(page.locator('#island-panel')).toBeVisible()
    await page.getByRole('heading', { name: 'Notch island', level: 1 }).tap()
    await expect(page.locator('#island-panel')).toBeHidden()
    const islandExpanded = await islandTrigger.getAttribute('aria-expanded')

    await openLayout(page, 'overflow-fold')
    const foldTrigger = page.getByRole('button', { name: /More controls/u })
    await foldTrigger.tap()
    await expect(page.locator('#fold-panels')).toBeVisible()
    await page.getByRole('heading', { name: 'Overflow fold', level: 1 }).tap()

    // Assert
    expect(islandExpanded).toBe('false')
    await expect(page.locator('#fold-panels')).toBeHidden()
    await expect(foldTrigger).toHaveAttribute('aria-expanded', 'false')
  })

  test('a tap on the more button fans the panel buttons out, and a tap on one of them opens its panel', async ({
    page,
  }) => {
    // Arrange
    await openLayout(page, 'overflow-fold')

    // Act
    await page.getByRole('button', { name: /More controls/u }).tap()
    await expect(page.locator('#fold-panels')).toBeVisible()
    // The fan grows in over 150 ms: the tap waits for the end of it, so that it lands on the button it aims at (#637)
    await settled(page)
    await page.getByRole('button', { name: 'Log panel' }).tap()

    // Assert
    await expect(page.getByText('Open panels: Log')).toBeVisible()
  })
})

// Each layout has the same axe sweep through its states
for (const layout of LAYOUTS) {
  test(`the ${layout} layout has no axe violation arrived, with a panel open${layout === 'notch-island' || layout === 'overflow-fold' ? ', with its flyout open' : ''}, waiting for the reader, stopped and idle`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openLayout(page, layout)
    const found: string[] = []

    // Act
    found.push(...(await violationsIn(page, 'arrived')))
    // The island and the fold keep their panel buttons in the flyout, which opens on a press of its own button
    if (layout === 'notch-island') {
      await page.getByRole('button', { name: /Open the controls/u }).click()
      await expect(page.locator('#island-panel')).toBeVisible()
      // The panel grows in from 95 % over 150 ms: a press aimed before it has ended can land beside its button (#637)
      await settled(page)
      const stepsInIsland = page
        .locator('#island-panel')
        .getByRole('button', { name: 'Steps', exact: true })
      await stepsInIsland.click()
      found.push(...(await violationsIn(page, 'island open, a panel open')))
      // A press does not give a button the focus in Safari, so the focus is put there before Escape is pressed
      await stepsInIsland.focus()
      await page.keyboard.press('Escape')
      await expect(page.locator('#island-panel')).toBeHidden()
    } else if (layout === 'overflow-fold') {
      await page.getByRole('button', { name: /More controls/u }).click()
      await expect(page.locator('#fold-panels')).toBeVisible()
      // The fan grows in from 95 % over 150 ms: a press aimed at its button before that has ended landed beside it on the
      // status line on a loaded runner, the pointer left the fold and the fan closed (#637)
      await settled(page)
      const stepsInFan = page.getByRole('button', { name: 'Steps panel' })
      await stepsInFan.click()
      found.push(...(await violationsIn(page, 'fan open, a panel open')))
      // A press does not give a button the focus in Safari, so the focus is put there before Escape is pressed
      await stepsInFan.focus()
      await page.keyboard.press('Escape')
      await expect(page.locator('#fold-panels')).toBeHidden()
    } else {
      await page.getByRole('button', { name: 'Steps panel' }).click()
      found.push(...(await violationsIn(page, 'a panel open')))
    }
    await putInPhase(page, 'Waiting for you')
    found.push(...(await violationsIn(page, 'waiting')))
    await putInPhase(page, 'Stopped')
    found.push(...(await violationsIn(page, 'stopped')))
    await putInPhase(page, 'Idle')
    found.push(...(await violationsIn(page, 'idle')))

    // Assert
    expect(found).toEqual([])
  })
}

/** The states each layout's key names, in the order it names them. */
const KEY_STATES: Readonly<Record<Layout, readonly string[]>> = {
  'icon-ring': ['Playing', 'Words open', 'Waiting for you', 'Stopped', 'Idle'],
  'leading-chip': [
    'Playing',
    'Waiting for you',
    'Stopped',
    'Idle',
    'Hover and focus',
    'Same width',
  ],
  'notch-island': [
    'Playing',
    'Waiting for you',
    'Stopped',
    'Idle',
    'Hover and focus',
  ],
  'overflow-fold': [
    'Folded',
    'Fanned out',
    'Playing',
    'Waiting for you',
    'Stopped',
    'Idle',
  ],
  'stop-pill': [
    'Playing',
    'Hover and focus',
    'Waiting for you',
    'Stopped',
    'Idle',
    'Same width',
  ],
}

/**
 * The widths the key is read at: the stage's window on a phone, a phone, the windows the stage gives a specimen in a
 * tablet's, a narrow laptop's and a laptop's window ({@link STAGE_FRAME_WIDTHS_PX}: 704, 680 and 1024px), a tablet and a
 * laptop, narrowest first.
 */
const KEY_WIDTHS_PX: readonly number[] = [
  PHONE_STAGE_WIDTH_PX,
  390,
  ...STAGE_FRAME_WIDTHS_PX,
  768,
  1280,
].toSorted((narrower, wider) => narrower - wider)

/**
 * Finds the items of a layout's key: the list items of the section named "States".
 *
 * @param page - The page.
 * @returns The items, in the order the page names them.
 */
function keyItemsOf(page: Page): Locator {
  return page.locator('section[aria-labelledby="states-heading"] > ul > li')
}

/**
 * Finds the sample of one state of the key: the picture over the state's name.
 *
 * @param page - The page.
 * @param name - The state's name.
 * @returns The picture of the state.
 */
function sampleOf(page: Page, name: string): Locator {
  return keyItemsOf(page)
    .filter({ has: page.getByRole('heading', { name, exact: true }) })
    .locator('> div')
    .first()
}

// The key of every layout, at every width it is read at
for (const layout of LAYOUTS) {
  // Each width the key is read at
  for (const width of KEY_WIDTHS_PX) {
    test(`the ${layout} key names ${String(KEY_STATES[layout].length)} states, each over a sample that holds in its column with every part of it inside, at ${String(width)} px`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height: 900 })
      await openLayout(page, layout)

      // Act
      const names = await keyItemsOf(page).locator('h3').allTextContents()
      const faults = await page.evaluate(() => {
        // Tells whether a part of a sample is drawn: it has a box, is not hidden and is not clear
        const isDrawn = (part: Element): boolean => {
          const style = getComputedStyle(part)
          return (
            part.getBoundingClientRect().width > 0 &&
            style.visibility !== 'hidden' &&
            Number(style.opacity) > 0
          )
        }
        // How far a part reaches past the sides of the state's column, in px
        const overhangOf = (part: Element, column: DOMRect): number => {
          const box = part.getBoundingClientRect()
          return Math.max(column.left - box.left, box.right - column.right)
        }
        // What one state of the key gets wrong: a sample wider than its column, or a drawn part that reaches past it
        const faultsOf = (item: Element): string[] => {
          const name = item.querySelector('h3')?.textContent ?? 'a state'
          const sample = item.children[0]
          const column = item.getBoundingClientRect()
          const spills =
            sample !== undefined && sample.scrollWidth > sample.clientWidth
              ? [`${name}: the sample is wider than its column`]
              : []
          const reaching = Array.from(sample?.querySelectorAll('*') ?? [])
            .filter((part) => isDrawn(part) && overhangOf(part, column) > 1)
            .map(
              (part) =>
                `${name}: ${part.localName} reaches ${String(Math.round(overhangOf(part, column)))}px past the column`,
            )
          return [...spills, ...reaching]
        }
        return Array.from(
          document.querySelectorAll(
            'section[aria-labelledby="states-heading"] > ul > li',
          ),
        ).flatMap(faultsOf)
      })

      // Assert
      expect(names).toEqual([...KEY_STATES[layout]])
      expect(faults).toEqual([])
    })
  }
}

test('the key of every layout draws no animation that never ends: a sample is held still', async ({
  page,
}) => {
  // Arrange
  const running: string[] = []

  // Act
  for (const layout of LAYOUTS) {
    await openLayout(page, layout)
    const count = await page.evaluate(
      () =>
        document
          .querySelector('section[aria-labelledby="states-heading"]')
          ?.getAnimations({ subtree: true }).length ?? -1,
    )
    running.push(`${layout}: ${String(count)}`)
  }

  // Assert
  expect(running).toEqual([
    'icon-ring: 0',
    'leading-chip: 0',
    'notch-island: 0',
    'overflow-fold: 0',
    'stop-pill: 0',
  ])
})

test('each state of the stop pill key shows its state in its own sample: its words, and held, the word Stop on a lit pill', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openLayout(page, 'stop-pill')

  // Act
  const looks = await page.evaluate(() => {
    const result: Record<string, string[]> = {}
    // Each state of the key: the words of the layers that show on each pill, and whether the pill's button is lit
    for (const item of document.querySelectorAll(
      'section[aria-labelledby="states-heading"] > ul > li',
    )) {
      const name = item.querySelector('h3')?.textContent ?? ''
      result[name] = Array.from(
        item.children[0]?.querySelectorAll('[data-fade-stack]') ?? [],
      ).map((stack) => {
        const layer = stack.querySelector('[data-fade-layer][data-shown]')
        // The words that the layer draws: the text a reader gets, where a hidden word is left out
        const words = layer instanceof HTMLElement ? layer.innerText.trim() : ''
        const button = stack.parentElement?.querySelector('button')
        const isLit =
          button !== null &&
          button !== undefined &&
          getComputedStyle(button).backgroundColor !== 'rgba(0, 0, 0, 0)'
        return `${words}${isLit ? ' (lit)' : ''}`
      })
    }
    return result
  })

  // Assert
  expect(looks['Playing']).toEqual(['Playing'])
  expect(looks['Hover and focus']).toEqual(['Stop (lit)'])
  expect(looks['Waiting for you']).toEqual(['Waiting for you'])
  expect(looks['Stopped']).toEqual(['Clear stop'])
  expect(looks['Idle']).toEqual(['Idle'])
  expect(looks['Same width']).toEqual(['Waiting for you', 'Idle'])
})

test('the key of the stop pill and of the leading chip shows the same width in Waiting for you and Idle: the panel buttons and the stop stand where they stand in the other bar of the sample', async ({
  page,
}) => {
  // Arrange
  const stands: Record<string, string[][]> = {}

  // Act
  for (const layout of ['stop-pill', 'leading-chip'] as const) {
    await page.setViewportSize({ width: 1280, height: 900 })
    await openLayout(page, layout)
    stands[layout] = await sampleOf(page, 'Same width').evaluate((sample) =>
      Array.from(sample.firstElementChild?.children ?? []).map((bar) => {
        const barRight = bar.getBoundingClientRect().right
        // Each panel button and the last button of the bar (the stop slot): its name, its distance from the bar's right end and its width
        return Array.from(bar.querySelectorAll('button'))
          .filter(
            (button, index, buttons) =>
              /^(Steps|Log|Settings) panel$/u.test(
                button.getAttribute('aria-label') ?? '',
              ) || index === buttons.length - 1,
          )
          .map((button) => {
            const box = button.getBoundingClientRect()
            return `${button.getAttribute('aria-label') ?? ''}: ${String(Math.round(barRight - box.right))} from the right, ${String(Math.round(box.width))} wide`
          })
      }),
    )
  }

  // Assert
  for (const layout of ['stop-pill', 'leading-chip'] as const) {
    const [waiting, idle] = stands[layout] ?? []
    expect(waiting).toHaveLength(4)
    expect(idle).toHaveLength(4)
    // The stop's name differs (the pill's words, the disc's), so its place is compared and the panel buttons' names too
    expect(waiting?.slice(0, 3)).toEqual(idle?.slice(0, 3))
    expect(waiting?.at(-1)?.replace(/^[^:]*/u, '')).toEqual(
      idle?.at(-1)?.replace(/^[^:]*/u, ''),
    )
  }
})

/**
 * Lists the states of a key in which an element is drawn: it is there, `visible` and not clear.
 *
 * @param page - The page.
 * @param selector - The element, searched for inside each state's sample.
 * @returns The names of the states whose sample draws it.
 */
async function statesDrawing(page: Page, selector: string): Promise<string[]> {
  return page.evaluate((query) => {
    const names: string[] = []
    // Each state of the key
    for (const item of document.querySelectorAll(
      'section[aria-labelledby="states-heading"] > ul > li',
    )) {
      const element = item.children[0]?.querySelector(query)
      // The state draws it when it is in the sample and neither hidden nor clear
      if (
        element !== null &&
        element !== undefined &&
        getComputedStyle(element).visibility === 'visible' &&
        Number(getComputedStyle(element).opacity) === 1
      ) {
        names.push(item.querySelector('h3')?.textContent ?? '')
      }
    }
    return names
  }, selector)
}

test('the key of each layout draws what a hover, the keyboard or an open popup brings in the one state that names it, and nowhere else', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  const found: Record<string, string[]> = {}

  // Act
  await openLayout(page, 'icon-ring')
  found['ring words'] = await statesDrawing(page, 'span.rounded-full.bg-black')
  await openLayout(page, 'leading-chip')
  found['stop name'] = await statesDrawing(page, '[role="tooltip"]')
  await openLayout(page, 'notch-island')
  found['island panel'] = await statesDrawing(
    page,
    '[aria-label="Macro controls"]',
  )
  await openLayout(page, 'overflow-fold')
  found['fan'] = await statesDrawing(page, '[aria-label="Panels"]')

  // Assert
  expect(found).toEqual({
    'ring words': ['Words open'],
    'stop name': ['Hover and focus'],
    'island panel': ['Hover and focus'],
    fan: ['Fanned out'],
  })
})

test('the folded state of the overflow key shows a dot on the more button for each open panel, and no other state shows one', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openLayout(page, 'overflow-fold')

  // Act
  const dots = await keyItemsOf(page).evaluateAll((items) =>
    items.map(
      (item) =>
        `${item.querySelector('h3')?.textContent ?? ''}: ${String(item.children[0]?.querySelectorAll('button > span > span.size-1\\.5').length ?? 0)}`,
    ),
  )

  // Assert
  expect(dots).toEqual([
    'Folded: 2',
    'Fanned out: 0',
    'Playing: 0',
    'Waiting for you: 0',
    'Stopped: 0',
    'Idle: 0',
  ])
})

// Each layout that has a stop keeps the keyboard on it from the first Enter on Stop to Idle
for (const [layout, stopName, idleName] of [
  ['stop-pill', /^Playing\. Stop the macro$/u, /^Idle\. Nothing to stop$/u],
  ['icon-ring', /^Playing\. Stop the macro$/u, /^Idle\. Nothing to stop$/u],
  ['overflow-fold', /^Playing\. Stop the macro$/u, /^Idle\. Nothing to stop$/u],
  ['leading-chip', /^Stop the macro$/u, /^Nothing to stop$/u],
  ['notch-island', /^Stop the macro$/u, /^Nothing to stop$/u],
] as const) {
  test(`the focus stays on the stop of the ${layout} layout when Enter takes the macro from Playing to Stopped to Idle, where the stop is aria-disabled`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openLayout(page, layout)
    const stop = menuBar(page).getByRole('button', { name: stopName })
    await stop.focus()

    // Act
    await page.keyboard.press('Enter')
    await expect(stateLine(page)).toHaveText('Macro state: Stopped')
    const afterStop = await page.evaluate(
      () => document.activeElement?.localName,
    )
    await page.keyboard.press('Enter')
    await expect(stateLine(page)).toHaveText('Macro state: Idle')
    const afterClear = await page.evaluate(() => ({
      tag: document.activeElement?.localName,
      disabled: document.activeElement?.getAttribute('aria-disabled'),
      hasDisabledAttribute: document.activeElement?.hasAttribute('disabled'),
      name: document.activeElement?.getAttribute('aria-label'),
    }))
    await page.keyboard.press('Enter')
    const afterThird = await page.evaluate(
      () => document.activeElement?.localName,
    )

    // Assert
    expect(afterStop).toBe('button')
    expect(afterClear.tag).toBe('button')
    expect(afterClear.disabled).toBe('true')
    expect(afterClear.hasDisabledAttribute).toBe(false)
    expect(afterClear.name).toMatch(idleName)
    expect(afterThird).toBe('button')
    await expect(stateLine(page)).toHaveText('Macro state: Idle')
    await expect(
      menuBar(page).getByRole('button', { name: idleName }),
    ).toBeFocused()
  })
}

test('the focus stays on the stop button of the island panel when Enter takes the macro from Playing to Stopped to Idle', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  await openLayout(page, 'notch-island')
  const trigger = page.getByRole('button', { name: /Open the controls/u })
  await trigger.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('#island-panel')).toBeVisible()
  await pressTab(page)
  await pressTab(page)
  const panelStop = page
    .locator('#island-panel')
    .getByRole('button', { name: 'Stop', exact: true })
  await expect(panelStop).toBeFocused()

  // Act
  await page.keyboard.press('Enter')
  await expect(stateLine(page)).toHaveText('Macro state: Stopped')
  await page.keyboard.press('Enter')
  await expect(stateLine(page)).toHaveText('Macro state: Idle')

  // Assert
  const focused = await page.evaluate(() => ({
    tag: document.activeElement?.localName,
    disabled: document.activeElement?.getAttribute('aria-disabled'),
    inPanel: document.activeElement?.closest('#island-panel') !== null,
  }))
  expect(focused).toEqual({ tag: 'button', disabled: 'true', inPanel: true })
})

// Each layout with an Answer button hands the focus to the stop when Enter answers and the button goes
for (const [layout, stopName] of [
  ['leading-chip', /^Stop the macro$/u],
  ['overflow-fold', /^Playing\. Stop the macro$/u],
] as const) {
  test(`the focus goes to the stop of the ${layout} layout when Enter on Answer answers the question and the Answer button goes`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openLayout(page, layout)
    await putInPhase(page, 'Waiting for you')
    const answer = menuBar(page).getByRole('button', {
      name: 'Answer',
      exact: true,
    })
    await answer.focus()

    // Act
    await page.keyboard.press('Enter')

    // Assert
    await expect(stateLine(page)).toHaveText('Macro state: Playing')
    await expect(answer).toHaveCount(0)
    await expect(
      menuBar(page).getByRole('button', { name: stopName }),
    ).toBeFocused()
  })
}

/**
 * Waits until every CSS transition of the page has ended, so that a press lands on a part that has come to rest: a flyout
 * that is still fading in is a moving target, which a mouse press chases (and a loaded machine scrolls the page for).
 *
 * @param page - The page.
 */
async function settled(page: Page): Promise<void> {
  await page.evaluate(async () => {
    // Two frames first, so that a transition that the last change has to start is running when the animations are asked for
    await new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(resolve)
      })
    })
    // The transitions end; an animation that runs for ever (the turning ring, the pulsing dot) is no transition and is not waited for
    await Promise.allSettled(
      document
        .getAnimations()
        .filter((animation) => animation instanceof CSSTransition)
        .map(async (animation) => animation.finished),
    )
  })
}

/**
 * Reads where the rows under the bar stand, as distances that a scroll of the page does not change: the screen's height, how
 * far the switch under it starts below the screen's top, and the switch's height.
 *
 * @param screen - The screen with the menu bar along its top.
 * @param fieldset - The switch that puts the macro in a phase.
 * @returns The three distances, to a tenth of a pixel.
 */
async function rowsUnderBar(
  screen: Locator,
  fieldset: Locator,
): Promise<Record<string, number>> {
  const screenBox = await screen.boundingBox()
  const fieldsetBox = await fieldset.boundingBox()
  const tenth = (value: number | undefined): number =>
    Math.round((value ?? Number.NaN) * 10) / 10
  return {
    screenHeight: tenth(screenBox?.height),
    switchBelowScreenTop: tenth((fieldsetBox?.y ?? 0) - (screenBox?.y ?? 0)),
    switchHeight: tenth(fieldsetBox?.height),
  }
}

/**
 * Opens the part of a layout that holds its panel buttons, so that a press can reach them: the island's panel and the
 * fold's fan open on a press of their own button; the other layouts show the buttons in the bar.
 *
 * @param page - The page.
 * @param layout - The layout's slug.
 */
async function showPanelButtons(page: Page, layout: Layout): Promise<void> {
  // The island holds the labelled buttons in its panel
  if (layout === 'notch-island') {
    await page.getByRole('button', { name: /Open the controls/u }).click()
    await expect(page.locator('#island-panel')).toBeVisible()
  }
  // The fold holds the three buttons in its fan
  if (layout === 'overflow-fold') {
    await page.getByRole('button', { name: /More controls/u }).click()
    await expect(page.locator('#fold-panels')).toBeVisible()
  }
  await settled(page)
}

/**
 * Finds the button that toggles a panel in the live bar, whatever the layout calls it.
 *
 * @param page - The page.
 * @param panel - The panel's name.
 * @returns The toggle.
 */
function panelToggle(page: Page, panel: 'Steps' | 'Log' | 'Settings'): Locator {
  return menuBar(page).locator(
    `button[aria-pressed][aria-label="${panel} panel"], button[aria-pressed]:text-is("${panel}")`,
  )
}

// Each layout draws the panels its buttons open, over the screen, with nothing under the bar moved
for (const layout of LAYOUTS) {
  // The stage's narrowest window and a laptop's
  for (const width of [PHONE_STAGE_WIDTH_PX, 1280]) {
    test(`the ${layout} layout draws the Steps panel in the screen when its button is pressed and keeps the screen's height and the rows under the bar where they were, at ${String(width)} px`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height: 900 })
      await openLayout(page, layout)
      const screen = page.locator(
        'section[aria-label="A screen with a menu bar along its top"]',
      )
      const fieldset = page.locator('fieldset')
      const before = await rowsUnderBar(screen, fieldset)
      await showPanelButtons(page, layout)

      // Act
      await panelToggle(page, 'Steps').click()
      const region = page.getByRole('region', { name: 'Steps panel' })
      await expect(region).toBeVisible()
      await expect(region).toContainText('3. Rename invoices')
      await settled(page)
      const open = await rowsUnderBar(screen, fieldset)
      const overScreen = await region.evaluate((element) => {
        const box = element.getBoundingClientRect()
        const screenBox = element.closest('section')?.getBoundingClientRect()
        return (
          screenBox !== undefined &&
          box.left >= screenBox.left &&
          box.right <= screenBox.right &&
          box.bottom <= screenBox.bottom
        )
      })

      // Assert
      expect(open).toEqual(before)
      expect(overScreen).toBe(true)
      await expect(page.getByText('Open panels: Steps')).toBeVisible()
    })
  }

  test(`the ${layout} layout takes a panel away when its button is pressed again, and on Escape`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    await openLayout(page, layout)
    await showPanelButtons(page, layout)
    const steps = panelToggle(page, 'Steps')
    const settings = panelToggle(page, 'Settings')
    await steps.click()
    await expect(
      page.getByRole('region', { name: 'Steps panel' }),
    ).toBeVisible()

    // Act
    await steps.click()
    await expect(page.getByRole('region', { name: 'Steps panel' })).toBeHidden()
    await settings.click()
    await expect(
      page.getByRole('region', { name: 'Settings panel' }),
    ).toBeVisible()
    await settings.focus()
    await page.keyboard.press('Escape')

    // Assert
    // The island and the fan take the first Escape for themselves, and a second one closes the panel
    if (layout === 'notch-island' || layout === 'overflow-fold') {
      await expect(page.getByText('Open panels: Settings')).toBeVisible()
      await page.keyboard.press('Escape')
    }
    await expect(
      page.getByRole('region', { name: 'Settings panel' }),
    ).toBeHidden()
    await expect(page.getByText('Open panels: none')).toBeVisible()
  })
}

test.describe('with a mouse, on a laptop, the panels fade', () => {
  test.use({
    viewport: { width: 1280, height: 800 },
    hasTouch: false,
    isMobile: false,
  })

  test('a panel fades in and out over 150 ms where motion is welcome, and shows and goes at once under reduced motion', async ({
    page,
  }) => {
    // Arrange
    await openLayout(page, 'stop-pill')
    const steps = page.getByRole('button', { name: 'Steps panel' })

    // Act
    const entering = await framesWhile(
      page,
      'section[aria-label="Steps panel"]',
      async () => {
        await steps.click()
      },
    )
    // The fade in is taken to its end on its own timing, never waited out on the clock
    const unendedAfterEntering = await unfinishedAnimationsOf(page, 300)
    const leaving = await framesWhile(
      page,
      'section[aria-label="Steps panel"]',
      async () => {
        await steps.click()
      },
    )
    // The fade out is taken to its end the same way
    const unendedAfterLeaving = await unfinishedAnimationsOf(page, 300)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const quickEntering = await framesWhile(
      page,
      'section[aria-label="Steps panel"]',
      async () => {
        await steps.click()
      },
    )

    // Assert
    expect(unendedAfterEntering).toEqual([])
    expect(unendedAfterLeaving).toEqual([])
    expect(
      inBetweenOpacities(framesOf(entering, 0)).length,
    ).toBeGreaterThanOrEqual(2)
    expect(
      inBetweenOpacities(framesOf(leaving, 0)).length,
    ).toBeGreaterThanOrEqual(2)
    expect(inBetweenOpacities(framesOf(quickEntering, 0))).toEqual([])
  })
})

test('every specimen page heads itself with the title of its variant: the overflow layout says Overflow fold', async ({
  page,
}) => {
  // Arrange
  const headings: string[] = []

  // Act
  for (const layout of LAYOUTS) {
    await openLayout(page, layout)
    headings.push((await page.locator('h1').textContent()) ?? '')
  }

  // Assert
  expect(headings).toEqual([
    'Icon ring',
    'Leading chip',
    'Notch island',
    'Overflow fold',
    'Stop pill',
  ])
})
