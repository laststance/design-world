import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'

/** The four specimens this file measures, by the variant each runs. */
const ARC = '/specimens/arc-motion--card-paths'
const BOUNCE = '/specimens/bounce--three-balls'
const FLIP = '/specimens/card-flip--flashcard'
const EASING = '/specimens/asymmetric-easing--two-panels'

/** The windows a specimen has to hold in: the stage's 342px window, a phone, a tablet and a laptop. */
const WINDOWS = [342, 390, 768, 1280]

/** The page's pixels, as a point. */
type Point = readonly [number, number]

/**
 * Opens a specimen page and waits until its specimen runs: a measure taken before that would pass on an empty page.
 *
 * @param page - The browser's page.
 * @param address - The specimen page's address.
 * @param width - The window's width, or the project's own when left out.
 */
async function openSpecimen(
  page: Page,
  address: string,
  width?: number,
): Promise<void> {
  // A window of a given width keeps the project's height
  if (width !== undefined) {
    await page.setViewportSize({ width, height: 900 })
  }
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Chooses a radio of a static specimen by pressing its label, as a mouse or a finger does: the radio itself is a hidden
 * input that the label covers.
 *
 * @param page - The page.
 * @param words - The words of the choice.
 *
 * @example
 * ```ts
 * await chooseOption(page, 'Four times slower')
 * ```
 */
async function chooseOption(page: Page, words: string): Promise<void> {
  await page.locator('label.opt').filter({ hasText: words }).click()
}

/**
 * Pulls the numbers out of the first `cubic-bezier(...)` in a text, the way a caption or a browser writes it.
 *
 * @param text - A caption, or a timing function as the browser reports it.
 * @returns The four numbers, or an empty list when the text names no such curve.
 *
 * @example
 * ```ts
 * curveNumbers('x: cubic-bezier(0, 0, 0.2, 1), slows') // => [0, 0, 0.2, 1]
 * ```
 */
function curveNumbers(text: string): number[] {
  const found = /cubic-bezier\(([^)]*)\)/u.exec(text)
  // A text with no curve in it gives no numbers
  if (found === null) {
    return []
  }
  return (found[1] ?? '').split(',').map((part) => Number(part.trim()))
}

/**
 * Stops every running animation of the page and sets each at a time of its own timeline: the page then stands where its
 * motion stands at that moment, which a picture or a box can be read at.
 *
 * @param page - The page.
 * @param time - The time in milliseconds, from the start of each animation.
 */
async function scrubTo(page: Page, time: number): Promise<void> {
  await page.evaluate(async (at) => {
    // Each animation of the page is held at the time asked for
    for (const animation of document.getAnimations()) {
      // Only the motion the specimen plays: the radios' own colour fades are no part of it
      if (animation instanceof CSSAnimation) {
        animation.pause()
        animation.currentTime = at
      }
    }
    // Two frames, so that the engine has drawn what the animations now say
    await new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(resolve)
      })
    })
  }, time)
}

/**
 * Reads where the cards of one stage of Arc motion stand: the middle of the card, of the goal, and of each dot.
 *
 * @param page - The page.
 * @param stage - Which stage: 0 straight, 1 arc, 2 one axis.
 * @returns The middles in the page's pixels.
 */
async function middlesOfStage(
  page: Page,
  stage: number,
): Promise<{ card: Point; goal: Point; dots: Point[] }> {
  return page.evaluate((index) => {
    const stages = document.querySelectorAll(
      '[aria-hidden="true"].overflow-hidden',
    )
    const box = stages[index]
    // A page without the stage is a page that did not run
    if (box === undefined) {
      throw new Error('No stage')
    }
    const middle = (element: Element): [number, number] => {
      const rect = element.getBoundingClientRect()
      return [rect.left + rect.width / 2, rect.top + rect.height / 2]
    }
    const card = box.querySelector('.am-y, .am-straight, .am-flat')
    const goal = box.querySelector('.border-dashed')
    // A stage without its card or goal is a page that did not run
    if (card === null || goal === null) {
      throw new Error('No card or goal')
    }
    return {
      card: middle(card),
      goal: middle(goal),
      dots: Array.from(box.querySelectorAll('.rounded-full')).map(middle),
    }
  }, stage)
}

/**
 * Finds the length in milliseconds that the page's first running animation takes.
 *
 * @param page - The page.
 * @returns The duration, in milliseconds.
 */
async function firstDuration(page: Page): Promise<number> {
  return page.evaluate(() => {
    const first = document
      .getAnimations()
      .find((animation) => animation instanceof CSSAnimation)
    const duration = first?.effect?.getComputedTiming().duration
    // An animation that has no length in milliseconds is none the specimen plays
    return typeof duration === 'number' ? duration : -1
  })
}

/**
 * Reads how many milliseconds of its animation the newest running animation of a class has already played.
 *
 * @param page - The page.
 * @param selector - The element that is animated.
 * @returns The time played so far, in milliseconds, or -1 when the element has no animation.
 */
async function playedOf(page: Page, selector: string): Promise<number> {
  return page.evaluate((query) => {
    const element = document.querySelector(query)
    const animation = element?.getAnimations()[0]
    const time = animation?.currentTime
    return typeof time === 'number' ? time : -1
  }, selector)
}

/**
 * Lists the controls of a specimen page whose box is smaller than 44 by 44 pixels, and every page's width overflow.
 *
 * @param page - The page.
 * @returns The names of the controls that are too small, and how far the page is wider than its window.
 */
async function fitOf(
  page: Page,
): Promise<{ small: string[]; overflow: number }> {
  return page.evaluate(() => {
    const controls = Array.from(
      document.querySelectorAll(
        'button, [role="radio"], label.opt, label.switch',
      ),
    )
    const small = controls
      .filter((control) => {
        const rect = control.getBoundingClientRect()
        // An invisible control (the radio inside a label) is the label's own business
        return rect.width > 0 && (rect.width < 44 || rect.height < 44)
      })
      .map((control) => control.textContent?.trim() ?? '')
    const scrollers = [
      document.documentElement,
      ...document.querySelectorAll('main'),
    ]
    const overflow = Math.max(
      ...scrollers.map(
        (scroller) => scroller.scrollWidth - scroller.clientWidth,
      ),
    )
    return { small, overflow }
  })
}

/**
 * Lists every `:hover` rule of the page's style sheets that does not stand under `@media (hover: hover)`, read from the
 * browser's own copy of the rules.
 *
 * @param page - The page.
 * @returns The selectors of the rules that would leave a tapped control lit.
 */
async function hoverRulesOutsideHoverMedia(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found: string[] = []
    const visit = (rules: CSSRuleList, inHoverMedia: boolean): void => {
      // Each rule of the list is a media rule, a style rule or neither
      for (const rule of Array.from(rules)) {
        // A media rule that asks for hover makes the hover rules inside it safe
        if (rule instanceof CSSMediaRule) {
          visit(
            rule.cssRules,
            inHoverMedia || /hover:\s*hover/u.test(rule.conditionText),
          )
        } else if (rule instanceof CSSStyleRule) {
          // A rule with :hover in its selector, outside a hover media query, is the fault
          if (/:hover/u.test(rule.selectorText) && !inHoverMedia) {
            found.push(rule.selectorText)
          }
          visit(rule.cssRules, inHoverMedia)
        }
      }
    }
    // Each style sheet of the page
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        visit(sheet.cssRules, false)
      } catch {
        // A sheet of another origin cannot be read, and the site loads none
      }
    }
    return found
  })
}

