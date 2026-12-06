import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'

/**
 * Holds the fault L10 of the visual review of #133: pressing Go while Go was chosen ran nothing, so the move was seen
 * again only through At rest, then Go. Each test takes the measure the review took (what runs on the icons after a press,
 * and where the icons are) and wants it to come out right by mouse, by keyboard and by touch.
 */

/** The specimen's own page, which the tests open on its own. */
const ADDRESS = '/specimens/anticipation--wind-up'

/**
 * How far along its own timeline the first run of a test is held, in milliseconds, for the press that comes next to fall
 * in it. A wait of 350 ms of the clock let a loaded phone run it out (a run is 900 ms long, and a stall of a second is
 * no rare thing there), so the run is held where the clock would have left it.
 */
const HELD_RUN_MS = 350

/** One icon as the page has it at one moment: how far it has travelled and what runs on it. */
interface IconReading {
  readonly name: string
  /** The icon's distance from the start of its track, in pixels. */
  readonly travelled: number
  /** The length of its track's run, in pixels: where `travelled` ends. */
  readonly run: number
  /** Where the page says the icon rests when no animation runs on it. */
  readonly at: string
  /** Each animation that runs on the icon. */
  readonly animations: readonly { playState: string; currentTime: number }[]
}

/** One frame of the move that a Go press started, as the page painted it. */
interface Frame {
  /** The number of the press, from 0. */
  readonly press: number
  /** How far the move had run on the icon with a wind-up, in milliseconds. */
  readonly currentTime: number
  /** The icon with a wind-up, as it stood in that frame. */
  readonly withWindUp: IconReading
}

/** What the page's probe holds: every Go press as the page had it the moment its handlers had run, and the frames after. */
interface Probe {
  readonly read: () => IconReading[]
  readonly presses: IconReading[][]
  readonly frames: Frame[]
  readonly runs: Animation[]
}

declare global {
  interface Window {
    anticipationProbe?: Probe
  }
}

/**
 * Opens the specimen and waits until its island has run.
 *
 * @param page - The page.
 */
