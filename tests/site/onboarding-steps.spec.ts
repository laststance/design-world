import { expect, test } from '@playwright/test'
import type { JSHandle, Page } from '@playwright/test'

import { axeResultsOf } from './axe-results.ts'
import { pressTab } from './tab-key.ts'

/**
 * Holds what the four visual reviews of batch 10 (#133) measured on the step-by-step welcome (L4 of #199): every Next,
 * Back and Skip blinked the whole card out and back, because the card was a new element for each step and a new element
 * starts at opacity 0. Each test takes the review's measure (the card's `opacity` on every animation frame, and at
 * each change of the markup, which a loaded machine cannot skip) and wants the card to stay at 1, with the step's words
 * alone arriving, and the heading still taking focus after each press.
 */

/** The page of the welcome specimen, which the tests open on its own. */
const STEPS_PAGE = '/specimens/onboarding--steps'

/** The selector of the card that holds the welcome: the open step's panel, then the notice that takes its place. */
const CARD = '[data-tour-card]'

/** How many presses of Tab the keyboard tests allow before the control they look for must have the focus. */
const MOST_TABS = 10

/**
 * Opens the specimen and waits until its island has run and the first arrival of the words has ended, so that a test
 * starts from a page at rest.
 *
 * @param page - The page.
 */
async function openSteps(page: Page): Promise<void> {
  await page.goto(STEPS_PAGE)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  await expect(page.locator(CARD)).toBeVisible()
  await waitForRest(page)
}

/**
 * Waits until no transition or animation of the page is running.
 *
 * @param page - The page.
 */
async function waitForRest(page: Page): Promise<void> {
  await page.waitForFunction(() => document.getAnimations().length === 0)
}

/** One reading of the card. */
interface CardSample {
  /** The card's `opacity`, or `null` where no card is on the page. */
  readonly opacity: number | null
  /**
   * Where the welcome stands: the card's step (`welcome`, `capture`, …), its notice (`paused`, `skipped`, `done`), or
   * `none` with no card.
   */
  readonly place: string
}

/**
 * Starts reading the card's `opacity`, in the page, in the task of each change of the page's markup and on every
 * animation frame. The reader of the samples is {@link stopSamplingCard}.
 *
 * A change is read in its own task, before any frame is drawn: a card that is a new element reads its first frame
 * there (opacity 0 where it fades in), however few frames a loaded phone draws while it fades (#716).
 *
 * @param page - The page with the specimen open.
 * @returns The handle of the sampler in the page.
 */
async function startSamplingCard(page: Page): Promise<JSHandle> {
  return page.evaluateHandle((cardSelector) => {
    const samples: CardSample[] = []
    let isSampling = true
    const sample = (): void => {
      const card = document.querySelector(cardSelector)
      // A reading with no card at all is a sample of its own: the card went away
      samples.push({
        opacity: card === null ? null : Number(getComputedStyle(card).opacity),
        place:
          card?.getAttribute('data-tour-step') ??
          card?.getAttribute('data-tour-notice') ??
          'none',
      })
    }
    const sampleEachFrame = (): void => {
      sample()
      // The sampler asks for the next frame until it is stopped
      if (isSampling) {
        requestAnimationFrame(sampleEachFrame)
      }
    }
    // Each change of the markup (a new card, a new step's words) is read in the task that made it
    const observer = new MutationObserver(sample)
    observer.observe(document.body, {
      attributes: true,
      characterData: true,
      childList: true,
      subtree: true,
    })
    sampleEachFrame()
    return {
      stop: (): CardSample[] => {
        isSampling = false
        observer.disconnect()
        return samples
      },
    }
  }, CARD)
}

/**
 * Stops the sampler and gives what it read, once the page's transitions have ended.
 *
 * @param page - The page with the specimen open.
 * @param sampler - The handle that {@link startSamplingCard} gave.
 * @returns The card's readings, in order.
 */
async function stopSamplingCard(
  page: Page,
  sampler: JSHandle,
): Promise<CardSample[]> {
  await waitForRest(page)
  return sampler.evaluate((handle: { stop: () => CardSample[] }) =>
    handle.stop(),
  )
}

