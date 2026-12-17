import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { entryStates } from './content-state.ts'
import { swappedIn } from './page-swap.ts'

/** The longest a reduced-motion animation lasts: theme.css turns transitions off and cuts animations to 0.01 ms. */
const INSTANT_MS = 0.01

/**
 * Starts recording the animations and transitions the page runs in time: their name and duration. Each frame notes what
 * runs on it, and each CSS animation is noted as it starts too (`animationstart`, its duration from the element's
 * computed `animation-duration`): a loaded runner draws no frame for a quarter of a second around a page's swap, and in
 * WebKit 27.2 the next page's 180 ms fade-in (`site-content-in`) started and ended between two frames, so that no frame
 * named it, while the engine sent both its events (#912). A transition or a script's animation sends no such event and is
 * read from the frames alone.
 *
 * An animation that a scroll drives (`animation-timeline: view()` or `scroll()`, a timeline with a `source`) is left out:
 * it is a state of where a box stands, which holds for a reader who asked for less motion too (DESIGN.md, "Focus and
 * motion"), and its duration is no time (Firefox gives a row of the page tree 4,310 ms, Chromium and WebKit `4.31%`).
 *
 * @param page - The page.
 */
async function startRecordingAnimations(page: Page): Promise<void> {
  await page.evaluate(() => {
    const seen = new Set<string>()
    Reflect.set(window, 'recordedAnimations', seen)
    document.addEventListener(
      'animationstart',
      (started) => {
        const style =
          started.target instanceof Element
            ? getComputedStyle(started.target, started.pseudoElement || null)
            : null
        const place =
          style?.animationName.split(', ').indexOf(started.animationName) ?? -1
        const valueAt = (list: string): string => {
          const values = list.split(', ')
          return values[place % values.length] ?? ''
        }
        // An animation the style no longer names, or one that a scroll drives, keeps no time to note
        if (
          style === null ||
          place < 0 ||
          (valueAt(style.getPropertyValue('animation-timeline')) || 'auto') !==
            'auto'
        ) {
          return
        }
        const duration = valueAt(style.animationDuration)
        const durationMs = duration.endsWith('ms')
          ? Number.parseFloat(duration)
          : Number.parseFloat(duration) * 1000
        seen.add(
          `${started.animationName}:${String(Number(durationMs.toFixed(2)))}`,
        )
      },
      { capture: true },
    )
    const record = (): void => {
      // Whatever runs on this frame in time is noted once, by its name and duration, however many frames it lasts
      for (const animation of document.getAnimations()) {
        // An animation that a scroll drives keeps no time: the scroll is its clock
        if (animation.timeline && 'source' in animation.timeline) {
          continue
        }
        const name =
          animation instanceof CSSAnimation
            ? animation.animationName
            : animation instanceof CSSTransition
              ? animation.transitionProperty
              : animation.id || 'script'
        seen.add(`${name}:${animation.effect?.getComputedTiming().duration}`)
      }
      requestAnimationFrame(record)
    }
    requestAnimationFrame(record)
  })
}

/**
 * Reads what {@link startRecordingAnimations} recorded.
 *
 * @param page - The page.
 * @returns Each animation or transition seen, as `name:durationMs`.
 */
async function recordedAnimations(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const seen: unknown = Reflect.get(window, 'recordedAnimations')
    return seen instanceof Set ? [...seen].map(String) : []
  })
}

/**
 * Picks the movements out of what {@link startRecordingAnimations} recorded: each one that lasts longer than an instant.
 *
 * A duration that is no number of milliseconds counts as a movement too, so that nothing passes because `Number()` cannot
 * read it: Chromium and WebKit give an animation that a scroll drives a share of the scroll (`23%`) for its duration.
 *
 * Called by the reduced-motion tests: the two on the site's own pages expect none, and the one on the page built wrong
 * expects one.
 *
 * @param animations - What the recorder saw, as `name:durationMs`.
 * @returns The ones that last longer than {@link INSTANT_MS}, or whose duration is no number.
 *
 * @example
 * ```ts
 * movementsIn(['site-arrive:0.01', 'wrong-slide:300', 'row:23%']) // => ['wrong-slide:300', 'row:23%']
 * ```
 */
