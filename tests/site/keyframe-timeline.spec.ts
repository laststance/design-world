import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { swipe } from './swipe.ts'
import { pressTab } from './tab-key.ts'

/**
 * Holds what the four visual reviews of batch 10 (#133) measured on the keyframe specimen (L1 of #199): the white grip
 * that did not stand on the playhead line, the words that a drag selected, the "press Play" that a disabled Play was
 * followed by, and the smear of in-between boxes on a narrow lane. Each test takes the measure the review took and wants
 * it to come out right.
 */

/** The page of the keyframe specimen, which the tests open on its own. */
const TIMELINE_PAGE = '/specimens/keyframe--timeline'

/** The window height for the width checks; any height shows the same lane. */
const WINDOW_HEIGHT_PX = 800

/** The nearest two in-between boxes may stand, in pixels: a box is 32 px wide and keeps 4 px from the next one. */
const MIN_GHOST_STEP_PX = 36

/** The fractions of the track at which the grip and the line are compared: the start, the middle and the end. */
const TRACK_FRACTIONS = [0, 0.5, 1] as const

/**
 * Opens the specimen and waits until its island has run.
 *
 * @param page - The page.
 */
async function openTimeline(page: Page): Promise<void> {
  await page.goto(TIMELINE_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await expect(page.locator('[data-playhead]')).toBeVisible()
}

/**
 * Reads where the white grip and the playhead line stand, and the track they stand on, in the page's CSS px.
 *
 * @param page - The page with the specimen open.
 * @returns The centre of the grip and of the line, and the left edge and the width of the track.
 */
async function placesOnTrack(page: Page): Promise<{
  grip: number
  line: number
  trackLeft: number
  trackWidth: number
}> {
  return page.evaluate(() => {
    const centreOf = (selector: string): number => {
      const box = document.querySelector(selector)?.getBoundingClientRect()
      return box === undefined ? Number.NaN : box.left + box.width / 2
    }
    const track = document
      .querySelector('[data-timeline] > div')
      ?.getBoundingClientRect()
    return {
      grip: centreOf('[data-playhead-grip]'),
      line: centreOf('[data-playhead-line]'),
      trackLeft: track?.left ?? Number.NaN,
      trackWidth: track?.width ?? Number.NaN,
    }
  })
}

/**
 * Reads the in-between boxes of the lane, left to right, with how far each stands from the one before it and whether
 * it overlaps the outline of keyframe 2.
 *
 * @param page - The page with the specimen open.
 * @returns The times of the boxes drawn, the smallest step between two of them (rounded to a tenth of a pixel, as the
 * review measured it), the lane's height and the number of boxes that overlap the outline of keyframe 2 (the box at 400 ms
 * stands inside it by design).
 */
async function laneBoxes(page: Page): Promise<{
  times: number[]
  smallestStep: number
  laneHeight: number
  overlapsOutline: number
}> {
  return page.evaluate(() => {
    const boxes = [...document.querySelectorAll<HTMLElement>('[data-ghost]')]
      .map((element) => ({
        ms: Number(element.dataset.ghost),
        box: element.getBoundingClientRect(),
      }))
      .toSorted((a, b) => a.box.left - b.box.left)
    const steps = boxes
      .slice(1)
      .map(
        (drawn, index) =>
          Math.round((drawn.box.left - (boxes[index]?.box.left ?? 0)) * 10) /
          10,
      )
    const outline = document
      .querySelector('[data-pose-mark="2"]')
      ?.getBoundingClientRect()
    return {
      times: boxes.map((drawn) => drawn.ms),
      smallestStep: steps.length === 0 ? Infinity : Math.min(...steps),
      laneHeight:
        document.querySelector('[data-lane]')?.getBoundingClientRect().height ??
        0,
      overlapsOutline: boxes.filter(
        (drawn) =>
          drawn.ms !== 400 &&
          outline !== undefined &&
          drawn.box.left < outline.right &&
          drawn.box.right > outline.left,
      ).length,
    }
  })
}

test.describe('on a laptop with a mouse and a keyboard', () => {
  test.use({ viewport: { width: 1280, height: WINDOW_HEIGHT_PX } })

  // protects=a reader who clicks the scrubber at the start, the middle and the end of the track sees the white grip on the
  // playhead line, whose place the readout names; fails_when=the grip takes its left from a bar wider than the track, so
  // that it stands 22 px off the line at both ends; no_claim=how the grip looks (its colour and its shape)
  test(
    'the white grip stands on the playhead line at the start, the middle and the end of the track when the mouse sets the playhead',
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openTimeline(page)
      const scrubber = (await page
        .locator('[data-playhead]')
        .boundingBox()) ?? {
        x: 0,
        y: 0,
        width: 0,
        height: 0,
      }
      const track = await placesOnTrack(page)
      const measured: {
        ms: string | null
        offset: number
        fromTime: number
      }[] = []

      // Act
      for (const fraction of TRACK_FRACTIONS) {
        await page.mouse.click(
          track.trackLeft + track.trackWidth * fraction,
          scrubber.y + 20,
        )
        const places = await placesOnTrack(page)
        measured.push({
          ms: await page
            .locator('[data-playhead]')
            .getAttribute('aria-valuenow'),
          offset: Math.abs(places.grip - places.line),
          fromTime: Math.abs(
            places.grip - (track.trackLeft + track.trackWidth * fraction),
          ),
        })
      }

      // Assert
      expect(measured.map((each) => each.ms)).toEqual(['0', '500', '1000'])
      expect(measured.map((each) => each.offset <= 1)).toEqual([
        true,
        true,
        true,
      ])
      expect(measured.map((each) => each.fromTime <= 1)).toEqual([
        true,
        true,
        true,
      ])
    },
  )

  // protects=a reader who moves the playhead with the keys (arrows, Shift and arrows, Home and End) sees the grip follow
  // the line and stand where the time says along the track; fails_when=the keys move the playhead and the grip stands off
  // the line; no_claim=the step of each key, which the unit tests of the model hold
  test(
    'the arrow keys, Shift and the arrow keys, Home and End move the playhead and the white grip stays on its line',
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openTimeline(page)
      const scrubber = page.locator('[data-playhead]')
      await scrubber.focus()
      const track = await placesOnTrack(page)
      const keys: { press: string; ms: string; fraction: number }[] = [
        { press: 'End', ms: '1000', fraction: 1 },
        { press: 'ArrowLeft', ms: '990', fraction: 0.99 },
        { press: 'Shift+ArrowLeft', ms: '890', fraction: 0.89 },
        { press: 'Home', ms: '0', fraction: 0 },
        { press: 'ArrowRight', ms: '10', fraction: 0.01 },
        { press: 'Shift+ArrowRight', ms: '110', fraction: 0.11 },
      ]
      const measured: {
        ms: string | null
        offset: number
        fromTime: number
      }[] = []

      // Act
      for (const key of keys) {
        await page.keyboard.press(key.press)
        const places = await placesOnTrack(page)
        measured.push({
          ms: await scrubber.getAttribute('aria-valuenow'),
          offset: Math.abs(places.grip - places.line),
          fromTime: Math.abs(
            places.grip - (track.trackLeft + track.trackWidth * key.fraction),
          ),
        })
      }

      // Assert
      expect(measured.map((each) => each.ms)).toEqual([
        '1000',
        '990',
        '890',
        '0',
        '10',
        '110',
      ])
      expect(measured.map((each) => each.offset <= 1)).toEqual(
        keys.map(() => true),
      )
      expect(measured.map((each) => each.fromTime <= 1)).toEqual(
        keys.map(() => true),
      )
    },
  )

  // protects=a reader who drags the playhead across the scrubber selects nothing, so that the words "Drag to scrub" do not
  // light up under the hand; fails_when=the scrubber's words take a text selection from the drag; no_claim=a drag that
  // starts outside the timeline, which selects what any page's text selects
  test(
    'dragging the mouse across the scrubber selects no text',
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openTimeline(page)
      const scrubber = (await page
        .locator('[data-playhead]')
        .boundingBox()) ?? {
        x: 0,
        y: 0,
        width: 0,
        height: 0,
      }
      const track = await placesOnTrack(page)

      // Act
      await page.mouse.move(
        track.trackLeft + track.trackWidth * 0.1,
        scrubber.y + 20,
      )
      await page.mouse.down()
      await page.mouse.move(
        track.trackLeft + track.trackWidth * 0.9,
        scrubber.y + 22,
        { steps: 8 },
      )
      await page.mouse.up()
      const selected = await page.evaluate(
        () => window.getSelection()?.toString() ?? '',
      )

      // Assert
      expect(selected).toBe('')
      await expect(page.locator('[data-playhead]')).toHaveAttribute(
        'aria-valuenow',
        '900',
      )
    },
  )

  // protects=a reader who double clicks or triple clicks the scrubber selects no word of it; fails_when=a quick second or
  // third press selects "Drag to scrub"; no_claim=the words of the page outside the timeline
  test(
    'a double click and a triple click on the scrubber select no word',
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openTimeline(page)
      const scrubber = (await page
        .locator('[data-playhead]')
        .boundingBox()) ?? {
        x: 0,
        y: 0,
        width: 0,
        height: 0,
      }
      const middle = { x: scrubber.x + scrubber.width / 2, y: scrubber.y + 20 }

      // Act
      await page.mouse.click(middle.x, middle.y, { clickCount: 2 })
      const afterDouble = await page.evaluate(
        () => window.getSelection()?.toString() ?? '',
      )
      await page.mouse.click(middle.x, middle.y, { clickCount: 3 })
      const afterTriple = await page.evaluate(
        () => window.getSelection()?.toString() ?? '',
      )

      // Assert
      expect(afterDouble).toBe('')
      expect(afterTriple).toBe('')
    },
  )

  // protects=the scrubber, its words, the row of handles and each handle take no text selection in any engine; fails_when=
  // one of them has `user-select` other than none (Safari reads the prefixed name); no_claim=how a drag that starts on
  // them behaves, which the test of the drag holds
  test(
    'the scrubber, its words, the row of handles and each handle take no text selection',
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openTimeline(page)

      // Act
      const values = await page.evaluate(() => {
        const selectionOf = (element: Element | null): string => {
          // Safari names the property with a prefix
          const style = element ? getComputedStyle(element) : undefined
          return (
            style?.userSelect ||
            style?.getPropertyValue('-webkit-user-select') ||
            'missing'
          )
        }
        return [
          selectionOf(document.querySelector('[data-playhead]')),
          selectionOf(document.querySelector('[data-playhead] > span')),
          selectionOf(
            document.querySelector('[data-keyframe-id]')?.parentElement ?? null,
          ),
          ...[...document.querySelectorAll('[data-keyframe-id]')].map(
            selectionOf,
          ),
        ]
      })

      // Assert
      expect(values).toEqual(['none', 'none', 'none', 'none', 'none', 'none'])
    },
  )

  // protects=a laptop reader sees the in-between boxes of the lane stand clear of each other at every width the page is
  // read in, and at 1280 all eleven; fails_when=two boxes stand closer than 36 px (the old lane: 11.7 px at 342, 14.1 px
  // at 390, 29 px at 768) or a box overlaps the outline of keyframe 2, or the first or the last box is left out, or the
  // lane's height changes with the thinning; no_claim=the look of the boxes
  for (const lane of [
    { width: 342, hasAll: false },
    { width: 390, hasAll: false },
    { width: 768, hasAll: false },
    { width: 1280, hasAll: true },
  ]) {
    test(
      `at ${String(lane.width)} px wide the in-between boxes stand at least 36 px apart, clear of the outline of keyframe 2, with the first and the last drawn${lane.hasAll ? ' and all eleven there' : ''}`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        await page.setViewportSize({
          width: lane.width,
          height: WINDOW_HEIGHT_PX,
        })

        // Act
        await openTimeline(page)
        const boxes = await laneBoxes(page)

        // Assert
        expect(boxes.smallestStep).toBeGreaterThanOrEqual(MIN_GHOST_STEP_PX)
        expect(boxes.overlapsOutline).toBe(0)
        expect(boxes.times[0]).toBe(0)
        expect(boxes.times.at(-1)).toBe(1000)
        expect(boxes.laneHeight).toBe(56)
        // A lane that holds all eleven is the wide one alone
        expect(boxes.times.length === 11).toBe(lane.hasAll)
      },
    )
  }

  // protects=a window that is resized while the page is open thins the boxes again and gives them back, since the lane is
  // measured and not guessed; fails_when=the boxes are chosen once at the first paint; no_claim=the speed of the redraw
  test(
    'the boxes are thinned when the window narrows after the page opened and all come back when it widens',
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openTimeline(page)
      const wide = await laneBoxes(page)

      // Act
      await page.setViewportSize({ width: 342, height: WINDOW_HEIGHT_PX })
      await expect
        .poll(async () => (await laneBoxes(page)).times.length)
        .toBeLessThan(11)
      const narrow = await laneBoxes(page)
      await page.setViewportSize({ width: 1280, height: WINDOW_HEIGHT_PX })
      await expect
        .poll(async () => (await laneBoxes(page)).times.length)
        .toBe(11)

      // Assert
      expect(wide.times).toHaveLength(11)
      expect(narrow.smallestStep).toBeGreaterThanOrEqual(MIN_GHOST_STEP_PX)
      expect(narrow.times[0]).toBe(0)
      expect(narrow.times.at(-1)).toBe(1000)
    },
  )

  // protects=a reader whose system does not ask for less motion is still told to press Play, which works; fails_when=the
  // fix for less motion takes the words away from everybody; no_claim=what Play does, which the unit tests hold
  test(
    'with the motion setting at no preference the status line and the lead still say to press Play and Play is on',
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'no-preference' })

      // Act
      await openTimeline(page)

      // Assert
      await expect(page.getByRole('status')).toContainText('or press Play')
      await expect(page.locator('header p')).toContainText('or press Play')
      await expect(
        page.getByRole('button', { name: 'Play' }),
      ).not.toHaveAttribute('aria-disabled', 'true')
    },
  )

  // protects=a reader who turns less motion on while the page is open stops being told to press a Play that is now off;
  // fails_when=the words are chosen once at the first render; no_claim=the announcement a screen reader makes
  test(
    'turning less motion on while the page is open takes "press Play" out of the status line and the lead at once',
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await openTimeline(page)
      await expect(page.getByRole('status')).toContainText('or press Play')

      // Act
      await page.emulateMedia({ reducedMotion: 'reduce' })

      // Assert
      await expect(page.getByRole('status')).not.toContainText('press Play')
      await expect(page.locator('header p')).not.toContainText('press Play')
      await expect(page.getByRole('button', { name: 'Play' })).toHaveAttribute(
        'aria-disabled',
        'true',
      )
    },
  )

  test.describe('with less motion asked for', () => {
    test.use({ reducedMotion: 'reduce' })

    // protects=a reader whose system asks for less motion is never told to press a Play that is off, in the status line, the
    // lead, the note under the buttons or the introduction of the key, and is told what they can do; fails_when=any of the
    // four says "press Play"; no_claim=the choice of words, which a reader judges
    test(
      'the status line, the lead, the note and the key do not tell the reader to press Play, and name the keys that do work',
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        await openTimeline(page)

        // Act
        const words = {
          status: (await page.getByRole('status').textContent()) ?? '',
          lead: (await page.locator('header p').textContent()) ?? '',
          note: (await page.locator('[data-reduced-note]').textContent()) ?? '',
          key:
            (await page
              .getByText('Every state of the animation')
              .textContent()) ?? '',
          page: await page.evaluate(() => document.body.innerText),
        }

        // Assert
        expect(words.status).not.toMatch(/press Play/iu)
        expect(words.lead).not.toMatch(/press Play/iu)
        expect(words.note).not.toMatch(/press Play/iu)
        expect(words.key).not.toMatch(/press Play/iu)
        expect(words.page).not.toMatch(/press Play/iu)
        expect(words.status).toContain('arrow keys')
        expect(words.lead).toContain('arrow keys')
        expect(words.key).toContain('arrow keys')
      },
    )

    // protects=Play is off but stays where the keyboard finds it, so that a reader learns why it does nothing; fails_when=
    // Play loses aria-disabled, or becomes a disabled button that Tab skips, or runs the animation; no_claim=the dashed look
    test(
      'Play stays aria-disabled and on the Tab path, and pressing it moves nothing',
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        await openTimeline(page)
        const play = page.getByRole('button', { name: 'Play' })
        await page.getByRole('slider', { name: 'Keyframe 3 of 3' }).focus()

        // Act
        await pressTab(page)
        const isFocused = await play.evaluate(
          (element) => element === document.activeElement,
        )
        await page.keyboard.press('Enter')

        // Assert
        expect(isFocused).toBe(true)
        await expect(play).toHaveAttribute('aria-disabled', 'true')
        await expect(page.locator('[data-effect-phase]')).toHaveText(
          'Reduced motion',
        )
        await expect(page.locator('[data-playhead]')).toHaveAttribute(
          'aria-valuenow',
          '0',
        )
      },
    )

    // protects=the page for a reader of less motion has no violation that axe finds; fails_when=the new words or the
    // thinned lane break a rule (a name, a contrast); no_claim=anything axe does not test, such as the order of the words
    test(
      'the page has no accessibility violation that axe finds when less motion is asked for',
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        await openTimeline(page)

        // Act
        const results = await axeResultsOf(page)

        // Assert
        expect(results.violations).toEqual([])
      },
    )
  })

  // protects=the page has no violation that axe finds at rest, after the playhead was scrubbed, and with a keyframe
  // selected; fails_when=the grip's new place, the thinned lane or the words break a rule; no_claim=what axe does not
  // test, such as the order of the words
  test(
    'the page has no accessibility violation that axe finds at rest, after a scrub and with a keyframe selected',
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await openTimeline(page)
      const atRest = await axeResultsOf(page)
      await page.locator('[data-playhead]').focus()
      await page.keyboard.press('End')
      const afterScrub = await axeResultsOf(page)
      await page.getByRole('slider', { name: 'Keyframe 2 of 3' }).focus()

      // Act
      const withKeyframe = await axeResultsOf(page)

      // Assert
      expect(atRest.violations).toEqual([])
      expect(afterScrub.violations).toEqual([])
      expect(withKeyframe.violations).toEqual([])
    },
  )
})