async function openSpecimen(page: Page): Promise<void> {
  await page.goto(ADDRESS)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Puts a probe in the page. It reads the two live icons on demand, and for every click on Go it takes the readings of the
 * icons at once (after the page's own handlers, before the next frame), keeps the icon's new animation, and then reads
 * the icons on each frame for the next 1.4 seconds.
 *
 * @param page - The page.
 * @param options - `holdFirstRunAtMs`: the time, along its own timeline, at which the first press's run is held (paused)
 *   in the task of the press itself, so that the next press falls in a run that is going whatever the machine does between
 *   the two; the run goes on from there when the press that replaces it cancels it. Without it the run goes by the clock.
 */
async function installProbe(
  page: Page,
  options: { readonly holdFirstRunAtMs?: number } = {},
): Promise<void> {
  await page.evaluate((holdFirstRunAtMs) => {
    const read = (): IconReading[] =>
      ['with-wind-up', 'no-wind-up'].map((name) => {
        const icon = document.querySelector<HTMLElement>(
          `[data-icon="${name}"]`,
        )
        const track = icon?.parentElement
        // An icon that is not on the page is a fault of the page, not of the probe
        if (!icon || !track) {
          throw new Error(`The page has no ${name} icon.`)
        }
        return {
          name,
          // 1 px of the track's border and the icon's 18 px of margin lie before the start
          travelled:
            icon.getBoundingClientRect().left -
            track.getBoundingClientRect().left -
            19,
          run: track.clientWidth - 76,
          at: icon.dataset['at'] ?? '',
          animations: icon.getAnimations().map((animation) => ({
            playState: animation.playState,
            currentTime: Number(animation.currentTime),
          })),
        }
      })
    const probe: Probe = { read, presses: [], frames: [], runs: [] }
    document.addEventListener('click', (event) => {
      const button =
        event.target instanceof Element ? event.target.closest('button') : null
      // Only a press on Go is a press of the move
      if (button?.textContent.trim() !== 'Go') {
        return
      }
      const press = probe.presses.length
      probe.presses.push(read())
      const newRun = document
        .querySelector('[data-icon="with-wind-up"]')
        ?.getAnimations()[0]
      // A press that started no animation has none to keep
      if (newRun) {
        probe.runs.push(newRun)
        // The first run is held part way, in this task, when the test asks for it
        if (press === 0 && holdFirstRunAtMs !== undefined) {
          newRun.pause()
          newRun.currentTime = holdFirstRunAtMs
        }
      }
      const startedAt = performance.now()
      const sampleFrame = (): void => {
        const [withWindUp] = read()
        // The icon is read on every frame, so the frame is whole
        if (withWindUp) {
          probe.frames.push({
            press,
            currentTime: withWindUp.animations[0]?.currentTime ?? -1,
            withWindUp,
          })
        }
        // The move takes 0.9 seconds: a frame is read for 1.4 seconds, so that its end is seen too
        if (performance.now() - startedAt < 1400) {
          requestAnimationFrame(sampleFrame)
        }
      }
      requestAnimationFrame(sampleFrame)
    })
    window.anticipationProbe = probe
  }, options.holdFirstRunAtMs)
}

/**
 * Reads the icons now.
 *
 * @param page - The page, with the probe installed.
 * @returns The icon with a wind-up and the icon without one.
 */
async function readIcons(page: Page): Promise<IconReading[]> {
  return page.evaluate(() => window.anticipationProbe?.read() ?? [])
}

/** What the probe saw of the Go presses, boiled down to numbers a test can write out. */
interface PressSummary {
  /** The number of Go presses the probe saw. */
  readonly pressCount: number
  /** For each press, how many animations ran on each icon the moment the page's handlers had run. */
  readonly animationsAtPress: number[][]
  /** For each press, the state of the animation on the icon with a wind-up at that moment. */
  readonly playStateAtPress: string[]
  /** For each press, how far that animation had run, in milliseconds. */
  readonly currentTimeAtPress: number[]
  /** For each press, the distance of each icon from its start at that moment. */
  readonly travelledAtPress: number[][]
  /** The number of different animations the presses started on the icon with a wind-up. */
  readonly distinctRuns: number
  /** The state of each of those animations now. */
  readonly runStates: string[]
  /** For each press, how far along its run the icon with a wind-up was in the frame nearest to 450 ms of the move. */
  readonly shareAt450ms: number[]
}

/**
 * Boils down what the probe saw.
 *
 * @param page - The page, with the probe installed.
 * @returns The summary.
 */
async function summarisePresses(page: Page): Promise<PressSummary> {
  return page.evaluate(() => {
    const probe = window.anticipationProbe
    // A page with no probe saw no press
    if (!probe) {
      throw new Error('The page has no probe.')
    }
    return {
      pressCount: probe.presses.length,
      animationsAtPress: probe.presses.map((readings) =>
        readings.map((reading) => reading.animations.length),
      ),
      playStateAtPress: probe.presses.map(
        (readings) => readings[0]?.animations[0]?.playState ?? 'none',
      ),
      currentTimeAtPress: probe.presses.map(
        (readings) => readings[0]?.animations[0]?.currentTime ?? -1,
      ),
      travelledAtPress: probe.presses.map((readings) =>
        readings.map((reading) => reading.travelled),
      ),
      distinctRuns: new Set(probe.runs).size,
      runStates: probe.runs.map((run) => run.playState),
      shareAt450ms: probe.presses.map((_readings, press) => {
        const frames = probe.frames.filter((frame) => frame.press === press)
        const nearest = frames.reduce<Frame | undefined>(
          (best, frame) =>
            best === undefined ||
            Math.abs(frame.currentTime - 450) < Math.abs(best.currentTime - 450)
              ? frame
              : best,
          undefined,
        )
        // A press with no frame near 450 ms has no share to give
        if (
          nearest === undefined ||
          Math.abs(nearest.currentTime - 450) > 200
        ) {
          return -1
        }
        return nearest.withWindUp.travelled / nearest.withWindUp.run
      }),
    }
  })
}

test.describe('with a mouse and a keyboard at 1280 px', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('pressing Go three times with the mouse plays the move each time from the start, even from the end and while a run is going', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openSpecimen(page)
    await installProbe(page, { holdFirstRunAtMs: HELD_RUN_MS })
    const go = page.getByRole('button', { name: 'Go' })

    // Act
    await go.click()
    await go.click()
    await page.waitForTimeout(1500)
    const beforeThird = await readIcons(page)
    await go.click()
    await page.waitForTimeout(1500)
    const summary = await summarisePresses(page)
    const after = await readIcons(page)

    // Assert
    expect(summary.pressCount).toBe(3)
    expect(summary.animationsAtPress).toEqual([
      [1, 1],
      [1, 1],
      [1, 1],
    ])
    expect(summary.playStateAtPress).toEqual(['running', 'running', 'running'])
    expect(Math.max(...summary.currentTimeAtPress)).toBeLessThan(100)
    expect(summary.distinctRuns).toBe(3)
    // The run a second press replaced was cancelled; the next two ran to their end
    expect(summary.runStates).toEqual(['idle', 'finished', 'finished'])
    // The third press stood at the end of the track, and the move began again at its start
    expect(beforeThird[0]?.travelled).toBeCloseTo(224, 0)
    expect(Math.max(...summary.travelledAtPress.flat())).toBeLessThan(15)
    expect(Math.min(...summary.travelledAtPress.flat())).toBeGreaterThan(-15)
    // Half way through the move the icon is on the track, past its start and short of its end, after every press
    for (const share of summary.shareAt450ms) {
      expect(share).toBeGreaterThan(0.1)
      expect(share).toBeLessThan(0.97)
    }
    expect(after[0]?.travelled).toBeCloseTo(224, 0)
    expect(after[1]?.travelled).toBeCloseTo(224, 0)
    expect(after[0]?.at).toBe('end')
    expect(after[0]?.animations).toEqual([])
  })

  test('Enter and Space on the focused Go play the move again each time, and the keyboard ring stands on Go', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openSpecimen(page)
    await installProbe(page, { holdFirstRunAtMs: HELD_RUN_MS })
    const go = page.getByRole('button', { name: 'Go' })
    await go.focus()

    // Act
    await page.keyboard.press('Enter')
    await page.keyboard.press('Space')
    await page.waitForTimeout(1500)
    await page.keyboard.press('Enter')
    await page.waitForTimeout(1500)
    const summary = await summarisePresses(page)
    const after = await readIcons(page)
    const ring = await go.evaluate((button) => {
      const style = getComputedStyle(button)
      return [style.outlineStyle, style.outlineWidth]
    })

    // Assert
    expect(summary.pressCount).toBe(3)
    expect(summary.animationsAtPress).toEqual([
      [1, 1],
      [1, 1],
      [1, 1],
    ])
    expect(Math.max(...summary.currentTimeAtPress)).toBeLessThan(100)
    expect(summary.distinctRuns).toBe(3)
    // The run a second press replaced was cancelled; the next two ran to their end
    expect(summary.runStates).toEqual(['idle', 'finished', 'finished'])
    expect(Math.max(...summary.travelledAtPress.flat())).toBeLessThan(15)
    // Half way through the move the icon is on the track, past its start and short of its end, after every press
    for (const share of summary.shareAt450ms) {
      expect(share).toBeGreaterThan(0.1)
      expect(share).toBeLessThan(0.97)
    }
    expect(after[0]?.travelled).toBeCloseTo(224, 0)
    await expect(go).toBeFocused()
    expect(ring).toEqual(['solid', '2px'])
  })

  test('At rest cancels the run that is going and puts both icons back at the start, and nothing brings them to the end afterwards', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openSpecimen(page)
    await installProbe(page, { holdFirstRunAtMs: HELD_RUN_MS })

    // Act
    await page.getByRole('button', { name: 'Go' }).click()
    const midRun = await readIcons(page)
    await page.getByRole('button', { name: 'At rest' }).click()
    const justAfter = await readIcons(page)
    await page.waitForTimeout(1200)
    const later = await readIcons(page)

    // Assert
    expect(midRun.at(0)?.animations).toHaveLength(1)
    expect(midRun.at(0)?.travelled).toBeGreaterThan(20)
    expect(justAfter.map((reading) => reading.animations)).toEqual([[], []])
    // Both icons are back at the start right after At rest, and still there once the run's time is over
    for (const reading of [...justAfter, ...later]) {
      expect(Math.abs(reading.travelled)).toBeLessThan(1)
    }
    expect(later.map((reading) => reading.at)).toEqual(['start', 'start'])
    await expect(page.locator('[data-effect-phase]')).toHaveText('At rest')
    await expect(page.getByRole('button', { name: 'At rest' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(page.getByRole('button', { name: 'Go' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  test('the sentence of the live region is new after each of five presses, and Go stays the pressed button', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openSpecimen(page)
    const go = page.getByRole('button', { name: 'Go' })
    const rest = page.getByRole('button', { name: 'At rest' })
    const status = page.getByRole('status')
    const sentences: (string | null)[] = []

    // Act
    // Go three times, then At rest twice: five presses
    for (const button of [go, go, go, rest, rest]) {
      await button.click()
      sentences.push(await status.textContent())
    }

    // Assert
    expect(sentences).toEqual([
      'Go: played once. The icon with a wind-up leaned back first, then both travelled and settled.',
      'Go: played 2 times. The icon with a wind-up leaned back first, then both travelled and settled.',
      'Go: played 3 times. The icon with a wind-up leaned back first, then both travelled and settled.',
      'At rest: both icons are back at the start. Pressed once.',
      'At rest: both icons are back at the start. Pressed 2 times.',
    ])
  })

  test('with less motion asked for Go runs no animation and both icons are at the end at once, with the reduced note and the three poses in place', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openSpecimen(page)
    await installProbe(page)

    // Act
    await page.getByRole('button', { name: 'Go' }).click()
    const atOnce = await readIcons(page)
    await page.waitForTimeout(1200)
    const summary = await summarisePresses(page)
    const animationsOnThePage = await page.evaluate(
      () => document.getAnimations().length,
    )
    const poses = await page.evaluate(() =>
      ['wind-up-pose', 'move-pose', 'settle-pose'].map((name) => {
        const icon = document.querySelector<HTMLElement>(
          `[data-icon="${name}"]`,
        )
        const track = icon?.parentElement
        return icon && track
          ? Math.round(
              icon.getBoundingClientRect().left -
                track.getBoundingClientRect().left -
                19,
            )
          : -999
      }),
    )

    // Assert
    expect(atOnce.map((reading) => reading.animations)).toEqual([[], []])
    expect(atOnce[0]?.travelled).toBeCloseTo(224, 0)
    expect(atOnce[1]?.travelled).toBeCloseTo(224, 0)
    expect(atOnce.map((reading) => reading.at)).toEqual(['end', 'end'])
    expect(summary.animationsAtPress).toEqual([[0, 0]])
    expect(animationsOnThePage).toBe(0)
    await expect(page.locator('[data-effect-phase]')).toHaveText('At the end')
    await expect(page.getByRole('status')).toContainText(
      'Reduced motion is on, so both icons went to the end at once, with no wind-up and no travel.',
    )
    await expect(
      page.getByText('Your system asks for reduced motion'),
    ).toBeVisible()
    await expect(page.getByText('Motion is allowed')).toHaveCount(0)
    // The three poses stand at 14 px back, half way and at the end, whatever the reader asked for
    expect(poses).toEqual([-14, 66, 132])
  })

  test('no transition or animation of the specimen runs under reduced motion, on a press, a focus or a hover', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openSpecimen(page)
    const go = page.getByRole('button', { name: 'Go' })

    // Act
    await go.hover()
    await page.mouse.down()
    const whilePressed = await page.evaluate(
      () => document.getAnimations().length,
    )
    await page.mouse.up()
    await page.keyboard.press('Tab')
    const afterTab = await page.evaluate(() => document.getAnimations().length)

    // Assert
    expect(whilePressed).toBe(0)
    expect(afterTab).toBe(0)
  })

  test(
    'the pressed button still answers a hover with a lighter surface and a press with a darker one',
    // A pointer that hovers is the desktop's: the hover rule stands under (hover: hover)
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await openSpecimen(page)
      await page.getByRole('button', { name: 'Go' }).click()
      const go = page.getByRole('button', { name: 'Go' })
      const surface = async (): Promise<string> =>
        go.evaluate((button) => getComputedStyle(button).backgroundColor)
      await page.mouse.move(5, 5)

      // Act
      const atRest = await surface()
      await go.hover()
      const hovered = await surface()
      await page.mouse.down()
      const pressed = await surface()
      await page.mouse.up()

      // Assert
      expect(atRest).toBe('rgb(20, 36, 58)')
      expect(hovered).toBe('rgb(28, 51, 80)')
      expect(pressed).toBe('rgb(11, 22, 38)')
    },
  )

  test('the page has no violation of axe at rest, after Go, at the end and with less motion asked for', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openSpecimen(page)

    // Act
    const atRest = await axeResultsOf(page)
    await page.getByRole('button', { name: 'Go' }).click()
    const afterGo = await axeResultsOf(page)
    await page.waitForTimeout(1000)
    const atTheEnd = await axeResultsOf(page)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.getByRole('button', { name: 'Go' }).click()
    const reduced = await axeResultsOf(page)

    // Assert
    expect(atRest.violations).toEqual([])
    expect(afterGo.violations).toEqual([])
    expect(atTheEnd.violations).toEqual([])
    expect(reduced.violations).toEqual([])
  })
})

test.describe('in a window of any width', () => {
  test('at 342, 390, 768 and 1280 px nothing scrolls sideways, no text is under 12 px and both buttons are 44 px high', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.setViewportSize({ width: 1280, height: 800 })
    await openSpecimen(page)
    const found: {
      width: number
      overflow: number
      smallest: number
      heights: number[]
    }[] = []

    // Act
    // Each width of the stage's window and of the three screens the specimens are checked at, one after the other in the
    // same page: a window that narrows and widens must leave no stale place of an icon that lengthens the page (WebKit)
    for (const width of [342, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 844 })
      await page.getByRole('button', { name: 'Go' }).click()
      const measures = await page.evaluate(() => {
        const main = document.querySelector('main')
        const sizes = Array.from(document.querySelectorAll('body *'))
          .filter((element) =>
            Array.from(element.childNodes).some(
              (node) =>
                node.nodeType === Node.TEXT_NODE &&
                (node.textContent ?? '').trim() !== '',
            ),
          )
          .map((element) => parseFloat(getComputedStyle(element).fontSize))
        return {
          overflow: Math.max(
            document.documentElement.scrollWidth - window.innerWidth,
            (main?.scrollWidth ?? 0) - (main?.clientWidth ?? 0),
          ),
          smallest: Math.min(...sizes),
        }
      })
      const heights = await Promise.all(
        ['At rest', 'Go'].map(async (name) => {
          const box = await page.getByRole('button', { name }).boundingBox()
          return box?.height ?? 0
        }),
      )
      found.push({ width, ...measures, heights })
    }

    // Assert
    expect(found.map((measure) => measure.overflow)).toEqual([0, 0, 0, 0])
    expect(found.map((measure) => measure.smallest >= 12)).toEqual([
      true,
      true,
      true,
      true,
    ])
    expect(found.map((measure) => measure.heights)).toEqual([
      [44, 44],
      [44, 44],
      [44, 44],
      [44, 44],
    ])
  })
})