function movementsIn(animations: string[]): string[] {
  return animations.filter(
    (animation) => !(Number(animation.split(':').at(-1)) <= INSTANT_MS),
  )
}

/**
 * Waits until every animation and transition the page is running has ended, and for two frames more, so that the
 * recorder has seen whatever those ends started.
 *
 * @param page - The page.
 */
async function animationsEnded(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await Promise.allSettled(
      document
        .getAnimations()
        // Only what is drawn is waited for: on an iPhone, WebKit never settles `finished` of a
        // transition on an element that is not shown, and the test ran out of time. An animation that a scroll drives (a
        // row of the page tree under its names) never ends on a clock, so it is not waited for either
        .filter(
          (animation) =>
            animation.effect instanceof KeyframeEffect &&
            animation.effect.target?.checkVisibility() === true &&
            !(animation.timeline && 'source' in animation.timeline),
        )
        .map(async (animation) => animation.finished),
    )
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          resolve()
        })
      })
    })
  })
}

/**
 * The slowdown that the claim of the page-change test is made at: a machine six times slower than the reference below,
 * where the transition's pictures run long beside the work of the change.
 */
const SLOWDOWN_FROM_REFERENCE = 6

/**
 * How long {@link timeWorkOfAPageChange} takes on the reference machine, in ms: an Apple-silicon laptop, 7.0 to 8.0 ms
 * over eight runs on the entry page of Drawer. The page change took 254 to 283 ms there at a throttle of six, and 1099
 * ms on a runner of CI. A runner is a slower machine, so a throttle of six on it is more than six times slower than the
 * laptop: the claim of the test depended on the machine it ran on. On 2026-12-10 the change took 590 to 680 ms on the
 * laptop at a throttle of six, five full style recalculations of the page's 1,800 elements, a third of it the page
 * tree's rows under their scroll-driven animation (#635, #643), and a runner 7.6 times slower than the laptop took 1006
 * ms: the test reads its promise from the page's frames and keeps the time as a line of the log, no bound.
 */
const REFERENCE_WORK_MS = 7

/**
 * Times the work that a page change does on the page's main thread: reading the page's markup again, building a copy
 * of its content, and laying it out. A change of page is that work (Astro fetches the next page's markup, parses it,
 * swaps its content in and lays it out), so how long this takes is how fast the machine does the work of a change.
 *
 * Called by the page-change test before it throttles the CPU, to throttle by what the machine needs and not by a fixed
 * number. The page is left as it was.
 *
 * @param page - The page, with its content in place.
 * @returns The smallest of seven runs, in ms: the least disturbed by the other jobs of a shared machine.
 */
async function timeWorkOfAPageChange(page: Page): Promise<number> {
  return page.evaluate(() => {
    const runs: number[] = []
    // Seven runs: the first warms the parser, and the smallest is the one the machine itself set
    for (let run = 0; run < 7; run += 1) {
      const start = performance.now()
      const parsed = new DOMParser().parseFromString(
        document.documentElement.outerHTML,
        'text/html',
      )
      const copy = document.importNode(parsed.body, true)
      copy.style.position = 'absolute'
      copy.style.visibility = 'hidden'
      document.documentElement.append(copy)
      copy.getBoundingClientRect()
      copy.remove()
      runs.push(performance.now() - start)
    }
    return Math.min(...runs)
  })
}