/**
 * Lists the text on the page that is smaller than 12 pixels.
 *
 * @param page - The page.
 * @returns The words and size of each such text.
 */
async function textUnder12px(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const small: string[] = []
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
    )
    // Each text node of the page, in order
    for (
      let node = walker.nextNode();
      node !== null;
      node = walker.nextNode()
    ) {
      const parent = node.parentElement
      const words = node.textContent?.trim() ?? ''
      // Only words that are on the screen: a hidden one has no size to judge
      if (
        parent !== null &&
        words !== '' &&
        parent.getClientRects().length > 0
      ) {
        const size = Number.parseFloat(getComputedStyle(parent).fontSize)
        // A text under 12px is the fault
        if (size < 12) {
          small.push(`${words} (${size}px)`)
        }
      }
    }
    return small
  })
}

/** The rules every one of the four specimens is held to, measured on each. */
for (const [name, address] of [
  ['Arc motion', ARC],
  ['Bounce', BOUNCE],
  ['Card flip', FLIP],
  ['Asymmetric easing', EASING],
] as const) {
  test.describe(`${name}: the rules of every specimen`, () => {
    // protects=a tap leaves nothing lit; fails_when=a :hover rule stands outside (hover: hover); no_claim=says nothing about the press or the focus
    test('every hover rule stands under (hover: hover), so that a tap leaves nothing lit', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, address)

      // Act
      const outside = await hoverRulesOutsideHoverMedia(page)

      // Assert
      expect(outside).toEqual([])
    })

    // protects=a phone reader reaches every control with a finger and sees no sideways scroll; fails_when=a control is under 44px or the page is wider than its window at 342, 390, 768 or 1280; no_claim=says nothing about where a finger lands over another element (touch.spec.ts holds that)
    test('every control is 44px and the page is no wider than its window at 342, 390, 768 and 1280', async ({
      page,
    }) => {
      // Each window the specimen has to hold in
      for (const width of WINDOWS) {
        // Arrange
        await openSpecimen(page, address, width)

        // Act
        const fit = await fitOf(page)

        // Assert
        expect(fit.small, `controls under 44px at ${width}`).toEqual([])
        expect(fit.overflow, `overflow at ${width}`).toBeLessThanOrEqual(0)
      }
    })

    // protects=text a reader can read; fails_when=any text on the page is under 12px; no_claim=says nothing about its colour
    test('no text is under 12px', async ({ page }) => {
      // Arrange
      await openSpecimen(page, address)

      // Act
      const small = await textUnder12px(page)

      // Assert
      expect(small).toEqual([])
    })
  })
}

test.describe('Arc motion', () => {
  // protects=the captions say what the cards run; fails_when=a caption names a curve (ease-out, ease-in) that the animation does not use; no_claim=says nothing about how the curve looks
  test('each caption names the timing function its running animation uses, in all four moves', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, ARC, 1280)
    await page.getByRole('radio', { name: 'Move' }).click()

    // Act
    const running = await page.evaluate(() => {
      const timing = (selector: string): string => {
        const element = document.querySelector(selector)
        return element === null
          ? ''
          : getComputedStyle(element).animationTimingFunction
      }
      return {
        count: document
          .getAnimations()
          .filter(
            (animation) =>
              animation instanceof CSSAnimation &&
              animation.playState === 'running',
          ).length,
        straight: timing('.am-straight'),
        across: timing('.am-x'),
        rise: timing('.am-y'),
        flat: timing('.am-flat'),
        captions: Array.from(document.querySelectorAll('code')).map(
          (code) => code.textContent ?? '',
        ),
      }
    })

    // Assert
    expect(running.count).toBe(4)
    expect(running.captions.map(curveNumbers)).toEqual([
      curveNumbers(running.straight),
      curveNumbers(running.across),
      curveNumbers(running.rise),
      curveNumbers(running.flat),
    ])
    expect(curveNumbers(running.across)).toEqual([0, 0, 0.2, 1])
    expect(curveNumbers(running.rise)).toEqual([0.4, 0, 1, 1])
  })

  // protects=the dots are where the cards are after each eighth of their time; fails_when=a dot is off its card's path by half a pixel, which is what a keyword curve named wrongly gave (0.199 against 0.359 at the first dot); no_claim=says nothing about the first and last frame between two dots
  for (const speed of ['Normal', 'Four times slower'] as const) {
    test(`at ${speed}, the card stands on each dot after each eighth of its time on all three stages`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, ARC, 1280)
      await page.getByRole('radio', { name: speed }).click()
      await page.getByRole('radio', { name: 'Move' }).click()
      const duration = await firstDuration(page)

      // After each eighth of the card's time, from the start to the goal
      for (let step = 0; step <= 8; step++) {
        // Act
        await scrubTo(page, (duration * step) / 8)
        const stages = [
          await middlesOfStage(page, 0),
          await middlesOfStage(page, 1),
          await middlesOfStage(page, 2),
        ]

        // Assert
        for (const stage of stages) {
          const dot = stage.dots[step] ?? [Number.NaN, Number.NaN]
          expect(Math.abs(stage.card[0] - dot[0])).toBeLessThanOrEqual(0.5)
          // The one-axis stage has its dots on the card's line, and the others rise: both are the card's own height
          expect(Math.abs(stage.card[1] - dot[1])).toBeLessThanOrEqual(0.5)
        }
      }
      expect(duration).toBe(speed === 'Normal' ? 1000 : 4000)
    })
  }

  // protects=the first dot sits on the card's centre line and the last in the goal; fails_when=a dot is 4px left of the card (dot left 28px against the card's 32px) at any of the four windows; no_claim=says nothing about the dots between
  test('the first dot is on the card and the last dot is in the middle of the dashed goal within 0.5px at 342, 390, 768 and 1280', async ({
    page,
  }) => {
    // Each window the specimen has to hold in
    for (const width of WINDOWS) {
      // Arrange
      await openSpecimen(page, ARC, width)

      // Each of the three stages
      for (let stage = 0; stage < 3; stage++) {
        // Act
        const middles = await middlesOfStage(page, stage)
        const first = middles.dots[0] ?? [Number.NaN, Number.NaN]
        const last = middles.dots[8] ?? [Number.NaN, Number.NaN]

        // Assert
        expect(
          Math.abs(first[0] - middles.card[0]),
          `first dot x, stage ${stage}, ${width}`,
        ).toBeLessThanOrEqual(0.5)
        expect(
          Math.abs(first[1] - middles.card[1]),
          `first dot y, stage ${stage}, ${width}`,
        ).toBeLessThanOrEqual(0.5)
        expect(
          Math.abs(last[0] - middles.goal[0]),
          `last dot x, stage ${stage}, ${width}`,
        ).toBeLessThanOrEqual(0.5)
        expect(
          Math.abs(last[1] - middles.goal[1]),
          `last dot y, stage ${stage}, ${width}`,
        ).toBeLessThanOrEqual(0.5)
      }
    }
  })

  // protects=a second play is one press; fails_when=Replay needs the radio to be changed first, or restarts nothing; no_claim=says nothing about the finger's press
  test('Replay plays the cards again from their start in one press, with the mouse and with Enter and Space', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, ARC, 1280)
    await page.getByRole('radio', { name: 'Four times slower' }).click()
    await page.getByRole('radio', { name: 'Move' }).click()
    await page.waitForTimeout(900)
    const playedBeforeMouse = await playedOf(page, '.am-straight')
    const replay = page.getByRole('button', { name: 'Replay' })

    // Act
    await replay.click()
    const playedAfterMouse = await playedOf(page, '.am-straight')
    await page.waitForTimeout(900)
    await replay.focus()
    await page.keyboard.press('Enter')
    const playedAfterEnter = await playedOf(page, '.am-straight')
    await page.waitForTimeout(900)
    await page.keyboard.press('Space')
    const playedAfterSpace = await playedOf(page, '.am-straight')

    // Assert
    expect(playedBeforeMouse).toBeGreaterThan(800)
    expect(playedAfterMouse).toBeGreaterThanOrEqual(0)
    expect(playedAfterMouse).toBeLessThan(400)
    expect(playedAfterEnter).toBeLessThan(400)
    expect(playedAfterSpace).toBeLessThan(400)
    await expect(replay).toBeFocused()
  })

  // protects=Replay plays the cards at rest too; fails_when=Replay does nothing before the first Move; no_claim=none
  test('Replay at rest plays the cards and the radio says Move', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, ARC, 1280)

    // Act
    await page.getByRole('button', { name: 'Replay' }).click()

    // Assert
    await expect(page.getByRole('radio', { name: 'Move' })).toBeChecked()
    expect(await playedOf(page, '.am-straight')).toBeGreaterThanOrEqual(0)
  })

  // protects=Four times slower makes each move 4000ms and the captions say so; fails_when=the durations stay at 1000 or a caption keeps the old time; no_claim=none
  test('Four times slower makes every card take 4000 ms and each caption names 4000 ms', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, ARC, 1280)

    // Act
    await page.getByRole('radio', { name: 'Four times slower' }).click()
    await page.getByRole('radio', { name: 'Move' }).click()
    const durations = await page.evaluate(() =>
      document
        .getAnimations()
        .filter((animation) => animation instanceof CSSAnimation)
        .map((animation) => animation.effect?.getComputedTiming().duration),
    )
    const text = await page.locator('main').innerText()

    // Assert
    expect(durations).toEqual([4000, 4000, 4000, 4000])
    expect(text).toContain('4000 ms')
    expect(text).not.toContain('1000 ms')
  })

  // protects=axe finds nothing in any state; fails_when=a state has a violation; no_claim=axe reads the arrival of the DOM, not the motion
  test('axe finds nothing on arrival, after Move and at four times slower', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, ARC, 1280)

    // Act
    const arrival = await axeResultsOf(page)
    await page.getByRole('radio', { name: 'Move' }).click()
    const moved = await axeResultsOf(page)
    await page.getByRole('radio', { name: 'Four times slower' }).click()
    const slow = await axeResultsOf(page)

    // Assert
    expect(arrival.violations).toEqual([])
    expect(moved.violations).toEqual([])
    expect(slow.violations).toEqual([])
  })

  test.describe('on a touch screen', () => {
    test.use({ hasTouch: true })

    // protects=a finger plays the cards twice with one tap each; fails_when=a tap on Replay starts nothing; no_claim=none
    test('a tap on Replay plays the cards again from their start', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, ARC, 390)
      await page.getByRole('radio', { name: 'Four times slower' }).tap()
      await page.getByRole('radio', { name: 'Move' }).tap()
      await page.waitForTimeout(900)
      const before = await playedOf(page, '.am-straight')

      // Act
      await page.getByRole('button', { name: 'Replay' }).tap()
      const after = await playedOf(page, '.am-straight')

      // Assert
      expect(before).toBeGreaterThan(800)
      expect(after).toBeLessThan(400)
    })
  })

  test.describe('for a reader who asked for reduced motion', () => {
    test.use({ reducedMotion: 'reduce' })

    // protects=nothing runs and the page says what it does; fails_when=an animation runs, a card stays at the start, or the page keeps the sentence about motion; no_claim=none
    test('Move and Replay put each card at its goal at once, nothing animates and the page says so', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, ARC, 1280)

      // Act
      await page.getByRole('radio', { name: 'Move' }).click()
      await page.getByRole('button', { name: 'Replay' }).click()
      const animations = await page.evaluate(
        () => document.getAnimations().length,
      )
      const stages = [
        await middlesOfStage(page, 0),
        await middlesOfStage(page, 1),
        await middlesOfStage(page, 2),
      ]

      // Assert
      expect(animations).toBe(0)
      // Each card stands at its goal
      for (const stage of stages) {
        expect(Math.abs(stage.card[0] - stage.goal[0])).toBeLessThanOrEqual(0.5)
        expect(Math.abs(stage.card[1] - stage.goal[1])).toBeLessThanOrEqual(0.5)
      }
      await expect(
        page.getByText(
          'Your system asks for reduced motion: Move and Replay put each card at its goal at once.',
        ),
      ).toBeVisible()
      await expect(
        page.getByText('Motion is allowed:', { exact: false }),
      ).toBeHidden()
      await expect(page.getByRole('status')).toHaveText(
        'The cards are at their goals.',
      )
    })
  })
})