/**
 * Reads the colours the second progress segment takes on each animation frame while a press goes by, and gives them
 * once the page's transitions have ended.
 *
 * @param page - The page with the specimen open.
 * @param press - The press to make while the segment is read.
 * @returns The segment's `background-color` in each frame, the first and the last of which are its two ends.
 */
async function segmentColoursDuring(
  page: Page,
  press: () => Promise<void>,
): Promise<string[]> {
  const sampler = await page.evaluateHandle((cardSelector) => {
    const colours: string[] = []
    let isSampling = true
    const sample = (): void => {
      const segment = document.querySelectorAll(
        `${cardSelector} [aria-hidden="true"] > span`,
      )[1]
      // A frame with no second segment reads nothing
      if (segment !== undefined) {
        colours.push(getComputedStyle(segment).backgroundColor)
      }
      // The sampler asks for the next frame until it is stopped
      if (isSampling) {
        requestAnimationFrame(sample)
      }
    }
    sample()
    return {
      stop: (): string[] => {
        isSampling = false
        return colours
      },
    }
  }, CARD)
  await press()
  await waitForRest(page)
  return sampler.evaluate((handle: { stop: () => string[] }) => handle.stop())
}

/**
 * Counts, from now on, how many times a heading of the card takes focus.
 *
 * @param page - The page with the specimen open.
 * @returns The handle of the counter in the page; `count` is read with {@link focusCountOf}.
 */
async function startCountingHeadingFocus(page: Page): Promise<JSHandle> {
  return page.evaluateHandle(() => {
    const counter = { count: 0 }
    document.addEventListener('focusin', (event) => {
      // Only a move of focus to the card's heading is counted
      if (
        event.target instanceof HTMLElement &&
        event.target.hasAttribute('data-onboarding-focus')
      ) {
        counter.count += 1
      }
    })
    return counter
  })
}

/**
 * Reads how many times a heading has taken focus since {@link startCountingHeadingFocus}.
 *
 * @param counter - The handle that {@link startCountingHeadingFocus} gave.
 * @returns The count.
 */
async function focusCountOf(counter: JSHandle): Promise<number> {
  return counter.evaluate((handle: { count: number }) => handle.count)
}

/**
 * Presses Tab until the button with the given name has focus, as a keyboard reader does.
 *
 * @param page - The page with the specimen open.
 * @param name - The button's words.
 * @throws When the button has not got focus after {@link MOST_TABS} presses.
 */
async function tabToButton(page: Page, name: string): Promise<void> {
  // Each press moves on one stop, so the loop ends at the control or at the limit
  for (let presses = 0; presses < MOST_TABS; presses += 1) {
    await pressTab(page)
    const isOnButton = await page.evaluate(
      (words) => document.activeElement?.textContent === words,
      name,
    )
    // A press on a button of the card is one the heading must answer
    if (isOnButton) {
      return
    }
  }
  throw new Error(`Tab did not reach the button ${name}.`)
}

/**
 * Reads the lowest opacity of a list of samples, how many of them have no card, and the places the card showed.
 *
 * @param samples - What {@link stopSamplingCard} gave.
 * @returns The lowest opacity read, the count of readings with no card, and the steps and notices the card showed in
 *   order, each once for as long as it stood: proof that the reading covered every swap, whatever the frames drawn.
 */
function lowestOf(samples: CardSample[]): {
  lowest: number
  withoutCard: number
  places: string[]
} {
  const opacities = samples
    .map(({ opacity }) => opacity)
    .filter((opacity) => opacity !== null)
  return {
    lowest: Math.min(...opacities),
    withoutCard: samples.length - opacities.length,
    // A place is listed again only once the card has shown another in between
    places: samples
      .map(({ place }) => place)
      .filter((place, index, places) => place !== places[index - 1]),
  }
}