test.describe('for a reader who asked for reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('nothing of the site moves when the stage switches variant', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/atlas/components/drawer')
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-phase',
      'ready',
    )
    await startRecordingAnimations(page)

    // Act
    await page.getByRole('tab', { name: 'Push' }).click()
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-phase',
      'ready',
    )
    await animationsEnded(page)
    const animations = await recordedAnimations(page)

    // Assert
    expect(movementsIn(animations)).toEqual([])
  })

  test('nothing of the site moves on a navigation between documentation pages', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/atlas/components/drawer')
    await startRecordingAnimations(page)

    // Act
    await page
      .locator('.entry-near')
      .getByRole('link', { name: 'Modal' })
      .click()
    await expect(page).toHaveURL('/atlas/components/modal')
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-phase',
      'ready',
    )
    await animationsEnded(page)
    const animations = await recordedAnimations(page)

    // Assert
    expect(movementsIn(animations)).toEqual([])
  })

  // protects=the two tests above fail on a movement in time and on nothing else; fails_when=the recorder misses an
  // animation that lasts, or counts one that a scroll drives (#705: Firefox gives the page tree's rows a duration in ms);
  // seam=a page built wrong in one way, beside a part whose look follows a scroll as the page tree's rows do
  test('a block that slides over 300 ms counts as a movement, and a shade that follows a scroll does not', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/atlas/components/drawer')
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-phase',
      'ready',
    )
    // The slide escapes the theme's rule for this reader (its selector outranks `*`), as a fault of a style sheet would
    await page.addStyleTag({
      content: `
        @keyframes wrong-slide { from { translate: 0 28px; } }
        @keyframes scroll-shade { from, to { opacity: 0.5; } }
        .wrong-slide { animation: wrong-slide 300ms linear !important; }
        .shade-scroller { height: 40px; overflow: auto; }
        .shade-scroller > p {
          height: 120px;
          animation-name: scroll-shade;
          animation-timeline: scroll(nearest block);
        }
      `,
    })
    await startRecordingAnimations(page)

    // Act
    await page.evaluate(() => {
      const slide = document.createElement('p')
      slide.className = 'wrong-slide'
      slide.textContent = 'Slides in over 300 ms'
      const scroller = document.createElement('div')
      scroller.className = 'shade-scroller'
      scroller.append(document.createElement('p'))
      document.body.append(slide, scroller)
    })
    await animationsEnded(page)
    const animations = await recordedAnimations(page)
    const drivenByAScroll = await page.evaluate(() =>
      document.getAnimations().flatMap((animation) =>
        // Only the shade, and only on a timeline that a scroll drives
        animation instanceof CSSAnimation &&
        animation.animationName === 'scroll-shade' &&
        animation.timeline &&
        'source' in animation.timeline
          ? [animation.animationName]
          : [],
      ),
    )

    // Assert
    // The page ran the shade on its scroll, and the recorder named the slide alone
    expect({ drivenByAScroll, movements: movementsIn(animations) }).toEqual({
      drivenByAScroll: ['scroll-shade'],
      movements: ['wrong-slide:300'],
    })
  })

  // protects=the recorder notes an animation that runs wholly between two frames, as the next page's fade-in does in
  // WebKit 27.2 on a loaded runner (#912: no frame named site-content-in, though the engine sent its start and its end);
  // fails_when=the recorder reads the frames alone; no_claim=what a frame draws, which the films of #912 judged
  test('an animation whose whole life passes before a frame is drawn is still recorded, by the event that starts it', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/atlas/components/drawer')
    await animationsEnded(page)
    await page.addStyleTag({
      content: `
        @keyframes between-frames { from { opacity: 0.5; } }
        .between-frames { animation: between-frames 40ms -1s !important; }
      `,
    })
    await startRecordingAnimations(page)

    // Act
    // The animation began a second ago and lasted 40 ms: it is over before any frame draws it, as on a stalled runner
    await page.evaluate(async () => {
      const block = document.createElement('p')
      block.className = 'between-frames'
      block.textContent = 'Over before its first frame'
      const ended = new Promise((resolve) => {
        block.addEventListener('animationend', resolve, { once: true })
      })
      document.body.append(block)
      await ended
    })
    await animationsEnded(page)
    const animations = await recordedAnimations(page)
    const runningNow = await page.evaluate(() =>
      document
        .getAnimations()
        .some(
          (animation) =>
            animation instanceof CSSAnimation &&
            animation.animationName === 'between-frames',
        ),
    )

    // Assert
    expect({
      runningNow,
      recorded: animations.includes('between-frames:40'),
    }).toEqual({
      runningNow: false,
      recorded: true,
    })
  })

  test('a button still darkens under the press, which is a state and no movement, but what is on it keeps its size', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/atlas/components/drawer')
    const search = page
      .locator('[data-blume-header]')
      .getByRole('button', { name: 'Search' })

    // Act
    await search.hover()
    await page.mouse.down()
    const underPress = await search.evaluate((button) => ({
      face: getComputedStyle(button).filter,
      content: button.firstElementChild
        ? getComputedStyle(button.firstElementChild).scale
        : 'nothing on it',
    }))
    // The press is called off: the pointer leaves the button before it lets go
    await page.mouse.move(0, 400)
    await page.mouse.up()

    // Assert
    expect(underPress).toEqual({ face: 'brightness(0.82)', content: 'none' })
  })
})