test.describe('Bounce', () => {
  // protects=a ball held up is inside its frame; fails_when=a ball stands on or above the frame's top edge at any window; no_claim=says nothing about the rebounds' tops
  test('each ball held up starts inside its frame with room above it at 342, 390, 768 and 1280', async ({
    page,
  }) => {
    // Each window the specimen has to hold in
    for (const width of WINDOWS) {
      // Arrange
      await openSpecimen(page, BOUNCE, width)

      // Act
      const room = await page.evaluate(() =>
        Array.from(
          document.querySelectorAll('[aria-hidden="true"].overflow-hidden'),
        ).map((stage) => {
          const ball = stage.querySelector('.bn-ball')?.getBoundingClientRect()
          return (ball?.top ?? 0) - stage.getBoundingClientRect().top - 1
        }),
      )

      // Assert
      for (const above of room) {
        expect(
          above,
          `room above a held ball at ${width}`,
        ).toBeGreaterThanOrEqual(4)
      }
      expect(room).toHaveLength(3)
    }
  })

  // protects=the captions give the heights the balls use; fails_when=the page says 100, 25, 6 and the ball falls 110, or a rebound peaks off its dashed mark; no_claim=says nothing about the elastic ball's swing
  test('the ball falls the 100px its caption says and each rebound peaks on its dashed mark', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, BOUNCE, 1280)
    const fall = await page.evaluate(() => {
      const stage = document.querySelector(
        '[aria-hidden="true"].overflow-hidden',
      )
      const ball = stage?.querySelector('.bn-ball')?.getBoundingClientRect()
      const floor = stage?.querySelector('.h-0\\.5')?.getBoundingClientRect()
      return (floor?.top ?? 0) - (ball?.bottom ?? 0)
    })
    await page.getByRole('radio', { name: 'Four times slower' }).click()
    await page.getByRole('radio', { name: 'Drop' }).click()

    // Act
    const peaks: number[] = []
    const marks = await page.evaluate(() =>
      Array.from(
        document
          .querySelector('[aria-hidden="true"].overflow-hidden')
          ?.querySelectorAll('.border-dashed') ?? [],
      ).map((mark) => mark.getBoundingClientRect().bottom),
    )
    // The first rebound peaks at 60% of the time and the second at 90%
    for (const share of [0.6, 0.9]) {
      await scrubTo(page, 2400 * share)
      peaks.push(
        await page.evaluate(
          () =>
            document.querySelector('.bn-bounce')?.getBoundingClientRect().top ??
            Number.NaN,
        ),
      )
    }

    // Assert
    expect(fall).toBe(100)
    expect(await page.locator('main').innerText()).toContain(
      'heights 100, 25 and 6.25 px: 2400 ms in all',
    )
    expect(
      Math.abs((peaks[0] ?? Number.NaN) - (marks[0] ?? Number.NaN)),
    ).toBeLessThanOrEqual(0.5)
    expect(
      Math.abs((peaks[1] ?? Number.NaN) - (marks[1] ?? Number.NaN)),
    ).toBeLessThanOrEqual(0.5)
  })

  // protects=the bounce never crosses the line and the elastic ball does, as the captions say; fails_when=the bounce goes below the line or the elastic ball stays above it; no_claim=says nothing about the ease-out ball
  test('the bounce ball never goes below the line and the elastic ball goes 14px below it', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, BOUNCE, 1280)
    await page.getByRole('radio', { name: 'Four times slower' }).click()
    await page.getByRole('radio', { name: 'Drop' }).click()
    let lowestBounce = 0
    let lowestElastic = 0

    // Act
    for (let time = 0; time <= 2800; time += 100) {
      await scrubTo(page, time)
      const [bounce, elastic] = await page.evaluate(() => {
        const below = (selector: string): number => {
          const ball = document.querySelector(selector)?.getBoundingClientRect()
          const floor = document
            .querySelector(selector)
            ?.parentElement?.querySelector('.h-0\\.5')
            ?.getBoundingClientRect()
          return (ball?.bottom ?? 0) - (floor?.top ?? 0)
        }
        return [below('.bn-bounce'), below('.bn-elastic')]
      })
      lowestBounce = Math.max(lowestBounce, bounce ?? 0)
      lowestElastic = Math.max(lowestElastic, elastic ?? 0)
    }

    // Assert
    expect(lowestBounce).toBeLessThanOrEqual(0.5)
    expect(lowestElastic).toBeGreaterThanOrEqual(13)
    expect(lowestElastic).toBeLessThanOrEqual(14.5)
  })

  // protects=the ease-out caption names the curve the ball runs; fails_when=the caption says ease-out and the ball runs cubic-bezier(0, 0, 0.2, 1); no_claim=none
  test('the ease-out caption names the timing function its ball runs', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, BOUNCE, 1280)
    await page.getByRole('radio', { name: 'Drop' }).click()

    // Act
    const [caption, running] = await page.evaluate(() => [
      document.querySelector('code')?.textContent ?? '',
      getComputedStyle(document.querySelector('.bn-ease') ?? document.body)
        .animationTimingFunction,
    ])

    // Assert
    expect(curveNumbers(caption ?? '')).toEqual([0, 0, 0.2, 1])
    expect(curveNumbers(running ?? '')).toEqual(curveNumbers(caption ?? ''))
  })

  // protects=a second drop is one press; fails_when=Replay needs the radio to be changed first; no_claim=none
  test('Replay drops the balls again from the top in one press, with the mouse and with Enter and Space', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, BOUNCE, 1280)
    await page.getByRole('radio', { name: 'Four times slower' }).click()
    await page.getByRole('radio', { name: 'Drop' }).click()
    await page.waitForTimeout(900)
    const before = await playedOf(page, '.bn-bounce')
    const replay = page.getByRole('button', { name: 'Replay' })

    // Act
    await replay.click()
    const afterMouse = await playedOf(page, '.bn-bounce')
    await page.waitForTimeout(900)
    await replay.focus()
    await page.keyboard.press('Enter')
    const afterEnter = await playedOf(page, '.bn-bounce')
    await page.waitForTimeout(900)
    await page.keyboard.press('Space')
    const afterSpace = await playedOf(page, '.bn-bounce')

    // Assert
    expect(before).toBeGreaterThan(800)
    expect(afterMouse).toBeLessThan(400)
    expect(afterEnter).toBeLessThan(400)
    expect(afterSpace).toBeLessThan(400)
    await expect(replay).toBeFocused()
  })

  // protects=Four times slower multiplies the three durations and the captions follow; fails_when=a duration or a caption keeps the old time; no_claim=none
  test('Four times slower makes the three balls take 2400, 2800 and 1200 ms and the captions say so', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, BOUNCE, 1280)

    // Act
    await page.getByRole('radio', { name: 'Four times slower' }).click()
    await page.getByRole('radio', { name: 'Drop' }).click()
    const durations = await page.evaluate(() =>
      document
        .getAnimations()
        .filter((animation) => animation instanceof CSSAnimation)
        .map((animation) => animation.effect?.getComputedTiming().duration),
    )
    const text = await page.locator('main').innerText()

    // Assert
    expect(durations).toEqual([2400, 2800, 1200])
    expect(text).toContain('2400 ms in all')
    expect(text).toContain('2800 ms')
    expect(text).toContain('1200 ms')
  })

  // protects=axe finds nothing in any state; fails_when=a state has a violation; no_claim=none
  test('axe finds nothing on arrival, after Drop and at four times slower', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, BOUNCE, 1280)

    // Act
    const arrival = await axeResultsOf(page)
    await page.getByRole('radio', { name: 'Drop' }).click()
    const dropped = await axeResultsOf(page)
    await page.getByRole('radio', { name: 'Four times slower' }).click()
    const slow = await axeResultsOf(page)

    // Assert
    expect(arrival.violations).toEqual([])
    expect(dropped.violations).toEqual([])
    expect(slow.violations).toEqual([])
  })

  test.describe('on a touch screen', () => {
    test.use({ hasTouch: true })

    // protects=a finger drops the balls twice with one tap each; fails_when=a tap on Replay starts nothing; no_claim=none
    test('a tap on Replay drops the balls again', async ({ page }) => {
      // Arrange
      await openSpecimen(page, BOUNCE, 390)
      await page.getByRole('radio', { name: 'Four times slower' }).tap()
      await page.getByRole('radio', { name: 'Drop' }).tap()
      await page.waitForTimeout(900)
      const before = await playedOf(page, '.bn-bounce')

      // Act
      await page.getByRole('button', { name: 'Replay' }).tap()
      const after = await playedOf(page, '.bn-bounce')

      // Assert
      expect(before).toBeGreaterThan(800)
      expect(after).toBeLessThan(400)
    })
  })

  test.describe('for a reader who asked for reduced motion', () => {
    test.use({ reducedMotion: 'reduce' })

    // protects=nothing runs and the page says what it does; fails_when=an animation runs or a ball stays held up; no_claim=none
    test('Drop and Replay put each ball on the line at once and the page says so', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, BOUNCE, 1280)

      // Act
      await page.getByRole('radio', { name: 'Drop' }).click()
      await page.getByRole('button', { name: 'Replay' }).click()
      const [animations, rests] = await page.evaluate(() => [
        document.getAnimations().length,
        Array.from(
          document.querySelectorAll('[aria-hidden="true"].overflow-hidden'),
        ).map((stage) => {
          const ball = stage.querySelector('.bn-ball')?.getBoundingClientRect()
          const floor = stage.querySelector('.h-0\\.5')?.getBoundingClientRect()
          return (floor?.top ?? 0) - (ball?.bottom ?? 0)
        }),
      ])

      // Assert
      expect(animations).toBe(0)
      expect(rests).toEqual([0, 0, 0])
      await expect(
        page.getByText(
          'Your system asks for reduced motion: Drop and Replay put each ball on the line at once',
          { exact: false },
        ),
      ).toBeVisible()
      await expect(page.getByRole('status')).toHaveText(
        'The balls are on the line.',
      )
    })
  })
})