test.describe('on a laptop with a mouse and a keyboard', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  // protects=a reader who presses Next and Back sees the card stay put while only the step's words change; fails_when=the
  // card is a new element for each step and starts at opacity 0 (the baseline read 1, 0.085, 0.65, 0.92, 1 in about 170
  // ms); no_claim=the look of the words' fade, which a reader judges
  test('the card never drops below full opacity while Next and Back change the step by mouse', async ({
    page,
  }) => {
    // Arrange
    await openSteps(page)
    const sampler = await startSamplingCard(page)

    // Act
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    const reading = lowestOf(await stopSamplingCard(page, sampler))

    // Assert
    await expect(
      page.getByRole('heading', { name: 'Welcome to Quillmark' }),
    ).toBeFocused()
    expect(reading.lowest).toBe(1)
    expect(reading.withoutCard).toBe(0)
    expect(reading.places).toEqual(['welcome', 'capture', 'welcome'])
  })

  // protects=a reader who skips the tour sees the notice take the card's place without the card blinking; fails_when=Skip
  // tour swaps the card for a new element that starts at opacity 0; no_claim=what the notice says
  test('the card never drops below full opacity while Skip tour turns it into the notice', async ({
    page,
  }) => {
    // Arrange
    await openSteps(page)
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await waitForRest(page)
    const sampler = await startSamplingCard(page)

    // Act
    await page.getByRole('button', { name: 'Skip tour' }).click()
    await page.getByRole('button', { name: 'Take the welcome again' }).click()
    const reading = lowestOf(await stopSamplingCard(page, sampler))

    // Assert
    await expect(
      page.getByRole('heading', { name: 'Welcome to Quillmark' }),
    ).toBeFocused()
    expect(reading.lowest).toBe(1)
    expect(reading.withoutCard).toBe(0)
    expect(reading.places).toEqual(['capture', 'skipped', 'welcome'])
  })

  // protects=a reader who closes the welcome for later and brings it back sees one card throughout; fails_when=Close for
  // now or Resume welcome swaps the card for a new element; no_claim=that the step is kept (the unit tests hold it)
  test('the card never drops below full opacity while Close for now and Resume welcome swap its words', async ({
    page,
  }) => {
    // Arrange
    await openSteps(page)
    const sampler = await startSamplingCard(page)

    // Act
    await page.getByRole('button', { name: 'Close for now' }).click()
    await page.getByRole('button', { name: 'Resume welcome' }).click()
    const reading = lowestOf(await stopSamplingCard(page, sampler))

    // Assert
    await expect(
      page.getByRole('heading', { name: 'Welcome to Quillmark' }),
    ).toBeFocused()
    expect(reading.lowest).toBe(1)
    expect(reading.withoutCard).toBe(0)
    expect(reading.places).toEqual(['welcome', 'paused', 'welcome'])
  })

  // protects=a reader who reaches the last step and presses Done sees the card stay while the notice arrives; fails_when=
  // Done or Replay welcome swaps the card for a new element; no_claim=the wording of the last step
  test('the card never drops below full opacity while Done and Replay welcome swap its words', async ({
    page,
  }) => {
    // Arrange
    await openSteps(page)
    const sampler = await startSamplingCard(page)

    // Act
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByRole('button', { name: 'Done' }).click()
    await page.getByRole('button', { name: 'Replay welcome' }).click()
    const reading = lowestOf(await stopSamplingCard(page, sampler))

    // Assert
    await expect(
      page.getByRole('heading', { name: 'Welcome to Quillmark' }),
    ).toBeFocused()
    expect(reading.lowest).toBe(1)
    expect(reading.withoutCard).toBe(0)
    expect(reading.places).toEqual([
      'welcome',
      'capture',
      'sort',
      'find',
      'done',
      'welcome',
    ])
  })

  // protects=a keyboard reader who tabs to Next and presses Enter lands on the new step's heading, once, with the card
  // unchanged; fails_when=the heading is missing after the press or takes focus twice, or the card blinks; no_claim=how
  // a screen reader announces the move (the live region's sentence is held by the unit tests)
  test('Tab to Next and Enter moves focus to the new heading once, with the card at full opacity', async ({
    page,
  }) => {
    // Arrange
    await openSteps(page)
    const counter = await startCountingHeadingFocus(page)
    await tabToButton(page, 'Next')
    const sampler = await startSamplingCard(page)

    // Act
    await page.keyboard.press('Enter')
    const reading = lowestOf(await stopSamplingCard(page, sampler))

    // Assert
    await expect(
      page.getByRole('heading', { name: 'Write a note in one move' }),
    ).toBeFocused()
    expect(await focusCountOf(counter)).toBe(1)
    expect(reading.lowest).toBe(1)
    expect(reading.withoutCard).toBe(0)
  })

  // protects=each press of Back and Next asks for one move of focus, to the heading that the press brought; fails_when=a
  // press moves focus twice (the card remounted and the heading was focused again) or not at all; no_claim=where focus
  // goes on a press that does nothing (Back on step 1: the unit tests hold it)
  test('each press of Next, Back and Skip tour moves focus to a heading exactly once', async ({
    page,
  }) => {
    // Arrange
    await openSteps(page)
    const counter = await startCountingHeadingFocus(page)

    // Act
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    const afterNext = await focusCountOf(counter)
    await page.getByRole('button', { name: 'Back', exact: true }).click()
    const afterBack = await focusCountOf(counter)
    await page.getByRole('button', { name: 'Skip tour' }).click()
    const afterSkip = await focusCountOf(counter)

    // Assert
    expect([afterNext, afterBack, afterSkip]).toEqual([1, 2, 3])
    await expect(
      page.getByRole('heading', { name: 'Welcome skipped' }),
    ).toBeFocused()
  })

  // protects=the progress segment that a press fills takes its colour over a transition instead of arriving filled; fails_when=
  // the segments are new elements that mount already reached, so no colour between the two ends is ever drawn; no_claim=the
  // length or the easing of the transition
  test('the second progress segment passes through colours between its two ends after Next', async ({
    page,
  }) => {
    // Arrange
    await openSteps(page)

    // Act
    const colours = await segmentColoursDuring(page, async () => {
      await page.getByRole('button', { name: 'Next', exact: true }).click()
    })
    const firstColour = colours.at(0)
    const lastColour = colours.at(-1)
    const coloursBetween = colours.filter(
      (colour) => colour !== firstColour && colour !== lastColour,
    )

    // Assert
    expect(firstColour).not.toBe(lastColour)
    expect(coloursBetween.length).toBeGreaterThan(0)
  })

  // protects=a press under no-preference starts the segment's colour transition and the new words' opacity transition, and
  // none on the card; fails_when=the card starts a transition of its own, or the segment or the words start none; no_claim=their duration
  test('Next under no motion preference starts one colour transition on the segment and one opacity transition on the words, and none on the card', async ({
    page,
  }) => {
    // Arrange
    await openSteps(page)

    // Act
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    const running = await page.evaluate((cardSelector) => {
      const card = document.querySelector(cardSelector)
      // The kinds of transition that run on the elements a selector names inside the card
      const transitionsOn = (selector: string): string[] =>
        Array.from(card?.querySelectorAll(selector) ?? [])
          .flatMap((element) => element.getAnimations())
          .map((animation) =>
            animation instanceof CSSTransition
              ? animation.transitionProperty
              : 'not a transition',
          )
          .toSorted()
      return {
        onCard: card?.getAnimations().length ?? -1,
        onWords: transitionsOn('[data-tour-words]'),
        onSegments: transitionsOn('[aria-hidden="true"] > span'),
      }
    }, CARD)

    // Assert
    expect(running.onCard).toBe(0)
    expect(running.onWords).toEqual(['opacity'])
    expect(running.onSegments).toEqual(['background-color'])
  })

  test('the welcome card has no accessibility violation on the first step', async ({
    page,
  }) => {
    // Arrange
    await openSteps(page)

    // Act
    const results = await axeResultsOf(page)

    // Assert
    expect(results.violations).toEqual([])
  })

  test('the welcome card has no accessibility violation on the last step', async ({
    page,
  }) => {
    // Arrange
    await openSteps(page)
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Done' })).toBeVisible()

    // Act
    const results = await axeResultsOf(page)

    // Assert
    expect(results.violations).toEqual([])
  })

  test('the notice after Skip tour has no accessibility violation', async ({
    page,
  }) => {
    // Arrange
    await openSteps(page)
    await page.getByRole('button', { name: 'Skip tour' }).click()
    await expect(
      page.getByRole('heading', { name: 'Welcome skipped' }),
    ).toBeVisible()

    // Act
    const results = await axeResultsOf(page)

    // Assert
    expect(results.violations).toEqual([])
  })

  test('the notice after Close for now has no accessibility violation', async ({
    page,
  }) => {
    // Arrange
    await openSteps(page)
    await page.getByRole('button', { name: 'Close for now' }).click()
    await expect(
      page.getByRole('heading', { name: 'Welcome closed for now' }),
    ).toBeVisible()

    // Act
    const results = await axeResultsOf(page)

    // Assert
    expect(results.violations).toEqual([])
  })

  test('the notice after Done has no accessibility violation', async ({
    page,
  }) => {
    // Arrange
    await openSteps(page)
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByRole('button', { name: 'Next', exact: true }).click()
    await page.getByRole('button', { name: 'Done' }).click()
    await expect(
      page.getByRole('heading', { name: 'You are all set' }),
    ).toBeVisible()

    // Act
    const results = await axeResultsOf(page)

    // Assert
    expect(results.violations).toEqual([])
  })
})