test.describe('for a reader who welcomes motion', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('a navigation takes the page away, brings the next one in block by block, and keeps the top bar still', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/atlas/components/drawer')
    await animationsEnded(page)
    await startRecordingAnimations(page)

    // Act
    await page
      .locator('.entry-near')
      .getByRole('link', { name: 'Modal' })
      .click()
    await expect(page).toHaveURL('/atlas/components/modal')

    // Assert
    await expect
      .poll(async () => recordedAnimations(page))
      .toEqual(
        expect.arrayContaining([
          'site-content-out:160',
          'site-content-in:180',
          'site-arrive:620',
        ]),
      )
    await animationsEnded(page)
    const animations = await recordedAnimations(page)
    expect(
      animations.some((animation) => animation.includes('site-header')),
    ).toBe(false)
  })

  test(
    'on a machine six times slower a page change keeps no press waiting for its pictures: the next page takes a press from the first frame it is there, while the transition still runs',
    { tag: '@chromium' },
    async ({ page, context }) => {
      // Arrange
      await page.setViewportSize({ width: 1280, height: 720 })
      await page.goto('/atlas/components/drawer')
      await expect(page.locator('.stage-view')).toHaveAttribute(
        'data-phase',
        'ready',
      )
      await animationsEnded(page)
      // The throttle makes this machine six times slower than the reference, whatever it is: a runner that is four times
      // slower than the reference is throttled by one and a half, so that the claim does not depend on the runner's speed
      const workMs = await timeWorkOfAPageChange(page)
      const rate = Math.min(
        24,
        Math.max(1, (SLOWDOWN_FROM_REFERENCE * REFERENCE_WORK_MS) / workMs),
      )
      const devtools = await context.newCDPSession(page)
      await devtools.send('Emulation.setCPUThrottlingRate', { rate })
      await page.evaluate(() => {
        const frames: string[] = []
        Reflect.set(window, 'framesSinceThePress', frames)
        let pressedAt = 0
        document.addEventListener(
          'click',
          () => {
            pressedAt = performance.now()
          },
          { capture: true, once: true },
        )
        const look = (): void => {
          // From the press on, each frame notes the page it shows, whether a control of its content would take a
          // press, and whether a picture of the transition is still on its way
          if (pressedAt > 0) {
            const control = document.querySelector(
              '#blume-content .stage-bar .stage-tool',
            )
            const box = control?.getBoundingClientRect()
            const hit =
              box === undefined
                ? null
                : document.elementFromPoint(
                    box.x + box.width / 2,
                    box.y + box.height / 2,
                  )
            const isPictureOnItsWay = document
              .getAnimations()
              .some(
                (animation) =>
                  animation.effect instanceof KeyframeEffect &&
                  (animation.effect.pseudoElement ?? '').startsWith(
                    '::view-transition',
                  ),
              )
            frames.push(
              [
                Math.round(performance.now() - pressedAt),
                location.pathname,
                control?.contains(hit) === true ? 'takes a press' : 'no press',
                isPictureOnItsWay ? 'pictures' : 'no picture',
              ].join(' | '),
            )
          }
          requestAnimationFrame(look)
        }
        requestAnimationFrame(look)
      })

      // Act
      await page
        .locator('.entry-near')
        .getByRole('link', { name: 'Modal' })
        .click()
      await expect(page).toHaveURL('/atlas/components/modal')
      await animationsEnded(page)
      const frames = await page.evaluate(() => {
        const noted: unknown = Reflect.get(window, 'framesSinceThePress')
        return Array.isArray(noted) ? noted.map(String) : []
      })
      const framesOfTheNextPage = frames.filter((frame) =>
        frame.includes(' | /atlas/components/modal | '),
      )
      const framesWithoutAPress = framesOfTheNextPage.filter((frame) =>
        frame.includes(' | no press | '),
      )
      const framesWithPictures = framesOfTheNextPage.filter((frame) =>
        frame.endsWith(' | pictures'),
      )
      const [firstFrameOfTheNextPage = ''] = framesOfTheNextPage
      const msFromThePressToTheNextPage = Number.parseInt(
        firstFrameOfTheNextPage,
        10,
      )
      const cost = `the machine did the work of a page change in ${workMs.toFixed(1)} ms (the reference: ${REFERENCE_WORK_MS} ms), so the CPU was throttled by ${rate.toFixed(2)}; the next page took a press ${msFromThePressToTheNextPage} ms after the press on the link; its pictures ran for ${framesWithPictures.length} frames more`
      test.info().annotations.push({
        type: 'cost of a page change at a sixth of the speed',
        description: cost,
      })
      // The line goes to the log of CI too, where the report is kept only when a test fails
      console.info(cost)

      // Assert
      // The promise is read from the page's own frames, whatever the runner's speed: the next page is there while the
      // pictures still run, and each of its frames takes a press. The time the line above reports is no bound: on the CI
      // runner at 4 workers it ran from 537 to 1,959 ms with the throttle at 1, so a wall-clock second fails about half
      // the runs by the load alone (#635); a budget of the change's work that no load moves is #643's
      expect(framesWithPictures.length).toBeGreaterThan(0)
      expect(framesWithoutAPress).toEqual([])
    },
  )

  test('on a direct visit each block of the Components index rises 28 px into place over 620 ms, the next one 45 ms after the one before it', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    // One row for each entry of the area: the first starts 175 ms in, each next one 45 ms after the one before it,
    // and none later than the 380 ms at which the last block starts
    const rows = entryStates()
      .filter(({ area }) => area === 'components')
      .map(
        (_entry, row) =>
          `li: 0.62s after ${Math.min(175 + 45 * row, 380) / 1000}s, cubic-bezier(0.16, 1, 0.3, 1)`,
      )

    // Act
    await page.goto('/atlas/components')
    const arrival = await page.evaluate(() => {
      // The keyframes of the arrival, wherever a style sheet holds them
      const framesIn = (rules: CSSRuleList): string[] =>
        [...rules].flatMap((rule) => {
          // A keyframes rule holds frames and no rules to look in; it counts only when it is the arrival's
          if (rule instanceof CSSKeyframesRule) {
            return rule.name === 'site-arrive'
              ? [...rule.cssRules].map((frame) => frame.cssText)
              : []
          }
          return rule instanceof CSSGroupingRule ? framesIn(rule.cssRules) : []
        })
      return {
        // Each block that arrives, in the page's order, with how long it takes and when it starts
        blocks: [...document.querySelectorAll('#blume-content *')].flatMap(
          (block) => {
            const style = getComputedStyle(block)
            return style.animationName === 'site-arrive'
              ? [
                  `${block.localName}: ${style.animationDuration} after ${style.animationDelay}, ${style.animationTimingFunction}`,
                ]
              : []
          },
        ),
        frames: [...document.styleSheets].flatMap((sheet) =>
          framesIn(sheet.cssRules),
        ),
      }
    })

    // Assert
    expect(arrival).toEqual({
      blocks: [
        'nav: 0.62s after 0.04s, cubic-bezier(0.16, 1, 0.3, 1)',
        'p: 0.62s after 0.085s, cubic-bezier(0.16, 1, 0.3, 1)',
        ...rows,
        'div: 0.62s after 0.38s, cubic-bezier(0.16, 1, 0.3, 1)',
      ],
      frames: ['0% { opacity: 0; translate: 0px 28px; }'],
    })
  })

  test("opening an entry from its row carries the row's title to the page's title: both bear one name", async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/atlas/components')
    const rowTitle = page
      .getByRole('main')
      .getByRole('link', { name: 'Drawer', exact: true })
    const nameOnRow = await rowTitle
      .locator('.row-title')
      .evaluate((title) => getComputedStyle(title).viewTransitionName)

    // Act
    await rowTitle.click()
    // The router's swap of an index of many rows ends before the address is read: Astro changes it in the same step (#1101)
    await swappedIn(page, '/atlas/components/drawer')
    await expect(page).toHaveURL('/atlas/components/drawer')
    const nameOnPage = await page
      .getByRole('heading', { level: 1, name: 'Drawer' })
      .evaluate((title) => getComputedStyle(title).viewTransitionName)

    // Assert
    expect([nameOnRow, nameOnPage]).toEqual([
      'entry-title-drawer',
      'entry-title-drawer',
    ])
  })

  // Test coverage audit of the ship workflow, pass 1.
  // Value: protects=opening Drawer from its row on the Components index moves the row's title to the page's title
  // over 480 ms (DESIGN.md); fails_when=the names differ, or a second rendered element on either page carries
  // entry-title-drawer, so that Chromium skips the transition or leaves the title out of it; why_new=the test above
  // compares the two computed names only, which can be equal while the browser runs no transition for them;
  // seam=none; no_claim=Chromium only; it checks that the title's own group animation ran for 480 ms, not where it
  // starts or lands
  test("opening an entry from its row moves the row's title to the page's title over 480 ms", async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/atlas/components')
    await animationsEnded(page)
    await startRecordingAnimations(page)

    // Act
    await page
      .getByRole('main')
      .getByRole('link', { name: 'Drawer', exact: true })
      .click()
    // The router's swap of an index of many rows ends before the address is read: Astro changes it in the same step (#1101)
    await swappedIn(page, '/atlas/components/drawer')
    await expect(page).toHaveURL('/atlas/components/drawer')

    // Assert
    await expect
      .poll(async () => recordedAnimations(page))
      .toEqual(
        expect.arrayContaining([
          '-ua-view-transition-group-anim-entry-title-drawer:480',
        ]),
      )
  })

  // protects=a shared title name stands on one front door only: the Atlas's tile carries the area's name to the title of
  // the area's index, and the home page's row for the same area carries none; fails_when=the home page's rows carry the
  // name again, so that a move from the home page to the Atlas shows the thirteen names crossing the headline, or the
  // Atlas's tile loses it; no_claim=the travelling itself is judged on video
  test("the area's name stands on the Atlas's tile and not on the home page's row, and the tile carries it to the title of the area's index", async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/')
    const nameOnRow = await page
      .getByRole('main')
      .getByRole('link', { name: 'Components', exact: true })
      .locator('.row-title')
      .evaluate((title) => getComputedStyle(title).viewTransitionName)

    // Act
    await page.goto('/atlas')
    const tile = page.locator('[data-atlas-page] a[href="/atlas/components"]')
    const nameOnTile = await tile
      .first()
      .evaluate(
        (link) =>
          [link, ...link.querySelectorAll('*')]
            .map((element) => getComputedStyle(element).viewTransitionName)
            .find((name) => name !== 'none') ?? 'none',
      )
    await tile.first().click()
    // The router's swap of an index of many rows ends before the address is read: Astro changes it in the same step (#1101)
    await swappedIn(page, '/atlas/components')
    await expect(page).toHaveURL('/atlas/components')
    const nameOnPage = await page
      .getByRole('heading', { level: 1, name: 'Components' })
      .evaluate((title) => getComputedStyle(title).viewTransitionName)

    // Assert
    expect([nameOnRow, nameOnTile, nameOnPage]).toEqual([
      'none',
      'area-title-components',
      'area-title-components',
    ])
  })

  test("the home page's words that lead into its list rise in after the list's heading and before its rows, block by block", async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    const article = page.locator('#blume-content article')

    // Act
    await page.goto('/')
    const arrivals = await Promise.all(
      [
        article.getByRole('heading', { level: 2, name: 'Atlas' }),
        article.getByText(
          'Choose an area to find a pattern. On an entry page, read what the thing is used for and its checks.',
          { exact: true },
        ),
        article.locator('.link-rows > li').first(),
      ].map(async (block) =>
        block.evaluate((element) => {
          const style = getComputedStyle(element)
          return `${style.animationName} after ${style.animationDelay}`
        }),
      ),
    )

    // Assert
    expect(arrivals).toEqual([
      'site-arrive after 0.13s',
      'site-arrive after 0.175s',
      'site-arrive after 0.22s',
    ])
  })

  test('a switch to a later variant slides the stage as a strip, and a switch back slides it the other way', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/atlas/components/drawer')
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-phase',
      'ready',
    )
    await animationsEnded(page)
    await startRecordingAnimations(page)

    // Act
    await page.getByRole('tab', { name: 'Push' }).click()
    await expect
      .poll(async () => recordedAnimations(page))
      .toContain('entry-stage-in:240')
    await animationsEnded(page)
    const forward = await recordedAnimations(page)
    await page.getByRole('tab', { name: 'Overlay' }).click()
    await expect
      .poll(async () => recordedAnimations(page))
      .toContain('entry-stage-in-back:240')
    await animationsEnded(page)
    const both = await recordedAnimations(page)

    // Assert
    expect(forward).toEqual(
      expect.arrayContaining(['entry-stage-out:240', 'entry-stage-in:240']),
    )
    expect(
      forward.some((animation) => animation.includes('entry-stage-out-back')),
    ).toBe(false)
    expect(both).toEqual(
      expect.arrayContaining([
        'entry-stage-out-back:240',
        'entry-stage-in-back:240',
      ]),
    )
  })

  test('a switch moves the mark of the selected tab as itself, beside the one picture it takes', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/atlas/components/drawer')
    await expect(page.locator('.stage-view')).toHaveAttribute(
      'data-phase',
      'ready',
    )
    await animationsEnded(page)
    await startRecordingAnimations(page)

    // Act
    await page.getByRole('tab', { name: 'Push' }).click()
    await expect
      .poll(async () => recordedAnimations(page))
      .toContain('entry-stage-in:240')
    await animationsEnded(page)
    const animations = await recordedAnimations(page)

    // Assert
    expect(animations).toEqual(expect.arrayContaining(['entry-stage-tab:240']))
    expect(
      animations.filter((animation) =>
        /^entry-stage-(?:copy|prompt)/u.test(animation),
      ),
    ).toEqual([])
    expect(
      animations.filter(
        (animation) =>
          animation.startsWith('-ua-view-transition-group') &&
          !animation.includes('entry-stage-view'),
      ),
    ).toEqual([])
  })
  test('"you are here" slides down the sidebar from the row of the page the reader left to the row of the page they opened, over 480 ms', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/atlas/components/drawer')
    await animationsEnded(page)
    await startRecordingAnimations(page)

    // Act
    await page
      .locator('[data-blume-nav-tree]')
      .getByRole('link', { name: 'Modal', exact: true })
      .click()
    await expect(page).toHaveURL('/atlas/components/modal')

    // Assert
    await expect
      .poll(async () => recordedAnimations(page))
      .toEqual(
        expect.arrayContaining([
          '-ua-view-transition-group-anim-site-nav-current:480',
        ]),
      )
  })

  test('a page that a shared title travels to starts its blocks 160ms later, so that none rises under the title, and a page that no title travels to does not wait', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    /** Notes, on every frame, the delay of the definition's arrival, which the page that comes in runs. */
    const startNotingDefinitionDelay = async (): Promise<void> => {
      await page.evaluate(() => {
        const delays = new Set<number>()
        Reflect.set(window, 'definitionDelays', delays)
        const note = (): void => {
          // Whatever runs on this frame, once for each frame it lasts
          for (const animation of document.getAnimations()) {
            const target =
              animation.effect instanceof KeyframeEffect
                ? animation.effect.target
                : null
            // Only the arrival of the definition under an entry's title
            if (
              animation instanceof CSSAnimation &&
              animation.animationName === 'site-arrive' &&
              target?.matches('#blume-content article > p.text-lg')
            ) {
              delays.add(
                Math.round(Number(animation.effect?.getTiming().delay)),
              )
            }
          }
          requestAnimationFrame(note)
        }
        requestAnimationFrame(note)
      })
    }
    const delaysNoted = async (): Promise<number[]> =>
      page.evaluate(() => {
        const delays: unknown = Reflect.get(window, 'definitionDelays')
        return delays instanceof Set ? [...delays].map(Number) : []
      })

    // Act
    // From an index, on whose row the entry's title stands: the title travels to the entry's page
    await page.goto('/atlas/components')
    await animationsEnded(page)
    await startNotingDefinitionDelay()
    await page.locator('.link-rows a', { hasText: 'Drawer' }).click()
    await expect(page).toHaveURL('/atlas/components/drawer')
    await expect.poll(delaysNoted).not.toEqual([])
    const delaysAfterATitleTravelled = await delaysNoted()
    // From an entry to its neighbour, whose title is on no row of this page: no title travels
    await animationsEnded(page)
    await startNotingDefinitionDelay()
    await page
      .locator('.entry-near')
      .getByRole('link', { name: 'Modal' })
      .click()
    await expect(page).toHaveURL('/atlas/components/modal')
    await expect.poll(delaysNoted).not.toEqual([])
    const delaysAfterNoTitleTravelled = await delaysNoted()

    // Assert
    // The definition is the first step of the arrival: 40ms, one step of 45ms, and the wait of the title's 160ms
    expect([delaysAfterATitleTravelled, delaysAfterNoTitleTravelled]).toEqual([
      [245],
      [85],
    ])
  })

  test('a button gives under the press: its face darkens and what is on it shrinks a little', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/atlas/components/drawer')
    await animationsEnded(page)
    const search = page
      .locator('[data-blume-header]')
      .getByRole('button', { name: 'Search' })

    // Act
    await search.hover()
    await page.mouse.down()
    // Once the shade and the give have eased in, over the 150ms of a hint
    const underPress = await search.evaluate(async (button) => {
      await Promise.allSettled(
        button
          .getAnimations({ subtree: true })
          .map(async (movement) => movement.finished),
      )
      return {
        face: getComputedStyle(button).filter,
        content: button.firstElementChild
          ? getComputedStyle(button.firstElementChild).scale
          : 'nothing on it',
      }
    })
    // The press is called off: the pointer leaves the button before it lets go
    await page.mouse.move(0, 400)
    await page.mouse.up()

    // Assert
    expect(underPress).toEqual({ face: 'brightness(0.82)', content: '0.96' })
  })

  test('moving into a whole-width page delays the arriving frame by the leaving page’s 160ms fade so the two never draw over each other', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/atlas/components/drawer')
    await animationsEnded(page)
    await page.evaluate(() => {
      const seen = new Set<number>()
      Reflect.set(window, 'wholeWidthFadeDelays', seen)
      const watch = (): void => {
        // Record the delay of `site-content-in` on direct children of `[data-site-frame="whole-width"]`
        for (const animation of document.getAnimations()) {
          const target =
            animation.effect instanceof KeyframeEffect
              ? animation.effect.target
              : null
          // Only the arrival fade of a whole-width page's content
          if (
            animation instanceof CSSAnimation &&
            animation.animationName === 'site-content-in' &&
            target?.matches('[data-site-frame="whole-width"] > *')
          ) {
            seen.add(Math.round(Number(animation.effect?.getTiming().delay)))
          }
        }
        requestAnimationFrame(watch)
      }
      requestAnimationFrame(watch)
    })

    // Act
    await page
      .locator('[data-blume-header]')
      .getByRole('link', { name: 'Decisions', exact: true })
      .click()
    await expect(page).toHaveURL('/decisions')
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const seen: unknown = Reflect.get(window, 'wholeWidthFadeDelays')
          return seen instanceof Set ? [...seen].map(Number) : []
        }),
      )
      .toEqual([160])

    // Assert
    const delays = await page.evaluate(() => {
      const seen: unknown = Reflect.get(window, 'wholeWidthFadeDelays')
      return seen instanceof Set ? [...seen].map(Number) : []
    })
    expect(delays).toEqual([160])
  })
})