/** What one frame of a turn of the flashcard shows, read as the page draws it. */
interface TurnFrame {
  /** The milliseconds since the turn was asked for. */
  readonly time: number
  /** The angle of the card in degrees, from 0 (front) to 180 (back). */
  readonly angle: number
  /** The `visibility` the front face has in this frame. */
  readonly front: string
  /** The `visibility` the back face has in this frame. */
  readonly back: string
}

/**
 * Presses the flashcard and reads every animation frame of the turn: the card's angle and the `visibility` each face has
 * in that frame, in the browser's own words. A press again at the given times interrupts the turn.
 *
 * @param page - The page with the flashcard.
 * @param lengthMs - How long to read, from the first press.
 * @param pressesAt - The times, from the first press, at which the card is pressed again.
 * @returns One entry for each frame.
 *
 * @example
 * ```ts
 * const frames = await sampleTurn(page, 900, [250])
 * ```
 */
async function sampleTurn(
  page: Page,
  lengthMs: number,
  pressesAt: readonly number[],
): Promise<TurnFrame[]> {
  return page.evaluate(
    async ({ length, presses }) => {
      const scene = document.querySelector<HTMLElement>('.scene')
      const card = document.querySelector('.card')
      const front = document.querySelector('.front')
      const back = document.querySelector('.back')
      // A page without the flashcard is a page that did not run
      if (scene === null || card === null || front === null || back === null) {
        throw new Error('No flashcard')
      }
      const frames: {
        time: number
        angle: number
        front: string
        back: string
      }[] = []
      const later = [...presses]
      const angleOf = (): number => {
        const transform = getComputedStyle(card).transform
        const matrix =
          transform === 'none' ? new DOMMatrix() : new DOMMatrix(transform)
        return Math.abs((Math.atan2(matrix.m13, matrix.m11) * 180) / Math.PI)
      }
      const first = performance.now()
      scene.click()
      return new Promise<typeof frames>((resolve) => {
        const read = (now: number): void => {
          const time = now - first
          // A press at its time interrupts the turn
          if (later[0] !== undefined && time >= later[0]) {
            scene.click()
            later.shift()
          }
          frames.push({
            time,
            angle: angleOf(),
            front: getComputedStyle(front).visibility,
            back: getComputedStyle(back).visibility,
          })
          // Read on until the length asked for is over
          if (time < length) {
            requestAnimationFrame(read)
          } else {
            resolve(frames)
          }
        }
        requestAnimationFrame(read)
      })
    },
    { length: lengthMs, presses: pressesAt },
  )
}