test.describe('with the system asking for less motion', () => {
  test.use({ reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } })

  // protects=a reader who asked for less motion sees no transition on the card, its words or its segments after any
  // press; fails_when=a press starts a transition or an animation under `reduce` (the words' fade or the segment's colour
  // run without `motion-safe:`); no_claim=that the system's setting reaches the page (the browser holds it)
  test('no animation or transition runs on the card, its words or its segments after Next, Back, Close for now, Resume welcome and Skip tour', async ({
    page,
  }) => {
    // Arrange
    await openSteps(page)
    const runningAfter: number[] = []
    const presses = [
      'Next',
      'Back',
      'Close for now',
      'Resume welcome',
      'Skip tour',
    ]

    // Act
    // Each press in turn, counting what runs in the card at once (a style flush is part of the count)
    for (const name of presses) {
      await page.getByRole('button', { name, exact: true }).click()
      runningAfter.push(
        await page.evaluate(
          (cardSelector) =>
            document
              .querySelector(cardSelector)
              ?.getAnimations({ subtree: true }).length ?? -1,
          CARD,
        ),
      )
    }
    const durations = await page.evaluate((cardSelector) => {
      const card = document.querySelector(cardSelector)
      const elements = [
        card,
        ...(card?.querySelectorAll('[data-tour-words], [aria-hidden] > span') ??
          []),
      ]
      return elements.map((element) =>
        element === null
          ? 'missing'
          : getComputedStyle(element).transitionDuration,
      )
    }, CARD)

    // Assert
    expect(runningAfter).toEqual([0, 0, 0, 0, 0])
    expect(new Set(durations)).toEqual(new Set(['0s']))
  })

  // protects=a reader who asked for less motion still sees the colour of the segment change at once; fails_when=the segment
  // keeps its old colour or the words do not change; no_claim=none
  test('Next under less motion changes the step at once, with the heading in focus', async ({
    page,
  }) => {
    // Arrange
    await openSteps(page)

    // Act
    await page.getByRole('button', { name: 'Next', exact: true }).click()

    // Assert
    await expect(
      page.getByRole('heading', { name: 'Write a note in one move' }),
    ).toBeFocused()
    await expect(page.locator(CARD).getByText('Step 2 of 4')).toBeVisible()
  })
})

