import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'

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

/** The width of the stage's window on a 390 px phone: the specimen runs in a window this wide there. */
const STAGE_WINDOW_WIDTH_PX = 342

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
 * Looks at the elements a selector names on every frame for a while, while the test does something. The sample starts in
 * the page before the action, so that the first frames of a change are not lost to the round trip of a command.
 *
 * @param page - The page.
 * @param selector - The elements to look at.
 * @param action - What the test does while the page is looked at.
 * @returns For each frame, how each element was drawn: its `visibility` and its opacity.
 */
async function framesWhile(
  page: Page,
  selector: string,
  action: () => Promise<void>,
): Promise<FrameLook[][]> {
  const SAMPLE_MS = 600
  const sampling = page.evaluate(
    async ([selectorToLook, durationMs]) =>
      new Promise<FrameLook[][]>((resolve) => {
        const frames: FrameLook[][] = []
        const startedAt = performance.now()
        const look = (): void => {
          frames.push(
            Array.from(document.querySelectorAll(selectorToLook)).map(
              (element) => {
                const style = getComputedStyle(element)
                return {
                  visibility: style.visibility,
                  opacity: Number(style.opacity),
                }
              },
            ),
          )
          // Looking goes on until the time is up
          if (performance.now() - startedAt < durationMs) {
            requestAnimationFrame(look)
          } else {
            resolve(frames)
          }
        }
        requestAnimationFrame(look)
      }),
    [selector, SAMPLE_MS] as const,
  )
  await action()
  return sampling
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
for (const width of [390, STAGE_WINDOW_WIDTH_PX]) {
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
for (const width of [390, STAGE_WINDOW_WIDTH_PX, 768, 1280]) {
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
  for (const width of [390, STAGE_WINDOW_WIDTH_PX, 768, 1280]) {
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
      '[data-fade-layer="stop"], [data-fade-layer="pause"]',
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
      '[data-fade-layer="playing"], [data-fade-layer="waiting"]',
      async () => {
        await page.getByRole('radio', { name: 'Waiting for you' }).check()
      },
    )
    await openLayout(page, 'stop-pill')
    const pillFrames = await framesWhile(
      page,
      '[data-fade-layer="playing"], [data-fade-layer="waiting"]',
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
      '[data-fade-layer="stop"], [data-fade-layer="pause"]',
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
    await page
      .locator('#island-panel')
      .getByRole('button', { name: 'Stop', exact: true })
      .tap()

    // Assert
    await expect(stateLine(page)).toHaveText('Macro state: Stopped')
  })

  test('a tap on the more button fans the panel buttons out, and a tap on one of them opens its panel', async ({
    page,
  }) => {
    // Arrange
    await openLayout(page, 'overflow-fold')

    // Act
    await page.getByRole('button', { name: /More controls/u }).tap()
    await expect(page.locator('#fold-panels')).toBeVisible()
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