/**
 * Finds the frames in which neither face is drawn. A face is drawn when it is `visibility: visible` and points at the
 * viewer: the front does while the card is under 90 degrees, the back above. The frames within two degrees of edge-on
 * are left out, since the card is a sliver there and the page says so ("an empty tile").
 *
 * @param frames - The frames {@link sampleTurn} read.
 * @returns The frames with no face drawn.
 */
function blankFrames(frames: readonly TurnFrame[]): TurnFrame[] {
  return frames.filter((frame) => {
    // The sliver at the exact edge-on frame is the one frame that may show nothing
    if (Math.abs(frame.angle - 90) <= 2) {
      return false
    }
    const frontDrawn = frame.angle < 90 && frame.front === 'visible'
    const backDrawn = frame.angle > 90 && frame.back === 'visible'
    return !frontDrawn && !backDrawn
  })
}

/** The fill of the flashcard's front, as red, green and blue. */
const FRONT_FILL: readonly number[] = [20, 36, 58]

/** The fill of the flashcard's front under the pointer (`#1c3150`), as red, green and blue: a click leaves the pointer there. */
const FRONT_HOVER_FILL: readonly number[] = [28, 49, 80]

/** The fill of the flashcard's back, as red, green and blue. */
const BACK_FILL: readonly number[] = [42, 31, 61]

/** The fill of the flashcard's back under the pointer (`#352850`), as red, green and blue. */
const BACK_HOVER_FILL: readonly number[] = [53, 40, 80]

/** How far a channel may stand from a fill and still count as it: antialiasing and the screenshot's colour handling. */
const FILL_TOLERANCE = 6

/**
 * Counts the distinct colours of a picture, read in the page with a canvas, so that no other tool decodes it. A pixel is
 * one 32-bit number, red in its lowest byte (the byte order of every machine that runs these tests).
 *
 * @param page - The page.
 * @param picture - A screenshot.
 * @returns For each colour in the picture, how many pixels have it, by the colour's number.
 */