test.describe('on a phone with a touch screen', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  })

  // protects=a reader who taps the scrubber at the start, the middle and the end of the track sees the grip on the line;
  // fails_when=the grip stands 22 px off the line at the two ends; no_claim=a finger's drag, which the next test holds
  test('the white grip stands on the playhead line at the start, the middle and the end of the track after a tap', async ({
    page,
  }) => {
    // Arrange
    await openTimeline(page)
    const scrubber = (await page.locator('[data-playhead]').boundingBox()) ?? {
      x: 0,
      y: 0,
      width: 0,
      height: 0,
    }
    const track = await placesOnTrack(page)
    const measured: { ms: string | null; offset: number; fromTime: number }[] =
      []

    // Act
    for (const fraction of TRACK_FRACTIONS) {
      await page.touchscreen.tap(
        track.trackLeft + track.trackWidth * fraction,
        scrubber.y + 20,
      )
      const places = await placesOnTrack(page)
      measured.push({
        ms: await page.locator('[data-playhead]').getAttribute('aria-valuenow'),
        offset: Math.abs(places.grip - places.line),
        fromTime: Math.abs(
          places.grip - (track.trackLeft + track.trackWidth * fraction),
        ),
      })
    }

    // Assert
    expect(measured.map((each) => each.ms)).toEqual(['0', '500', '1000'])
    expect(measured.map((each) => each.offset <= 1)).toEqual([true, true, true])
    expect(measured.map((each) => each.fromTime <= 1)).toEqual([
      true,
      true,
      true,
    ])
  })

  // protects=a finger that drags along the scrubber moves the playhead by itself, with the grip on its line and nothing
  // selected; fails_when=the drag selects text, or scrolls the page instead of the playhead, or leaves the grip off the
  // line; no_claim=a drag in another engine, which has no touch protocol to send it through
  test(
    'a finger dragging along the scrubber moves the playhead to where it stops, with the grip on its line and no text selected',
    { tag: '@chromium' },
    async ({ page }) => {
      // Arrange
      await openTimeline(page)
      const scrubber = (await page
        .locator('[data-playhead]')
        .boundingBox()) ?? {
        x: 0,
        y: 0,
        width: 0,
        height: 0,
      }
      const track = await placesOnTrack(page)

      // Act
      await swipe(
        page,
        { x: track.trackLeft + track.trackWidth * 0.1, y: scrubber.y + 20 },
        { x: track.trackWidth * 0.8, y: 0 },
      )
      const places = await placesOnTrack(page)
      const selected = await page.evaluate(
        () => window.getSelection()?.toString() ?? '',
      )

      // Assert
      await expect(page.locator('[data-playhead]')).toHaveAttribute(
        'aria-valuenow',
        '900',
      )
      expect(Math.abs(places.grip - places.line)).toBeLessThanOrEqual(1)
      expect(selected).toBe('')
    },
  )

  // protects=a phone's lane keeps its in-between boxes clear of each other; fails_when=the boxes smear on a 390 px lane;
  // no_claim=the other widths, which the laptop tests hold
  test('on a phone the in-between boxes stand at least 36 px apart and the first and the last are drawn', async ({
    page,
  }) => {
    // Arrange
    await openTimeline(page)

    // Act
    const boxes = await laneBoxes(page)

    // Assert
    expect(boxes.smallestStep).toBeGreaterThanOrEqual(MIN_GHOST_STEP_PX)
    expect(boxes.overlapsOutline).toBe(0)
    expect(boxes.times[0]).toBe(0)
    expect(boxes.times.at(-1)).toBe(1000)
  })

  // protects=the phone's page has no violation that axe finds at rest and after a tap on the scrubber; fails_when=a
  // control or a word of the page breaks a rule at 390 px; no_claim=what axe does not test
  test('the page has no accessibility violation that axe finds on a phone, at rest and after a tap on the scrubber', async ({
    page,
  }) => {
    // Arrange
    await openTimeline(page)
    const atRest = await axeResultsOf(page)
    const scrubber = (await page.locator('[data-playhead]').boundingBox()) ?? {
      x: 0,
      y: 0,
      width: 0,
      height: 0,
    }
    await page.touchscreen.tap(scrubber.x + scrubber.width / 2, scrubber.y + 20)

    // Act
    const afterTap = await axeResultsOf(page)

    // Assert
    expect(atRest.violations).toEqual([])
    expect(afterTap.violations).toEqual([])
  })
})