test.describe('on a touch phone', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  })

  test('tapping Go three times plays the move each time from the start, even from the end and while a run is going', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openSpecimen(page)
    await installProbe(page, { holdFirstRunAtMs: HELD_RUN_MS })
    const go = page.getByRole('button', { name: 'Go' })

    // Act
    await go.tap()
    await go.tap()
    await page.waitForTimeout(1500)
    const beforeThird = await readIcons(page)
    await go.tap()
    await page.waitForTimeout(1500)
    const summary = await summarisePresses(page)
    const after = await readIcons(page)

    // Assert
    expect(summary.pressCount).toBe(3)
    expect(summary.animationsAtPress).toEqual([
      [1, 1],
      [1, 1],
      [1, 1],
    ])
    expect(summary.playStateAtPress).toEqual(['running', 'running', 'running'])
    expect(Math.max(...summary.currentTimeAtPress)).toBeLessThan(100)
    expect(summary.distinctRuns).toBe(3)
    // The run a second press replaced was cancelled; the next two ran to their end
    expect(summary.runStates).toEqual(['idle', 'finished', 'finished'])
    // The third tap stood at the end of the track, and the move began again at its start
    expect(beforeThird[0]?.at).toBe('end')
    expect(Math.max(...summary.travelledAtPress.flat())).toBeLessThan(15)
    expect(Math.min(...summary.travelledAtPress.flat())).toBeGreaterThan(-15)
    // Half way through the move the icon is on the track, past its start and short of its end, after every press
    for (const share of summary.shareAt450ms) {
      expect(share).toBeGreaterThan(0.1)
      expect(share).toBeLessThan(0.97)
    }
    expect(after[0]?.at).toBe('end')
    expect(after[0]?.travelled).toBeCloseTo(246, 0)
  })

  test('a tap on At rest cancels the run, and both buttons are at least 44 px wide and high', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openSpecimen(page)
    await installProbe(page, { holdFirstRunAtMs: HELD_RUN_MS })

    // Act
    await page.getByRole('button', { name: 'Go' }).tap()
    await page.getByRole('button', { name: 'At rest' }).tap()
    const justAfter = await readIcons(page)
    const boxes = await Promise.all(
      ['At rest', 'Go'].map(async (name) =>
        page.getByRole('button', { name }).boundingBox(),
      ),
    )

    // Assert
    expect(justAfter.map((reading) => reading.animations)).toEqual([[], []])
    expect(Math.abs(justAfter[0]?.travelled ?? 99)).toBeLessThan(1)
    // A finger lands on a box of 44 px or more, whichever of the two buttons it is
    for (const box of boxes) {
      expect(box?.height).toBeGreaterThanOrEqual(44)
      expect(box?.width).toBeGreaterThanOrEqual(44)
    }
  })

  test('with less motion asked for a tap on Go puts both icons at the end at once and runs no animation', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await openSpecimen(page)
    await installProbe(page)

    // Act
    await page.getByRole('button', { name: 'Go' }).tap()
    const atOnce = await readIcons(page)
    await page.waitForTimeout(1200)
    const summary = await summarisePresses(page)

    // Assert
    expect(atOnce.map((reading) => reading.animations)).toEqual([[], []])
    expect(atOnce[0]?.at).toBe('end')
    expect(atOnce[0]?.travelled).toBeCloseTo(246, 0)
    expect(summary.animationsAtPress).toEqual([[0, 0]])
  })

  test('the page has no violation of axe at rest and at the end on a phone', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openSpecimen(page)

    // Act
    const atRest = await axeResultsOf(page)
    await page.getByRole('button', { name: 'Go' }).tap()
    const atTheEnd = await axeResultsOf(page)

    // Assert
    expect(atRest.violations).toEqual([])
    expect(atTheEnd.violations).toEqual([])
  })
})