async function colourHistogramOf(
  page: Page,
  picture: Buffer,
): Promise<Record<string, number>> {
  return page.evaluate(async (base64) => {
    const image = new Image()
    image.src = `data:image/png;base64,${base64}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d')
    // A page that cannot draw cannot read a picture
    if (context === null) {
      throw new Error('The page has no canvas.')
    }
    context.drawImage(image, 0, 0)
    const pixels = new Uint32Array(
      context.getImageData(0, 0, canvas.width, canvas.height).data.buffer,
    )
    const histogram: Record<string, number> = {}
    // Each pixel adds one to the count of its colour
    for (const colour of pixels) {
      histogram[colour] = (histogram[colour] ?? 0) + 1
    }
    return histogram
  }, picture.toString('base64'))
}

/**
 * Tells whether a colour number is within {@link FILL_TOLERANCE} of a fill in each of its three channels.
 *
 * @param colour - The colour as {@link colourHistogramOf} numbers it: red in the lowest byte.
 * @param fill - The fill: red, green and blue.
 * @returns Whether the colour counts as the fill.
 *
 * @example
 * ```ts
 * isFill(0xff3a2414, [20, 36, 58]) // => true
 * ```
 */
function isFill(colour: number, fill: readonly number[]): boolean {
  const channels = [colour & 255, (colour >> 8) & 255, (colour >> 16) & 255]
  return channels.every(
    (channel, index) =>
      Math.abs(channel - (fill[index] ?? Number.NaN)) < FILL_TOLERANCE,
  )
}

/**
 * Adds up the pixels of a histogram that count as a fill.
 *
 * @param histogram - The colours of a picture and their pixels.
 * @param fill - The fill: red, green and blue.
 * @returns The number of pixels of that fill.
 */
function pixelsOfFill(
  histogram: Readonly<Record<string, number>>,
  fill: readonly number[],
): number {
  return Object.entries(histogram)
    .filter(([colour]) => isFill(Number(colour), fill))
    .reduce((total, [, pixels]) => total + pixels, 0)
}

/**
 * Reads the flashcard's angle in degrees from the card's transform: 0 for the front, 180 for the back.
 *
 * @param page - The page with the flashcard.
 * @returns The angle, always positive.
 */
async function cardAngleOf(page: Page): Promise<number> {
  return page.evaluate(() => {
    const card = document.querySelector('.card') ?? document.body
    const transform = getComputedStyle(card).transform
    const matrix =
      transform === 'none' ? new DOMMatrix() : new DOMMatrix(transform)
    return Math.abs((Math.atan2(matrix.m13, matrix.m11) * 180) / Math.PI)
  })
}

/**
 * Counts the pixels of a picture of the flashcard that are the front's fill and the back's, and reads the card's angle.
 *
 * @param page - The page with the flashcard.
 * @param picture - A screenshot of the card.
 * @returns The pixels of the front's blue (20, 36, 58, or 28, 49, 80 under the pointer), of the back's violet (42, 31, 61,
 *   or 53, 40, 80 under the pointer), and the card's angle in degrees.
 */
async function colourCountsOf(
  page: Page,
  picture: Buffer,
): Promise<{ front: number; back: number; angle: number }> {
  const histogram = await colourHistogramOf(page, picture)
  return {
    front:
      pixelsOfFill(histogram, FRONT_FILL) +
      pixelsOfFill(histogram, FRONT_HOVER_FILL),
    back:
      pixelsOfFill(histogram, BACK_FILL) +
      pixelsOfFill(histogram, BACK_HOVER_FILL),
    angle: await cardAngleOf(page),
  }
}

test.describe('Card flip', () => {
  // protects=every frame of the turn draws a face; fails_when=a frame between 90 degrees and the swap of visibility draws neither face (the page was blank for 80ms mid-turn); no_claim=reads the faces' visibility and angle each frame, which the pixel test below confirms
  for (const [label, presses] of [
    ['front to back', []],
    ['an interrupted turn, pressed again at 150 ms', [150]],
    ['an interrupted turn, pressed again at 250 ms', [250]],
    ['an interrupted turn, pressed again at 350 ms', [350]],
    ['an interrupted turn, pressed again at 450 ms', [450]],
    ['a turn pressed twice quickly, at 100 and 200 ms', [100, 200]],
  ] as const) {
    test(`every frame of ${label} draws one of the two faces`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, FLIP, 1280)

      // Act
      const frames = await sampleTurn(page, 1500, presses)

      // Assert
      expect(frames.length).toBeGreaterThan(20)
      expect(blankFrames(frames)).toEqual([])
    })
  }

  // protects=every frame of the turn back draws a face; fails_when=the same gap on the way back; no_claim=none
  test('every frame of the turn back, from the back to the front, draws one of the two faces', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, FLIP, 1280)
    await sampleTurn(page, 900, [])

    // Act
    const frames = await sampleTurn(page, 900, [])

    // Assert
    expect(frames.length).toBeGreaterThan(20)
    expect(blankFrames(frames)).toEqual([])
    expect(frames[0]?.angle).toBeGreaterThan(170)
  })

  // protects=every frame at four times slower draws a face; fails_when=the slowed turn blanks; no_claim=none
  test('every frame of the turn at four times slower draws one of the two faces', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, FLIP, 1280)
    await chooseOption(page, 'Four times slower')

    // Act
    const frames = await sampleTurn(page, 3000, [])

    // Assert
    expect(frames.length).toBeGreaterThan(60)
    expect(blankFrames(frames)).toEqual([])
  })

  // protects=the painted pixels show one face at every angle; fails_when=a frame outside the edge-on neighbourhood paints neither face, in this engine; no_claim=the faces' visibility is forced on here, so that the pixels read only the geometry (the live frames above read the real visibility); in WebKit a screenshot paints both faces at once, since it leaves out the compositor's cull (the video of the page shows the cull), so there the test states that and goes no further
  test('with the turn held at each angle, the pixels of the card show the front before 90 degrees and the back after, and no frame is blank', async ({
    page,
    browserName,
  }) => {
    // Arrange
    await openSpecimen(page, FLIP, 1280)
    await chooseOption(page, 'Four times slower')
    await page.addStyleTag({
      content:
        '.face { visibility: visible !important; transition: none !important; }',
    })
    await page.locator('.scene').scrollIntoViewIfNeeded()
    const box = await page.locator('.scene').boundingBox()
    // A card with no box is a page that did not run
    if (box === null) {
      throw new Error('The card has no box.')
    }
    const clip = {
      x: box.x + 6,
      y: box.y + 6,
      width: box.width - 12,
      height: box.height - 12,
    }
    const atRest = await colourCountsOf(page, await page.screenshot({ clip }))
    // An engine whose screenshots paint the turned-away back over the front at rest cannot read the cull from a picture
    if (atRest.back > 0) {
      expect(browserName).toBe('webkit')
      return
    }
    // The pointer stays on the card, where a click leaves it: a hover that flattened the turning card blanked it there
    await page.locator('.scene').click()
    // The pointer leaves the card: the pixels are read for the turn's geometry, and a card under a pointer is a lighter one
    await page.mouse.move(0, 0)
    const seen: { time: number; angle: number; front: number; back: number }[] =
      []

    // Act
    for (let time = 0; time <= 2400; time += 150) {
      await page.evaluate(async (at) => {
        // Only the turn is held, whatever else animates
        for (const animation of document.getAnimations()) {
          // Only the turn is held: the faces' own transitions are not the question here
          if (
            animation instanceof CSSTransition &&
            animation.transitionProperty === 'transform'
          ) {
            animation.pause()
            animation.currentTime = at
          }
        }
        await new Promise((resolve) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(resolve)
          })
        })
      }, time)
      seen.push({
        time,
        ...(await colourCountsOf(page, await page.screenshot({ clip }))),
      })
    }

    // Assert
    for (const frame of seen) {
      // The sliver within five degrees of edge-on may be thin
      if (Math.abs(frame.angle - 90) > 5) {
        expect(
          frame.front + frame.back,
          `blank at ${frame.time} ms (${frame.angle} degrees)`,
        ).toBeGreaterThan(200)
      }
      // The front is all there is before the edge-on sliver, so the back must be absent
      if (frame.angle < 85) {
        expect(frame.back, `back at ${frame.angle} degrees`).toBe(0)
      }
      // The back is all there is after the sliver, so the front must be absent
      if (frame.angle > 95) {
        expect(frame.front, `front at ${frame.angle} degrees`).toBe(0)
      }
    }
    expect(seen.some((frame) => frame.angle < 10)).toBe(true)
    expect(seen.some((frame) => frame.angle > 170)).toBe(true)
  })

  // protects=the face turned away is not read once the turn is over; fails_when=a settled card keeps its back (or front) in the page for a reader; no_claim=during the turn both stay in the page, which the page says
  test('once the turn is over the face turned away is hidden from the reader, and the other is visible', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, FLIP, 1280)
    const question = page.getByText(
      'At what temperature does water boil at sea level?',
    )
    const answer = page.getByText('100 °C, or 212 °F')
    await expect(question).toBeVisible()
    await expect(answer).toBeHidden()

    // Act
    await page.locator('.scene').click()

    // Assert
    await expect(answer).toBeVisible()
    await expect(question).toBeHidden()
  })

  // protects=Four times slower slows the turn and the page says so; fails_when=the card keeps 600 ms or the sentence keeps 600 ms; no_claim=none
  test('Four times slower turns the card in 2400 ms and the note says 2400 ms', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, FLIP, 1280)
    await chooseOption(page, 'Four times slower')

    // Act
    await page.locator('.scene').click()
    const turn = await page.evaluate(() =>
      document
        .getAnimations()
        .filter(
          (animation) =>
            animation instanceof CSSTransition &&
            animation.transitionProperty === 'transform',
        )
        .map((animation) => animation.effect?.getComputedTiming().duration),
    )
    const text = await page.locator('main').innerText()

    // Assert
    expect(turn).toEqual([2400])
    // The note holds its figure whole with a no-break space between the number and the unit (`DESIGN.md`, "A number stays
    // with its unit, and a short name stays whole"), which `innerText` keeps
    expect(text).toContain('the card turns over in 2400\u00A0ms')
  })

  // protects=the keyboard and a finger turn the card; fails_when=Space on the switch or a tap on the card turns nothing; no_claim=none
  test('Space on the switch turns the card and Space again turns it back', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, FLIP, 1280)
    await page.getByRole('checkbox', { name: 'Show the back' }).focus()

    // Act
    await page.keyboard.press('Space')

    // Assert
    await expect(page.getByText('100 °C, or 212 °F')).toBeVisible()
    await page.keyboard.press('Space')
    await expect(
      page.getByText('At what temperature does water boil at sea level?'),
    ).toBeVisible()
  })

  // protects=a press shows on the card, the switch and a choice; fails_when=the pressed control keeps its shade (filter brightness(1)); no_claim=says nothing about the give, which only a reader without a preference for reduced motion sees
  for (const [name, selector] of [
    ['the card', '.scene'],
    ['the switch', 'label.switch'],
    ['a choice of the speed', 'label.opt'],
  ] as const) {
    test(`a mouse held down on ${name} darkens it with a press shade`, async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, FLIP, 1280)
      const control = page.locator(selector).first()
      const box = await control.boundingBox()
      // A control with no box is a page that did not run
      if (box === null) {
        throw new Error('The control has no box.')
      }
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)

      // Act
      await page.mouse.down()

      // Assert
      await expect
        .poll(async () =>
          control.evaluate((element) => getComputedStyle(element).filter),
        )
        .toBe('brightness(0.82)')
      await page.mouse.up()
    })
  }

  // protects=axe finds nothing in any state; fails_when=a state has a violation; no_claim=none
  test('axe finds nothing on arrival, turned and at four times slower', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, FLIP, 1280)

    // Act
    const arrival = await axeResultsOf(page)
    await page.locator('.scene').click()
    const turned = await axeResultsOf(page)
    await chooseOption(page, 'Four times slower')
    const slow = await axeResultsOf(page)

    // Assert
    expect(arrival.violations).toEqual([])
    expect(turned.violations).toEqual([])
    expect(slow.violations).toEqual([])
  })

  test.describe('on a touch screen', () => {
    test.use({ hasTouch: true })

    // protects=a finger turns the card; fails_when=a tap turns nothing; no_claim=none
    test('a tap on the card shows the back', async ({ page }) => {
      // Arrange
      await openSpecimen(page, FLIP, 390)

      // Act
      await page.locator('.scene').tap()

      // Assert
      await expect(page.getByText('100 °C, or 212 °F')).toBeVisible()
    })
  })

  test.describe('for a reader who asked for reduced motion', () => {
    test.use({ reducedMotion: 'reduce' })

    // protects=nothing turns and the other face shows at once; fails_when=a transition runs or the front stays; no_claim=none
    test('the other face shows at once, with no turn and no animation', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, FLIP, 1280)

      // Act
      const frames = await sampleTurn(page, 100, [])
      const animations = await page.evaluate(
        () => document.getAnimations().length,
      )

      // Assert
      expect(frames[0]?.angle).toBeGreaterThan(179.9)
      expect(frames[0]?.front).toBe('hidden')
      expect(frames[0]?.back).toBe('visible')
      expect(animations).toBe(0)
      await expect(
        page.getByText(
          'Your system asks for reduced motion: the card shows the other face at once',
        ),
      ).toBeVisible()
    })
  })
})

/** What a stage runs on its panel: for each property that moves, its easing and its length in milliseconds. */
type RunningTransitions = {
  property: string
  easing: string
  duration: number
}[]

/**
 * Reads what a stage of Asymmetric easing runs on its panel: the timing function and the length of each property that
 * moves, from the transitions the browser has started.
 *
 * @param page - The page.
 * @param stage - The stage's class, `sym` or `asym`.
 * @returns For each moving property, its easing and its duration in milliseconds.
 */
async function transitionsOf(
  page: Page,
  stage: 'sym' | 'asym',
): Promise<RunningTransitions> {
  return page.evaluate((which) => {
    const panel = document.querySelector(`.stage.${which} .panel`)
    return (panel?.getAnimations() ?? []).flatMap((animation) => {
      const timing = animation.effect?.getTiming()
      return animation instanceof CSSTransition &&
        timing !== undefined &&
        typeof timing.duration === 'number'
        ? [
            {
              property: animation.transitionProperty,
              easing: String(timing.easing),
              duration: timing.duration,
            },
          ]
        : []
    })
  }, stage)
}

/** What a caption line of Asymmetric easing says: a curve and a length. */
interface Caption {
  /** The four numbers of the line's `cubic-bezier()`. */
  readonly curve: number[]
  /** The length the line names, in milliseconds. */
  readonly milliseconds: number
}

/**
 * Reads the curve and the length out of a caption line, such as `in: 250 ms, cubic-bezier(0, 0, 0.2, 1), slows into place`.
 *
 * @param line - One line of a stage's caption.
 * @returns The curve's numbers and the length in milliseconds.
 *
 * @example
 * ```ts
 * captionOf('out: 200 ms, cubic-bezier(0.4, 0, 1, 1), speeds away') // => { curve: [0.4, 0, 1, 1], milliseconds: 200 }
 * ```
 */
function captionOf(line: string | undefined): Caption {
  return {
    curve: curveNumbers(line ?? ''),
    milliseconds: Number(/(\d+) ms/u.exec(line ?? '')?.[1]),
  }
}

/**
 * Reads the lines of the caption under a stage as a reader sees them (what is hidden by `display: none` is left out).
 *
 * @param page - The page.
 * @param stage - The stage's class, `sym` or `asym`.
 * @returns The caption's lines.
 */
async function captionLinesOf(
  page: Page,
  stage: 'sym' | 'asym',
): Promise<string[]> {
  return (await page.locator(`.stage.${stage} ~ .val`).innerText()).split('\n')
}

/**
 * Asserts that a stage's running transitions all run the curve and the length that a caption line names.
 *
 * @param running - What {@link transitionsOf} read: one entry for each property that moves (opacity and transform).
 * @param caption - What the caption line says.
 */
function expectRunsAsCaptioned(
  running: readonly { easing: string; duration: number }[],
  caption: Caption,
): void {
  expect(running.map((entry) => curveNumbers(entry.easing))).toEqual([
    caption.curve,
    caption.curve,
  ])
  expect(running.map((entry) => entry.duration)).toEqual([
    caption.milliseconds,
    caption.milliseconds,
  ])
}

/**
 * Takes the panels out and brings them back, and reads what each stage's transitions run in each direction, right after
 * each press, while they are still running.
 *
 * @param page - The page, with the panels shown.
 * @param factor - How many times slower the speed chosen is: the wait for a transition to end grows with it.
 * @returns The transitions of the symmetric and the asymmetric stage going out and coming in.
 */
async function transitionsBothWays(
  page: Page,
  factor: number,
): Promise<
  Record<'symOut' | 'symIn' | 'asymOut' | 'asymIn', RunningTransitions>
> {
  await chooseOption(page, 'Hidden')
  const symOut = await transitionsOf(page, 'sym')
  const asymOut = await transitionsOf(page, 'asym')
  await page.waitForTimeout(1200 * factor)
  await chooseOption(page, 'Shown')
  const symIn = await transitionsOf(page, 'sym')
  const asymIn = await transitionsOf(page, 'asym')
  return { symOut, symIn, asymOut, asymIn }
}

test.describe('Asymmetric easing', () => {
  // protects=the captions say what the panels run, in each direction; fails_when=a caption names a keyword (ease-out, ease-in) where the transition runs another curve, or a time that is not the transition's; no_claim=says nothing about how the curve feels
  test('the captions name the timing function and the length each panel runs, going out and coming in, at normal speed and at four times slower', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, EASING, 1280)

    // Normal speed first, then four times slower
    for (const [speed, factor] of [
      ['Normal', 1],
      ['Four times slower', 4],
    ] as const) {
      await chooseOption(page, speed)
      await chooseOption(page, 'Shown')
      await page.waitForTimeout(1200 * factor)
      const symCaption = captionOf((await captionLinesOf(page, 'sym'))[0])
      const [entranceLine, exitLine] = await captionLinesOf(page, 'asym')
      const entrance = captionOf(entranceLine)
      const exit = captionOf(exitLine)

      // Act
      const running = await transitionsBothWays(page, factor)

      // Assert
      // Both directions of the symmetric panel run the one curve
      expectRunsAsCaptioned(running.symOut, symCaption)
      expectRunsAsCaptioned(running.symIn, symCaption)
      // The asymmetric panel's first caption line is its entrance and the second its exit
      expectRunsAsCaptioned(running.asymIn, entrance)
      expectRunsAsCaptioned(running.asymOut, exit)
      expect(entrance).toEqual({
        curve: [0, 0, 0.2, 1],
        milliseconds: 250 * factor,
      })
      expect(exit).toEqual({
        curve: [0.4, 0, 1, 1],
        milliseconds: 200 * factor,
      })
    }
  })

  // protects=the three drawings are the curves their captions name; fails_when=a drawn curve is another curve than its caption; no_claim=none
  test('each of the three drawn curves is the cubic-bezier its caption names', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, EASING, 1280)

    // Act
    const figures = await page.evaluate(() =>
      Array.from(document.querySelectorAll('.curve-fig')).map((figure) => ({
        path: figure.querySelector('path.line')?.getAttribute('d') ?? '',
        caption: figure.querySelector('code')?.textContent ?? '',
      })),
    )
    // The drawing is 40 units square from (4, 44) to (44, 4), so a control point (x, y) is ((x - 4) / 40, (44 - y) / 40)
    const drawn = figures.map((figure) => {
      const points = (figure.path.match(/-?\d+(?:\.\d+)?/gu) ?? []).map(Number)
      return [
        ((points[2] ?? 0) - 4) / 40,
        (44 - (points[3] ?? 0)) / 40,
        ((points[4] ?? 0) - 4) / 40,
        (44 - (points[5] ?? 0)) / 40,
      ]
    })

    // Assert
    expect(figures).toHaveLength(3)
    expect(drawn).toEqual(figures.map((figure) => curveNumbers(figure.caption)))
    expect(drawn).toEqual([
      [0.4, 0, 0.2, 1],
      [0, 0, 0.2, 1],
      [0.4, 0, 1, 1],
    ])
  })

  // protects=an empty frame names itself; fails_when=a frame holds no word while its panel is hidden, or changes its size; no_claim=says nothing about the colour of the word
  test('while the panel is Hidden each stage frame carries a word that names it, and keeps its size, at 342, 390, 768 and 1280', async ({
    page,
  }) => {
    // Each window the specimen has to hold in
    for (const width of WINDOWS) {
      // Arrange
      await openSpecimen(page, EASING, width)
      const sizeShown = await page.evaluate(() =>
        Array.from(document.querySelectorAll('.stage')).map((stage) => {
          const rect = stage.getBoundingClientRect()
          return [rect.width, rect.height]
        }),
      )

      // Act
      await chooseOption(page, 'Hidden')
      await page.waitForTimeout(500)
      const frames = await page.evaluate(() =>
        Array.from(document.querySelectorAll('.stage')).map((stage) => {
          const rect = stage.getBoundingClientRect()
          const visibleWords = Array.from(stage.querySelectorAll('.tag, .away'))
            .filter((word) => Number(getComputedStyle(word).opacity) > 0.9)
            .map((word) => word.textContent)
          return { size: [rect.width, rect.height], words: visibleWords }
        }),
      )

      // Assert
      expect(frames.map((frame) => frame.words)).toEqual([
        ['Symmetric', 'Panel hidden'],
        ['Asymmetric', 'Panel hidden'],
      ])
      expect(frames.map((frame) => frame.size)).toEqual(sizeShown)
      expect(frames.map((frame) => frame.size[1])).toEqual([132, 132])
    }
  })

  // protects=the panel can be interrupted; fails_when=a press mid-turn snaps the panel to an end; no_claim=none
  test('pressing Shown while the panel is on its way out turns it round from where it is', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, EASING, 1280)
    await chooseOption(page, 'Four times slower')
    await chooseOption(page, 'Hidden')
    // The way out is held half way along its own timeline, so that a machine that stalls for a second cannot run it out
    // before the press (a wait of 450 ms of the clock left the panel at its end on a loaded iPhone)
    await page.evaluate(() => {
      const panel = document.querySelector('.stage.sym .panel')
      // Each animation of the panel: only the fade of its opacity is held
      for (const animation of panel?.getAnimations() ?? []) {
        // A transition of another property (the slide) goes on by itself
        if (
          animation instanceof CSSTransition &&
          animation.transitionProperty === 'opacity'
        ) {
          animation.pause()
          animation.currentTime =
            Number(animation.effect?.getComputedTiming().duration) / 2
        }
      }
    })

    // Act
    // The press and the two readings stand in one task of the page, so that no stall lies between them
    const { before, after } = await page.evaluate(() => {
      const opacityOf = (): number =>
        Number(
          getComputedStyle(
            document.querySelector('.stage.sym .panel') ?? document.body,
          ).opacity,
        )
      const beforePress = opacityOf()
      document.querySelector<HTMLElement>('label.opt:has(#as-show)')?.click()
      return { before: beforePress, after: opacityOf() }
    })

    // Assert
    expect(before).toBeGreaterThan(0.1)
    expect(before).toBeLessThan(0.9)
    expect(Math.abs(after - before)).toBeLessThan(0.2)
  })

  // protects=a press on a choice shows; fails_when=the pressed choice keeps its shade; no_claim=none
  test('a mouse held down on a choice darkens it with a press shade', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, EASING, 1280)
    const choice = page.locator('label.opt').first()
    const box = await choice.boundingBox()
    // A control with no box is a page that did not run
    if (box === null) {
      throw new Error('The control has no box.')
    }
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)

    // Act
    await page.mouse.down()

    // Assert
    await expect
      .poll(async () =>
        choice.evaluate((element) => getComputedStyle(element).filter),
      )
      .toBe('brightness(0.82)')
    await page.mouse.up()
  })

  // protects=axe finds nothing in any state; fails_when=a state has a violation; no_claim=none
  test('axe finds nothing on arrival, Hidden and at four times slower', async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, EASING, 1280)

    // Act
    const arrival = await axeResultsOf(page)
    await chooseOption(page, 'Hidden')
    const hidden = await axeResultsOf(page)
    await chooseOption(page, 'Four times slower')
    const slow = await axeResultsOf(page)

    // Assert
    expect(arrival.violations).toEqual([])
    expect(hidden.violations).toEqual([])
    expect(slow.violations).toEqual([])
  })

  test.describe('for a reader who asked for reduced motion', () => {
    test.use({ reducedMotion: 'reduce' })

    // protects=the panels switch at once; fails_when=a transition runs; no_claim=none
    test('the panels switch at once in both directions and nothing animates', async ({
      page,
    }) => {
      // Arrange
      await openSpecimen(page, EASING, 1280)

      // Act
      await chooseOption(page, 'Hidden')
      const animations = await page.evaluate(
        () => document.getAnimations().length,
      )
      const opacity = await page.evaluate(() =>
        Number(
          getComputedStyle(
            document.querySelector('.stage.asym .panel') ?? document.body,
          ).opacity,
        ),
      )

      // Assert
      expect(animations).toBe(0)
      expect(opacity).toBe(0)
      await expect(
        page.getByText(
          'Your system asks for reduced motion: the panels switch at once',
        ),
      ).toBeVisible()
    })
  })
})