test.describe('on a phone with a finger', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
  })

  // protects=a reader on a phone who taps Next and Back sees the card stay put; fails_when=the card is a new element for each
  // step; no_claim=that a tap target is 44 px (`touch.spec.ts` holds it)
  test('the card never drops below full opacity while taps on Next and Back change the step', async ({
    page,
  }) => {
    // Arrange
    await openSteps(page)
    const counter = await startCountingHeadingFocus(page)
    const sampler = await startSamplingCard(page)

    // Act
    await page.getByRole('button', { name: 'Next', exact: true }).tap()
    await page.getByRole('button', { name: 'Back', exact: true }).tap()
    const reading = lowestOf(await stopSamplingCard(page, sampler))

    // Assert
    await expect(
      page.getByRole('heading', { name: 'Welcome to Quillmark' }),
    ).toBeFocused()
    expect(await focusCountOf(counter)).toBe(2)
    expect(reading.lowest).toBe(1)
    expect(reading.withoutCard).toBe(0)
  })

  // protects=a reader on a phone who taps Skip tour, Take the welcome again, Close for now and Resume welcome never sees
  // the card drop out; fails_when=a notice is a new element that starts at opacity 0; no_claim=the words of the notices
  test('the card never drops below full opacity while taps on Skip tour and Close for now swap its words', async ({
    page,
  }) => {
    // Arrange
    await openSteps(page)
    const sampler = await startSamplingCard(page)

    // Act
    await page.getByRole('button', { name: 'Skip tour' }).tap()
    await page.getByRole('button', { name: 'Take the welcome again' }).tap()
    await page.getByRole('button', { name: 'Close for now' }).tap()
    await page.getByRole('button', { name: 'Resume welcome' }).tap()
    const reading = lowestOf(await stopSamplingCard(page, sampler))

    // Assert
    expect(reading.lowest).toBe(1)
    expect(reading.withoutCard).toBe(0)
  })

  // protects=a reader on a phone who reaches Done sees the card stay; fails_when=Done swaps the card for a new element;
  // no_claim=none
  test('the card never drops below full opacity while taps carry the reader to Done and back to the first step', async ({
    page,
  }) => {
    // Arrange
    await openSteps(page)
    const sampler = await startSamplingCard(page)

    // Act
    await page.getByRole('button', { name: 'Next', exact: true }).tap()
    await page.getByRole('button', { name: 'Next', exact: true }).tap()
    await page.getByRole('button', { name: 'Next', exact: true }).tap()
    await page.getByRole('button', { name: 'Done' }).tap()
    await page.getByRole('button', { name: 'Replay welcome' }).tap()
    const reading = lowestOf(await stopSamplingCard(page, sampler))

    // Assert
    expect(reading.lowest).toBe(1)
    expect(reading.withoutCard).toBe(0)
  })

  test('the welcome card has no accessibility violation on a phone on any state it reaches', async ({
    page,
  }) => {
    // Arrange
    await openSteps(page)
    const violations: string[] = []

    // Act
    // The open step, the last step, then each notice in turn
    violations.push(
      ...(await axeResultsOf(page)).violations.map(({ id }) => `first:${id}`),
    )
    await page.getByRole('button', { name: 'Skip tour' }).tap()
    violations.push(
      ...(await axeResultsOf(page)).violations.map(({ id }) => `skipped:${id}`),
    )
    await page.getByRole('button', { name: 'Take the welcome again' }).tap()
    await page.getByRole('button', { name: 'Next', exact: true }).tap()
    await page.getByRole('button', { name: 'Next', exact: true }).tap()
    await page.getByRole('button', { name: 'Next', exact: true }).tap()
    violations.push(
      ...(await axeResultsOf(page)).violations.map(({ id }) => `last:${id}`),
    )
    await page.getByRole('button', { name: 'Close for now' }).tap()
    violations.push(
      ...(await axeResultsOf(page)).violations.map(({ id }) => `closed:${id}`),
    )
    await page.getByRole('button', { name: 'Resume welcome' }).tap()
    await page.getByRole('button', { name: 'Done' }).tap()
    violations.push(
      ...(await axeResultsOf(page)).violations.map(({ id }) => `done:${id}`),
    )

    // Assert
    expect(violations).toEqual([])
  })
})
