import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/** The controls a press is looked for at, wherever they are on the page. */
const CONTROLS = [
  '.stage-tab',
  '.stage-tool',
  '.first-screen-prompt > .copy-control > .copy-button',
  '.entry-top :is(a, button)',
  '.link-rows li',
  '[data-blume-header] :is(a, button)',
  // "You are here" slides to its row as a picture; a press on it would only open the page the reader is on
  '[data-blume-nav-tree] a:not([aria-current])',
]

/** How long after a switch or a change of page the controls are looked at: longer than anything moves. */
const WATCH_MS = 900

/** The frames a browser needs to take its picture of the page, in which no press reaches anything. */
const PICTURE_FRAMES = 2

/**
 * Looks, in every frame from a moment on, at what lies under the middle of each control the window shows, and keeps
 * the controls a press would not have reached.
 *
 * @param page - The page.
 * @param from - The event of the document the watch starts at, or nothing to start it at once.
 * @returns What gives, once the watch is over, how many looks there were and the controls that were missed, each with
 * the milliseconds since the start.
 */
async function watchPresses(
  page: Page,
  from?: string,
): Promise<() => Promise<{ looks: number; missed: string[] }>> {
  await page.evaluate(
    ([controls, watchMs, pictureFrames, event]) => {
      const result = { looks: 0, missed: [] as string[], isOver: false }
      Reflect.set(window, 'watchedPresses', result)
      const isBetween = (value: number, limit: number): boolean =>
        value > 0 && value < limit
      // What a press in the middle of a control would reach instead of it, if it would not reach it
      const reachedInstead = (control: Element): string | null => {
        const { left, top, width, height } = control.getBoundingClientRect()
        const [x, y] = [left + width / 2, top + height / 2]
        const isShown =
          control.checkVisibility() &&
          isBetween(x, innerWidth) &&
          isBetween(y, innerHeight)
        const hit = document.elementFromPoint(x, y)
        // In a row of an index only its link takes a press, wherever the row is pressed
        const link = control.matches('.link-rows li')
          ? control.querySelector('a')
          : control
        return isShown && link?.contains(hit) !== true
          ? String(hit?.tagName)
          : null
      }
      const missedNow = (): string[] =>
        [...document.querySelectorAll(String(controls))].flatMap((control) => {
          const instead = reachedInstead(control)
          const words = control.textContent.trim().slice(0, 30)
          result.looks += 1
          return instead === null ? [] : [`${words}: ${instead}`]
        })
      const start = (): void => {
        const startMs = performance.now()
        let frame = 0
        const look = (): void => {
          const passedMs = performance.now() - startMs
          const missed = missedNow()
          frame += 1
          // The frames in which the browser takes its picture do not count
          if (frame > Number(pictureFrames)) {
            result.missed.push(
              ...missed.map(
                (words) => `${words} at ${Math.round(passedMs)} ms`,
              ),
            )
          }
          result.isOver = passedMs >= Number(watchMs)
          if (!result.isOver) {
            requestAnimationFrame(look)
          }
        }
        look()
      }
      if (event === undefined) {
        start()
      } else {
        document.addEventListener(String(event), start, { once: true })
      }
    },
    [CONTROLS.join(', '), WATCH_MS, PICTURE_FRAMES, from] as const,
  )
  return async () => {
    await page.waitForFunction(
      () => Reflect.get(window, 'watchedPresses').isOver === true,
    )
    return page.evaluate(() => Reflect.get(window, 'watchedPresses'))
  }
}

/**
 * Waits until nothing on the page moves.
 *
 * @param page - The page.
 */
async function arrived(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await Promise.allSettled(
      document.getAnimations().map(async (animation) => animation.finished),
    )
  })
}

test.use({
  reducedMotion: 'no-preference',
  viewport: { width: 1280, height: 720 },
})

test('while the stage moves to another variant, a press reaches every control of the page', async ({
  page,
}) => {
  // Arrange
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  await arrived(page)

  // Act
  const watched = await watchPresses(page)
  await page.evaluate(() => {
    document
      .querySelector<HTMLElement>('[data-variant-tab="drawer--push"]')
      ?.click()
  })
  const { looks, missed } = await watched()

  // Assert
  expect(looks).toBeGreaterThan(50)
  expect(missed).toEqual([])
})

test('a copy pressed with the pointer right after a switch copies the Prompt of the variant switched to', async ({
  page,
}) => {
  // Arrange
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (text: string): Promise<void> => {
          Reflect.set(window, 'copiedText', text)
        },
      },
    })
  })
  await page.goto('/atlas/components/drawer')
  await expect(page.locator('.stage-view')).toHaveAttribute(
    'data-phase',
    'ready',
  )
  await arrived(page)
  const tab = await page
    .locator('[data-variant-tab="drawer--push"]')
    .boundingBox()
  const copyButton = await page
    .locator('.first-screen-prompt > .copy-control > .copy-button')
    .boundingBox()

  // Act
  // The pointer itself, with no wait for what lies under it
  await page.mouse.click((tab?.x ?? 0) + 10, (tab?.y ?? 0) + 10)
  await page.waitForTimeout(120)
  await page.mouse.click((copyButton?.x ?? 0) + 40, (copyButton?.y ?? 0) + 20)

  // Assert
  await expect
    .poll(async () => page.evaluate(() => Reflect.get(window, 'copiedText')))
    .toContain('pushes the list narrower instead of covering it')
})

// The three changes of page a reader makes: into an entry, out of it, and from one to another
for (const { from, press } of [
  {
    from: '/atlas/components',
    press: 'main a[href="/atlas/components/drawer"]',
  },
  {
    from: '/atlas/components/drawer',
    press: '[data-blume-nav-tree] a[href="/atlas/components"]',
  },
  {
    from: '/atlas/components/drawer',
    press: '.entry-near a[href="/atlas/components/modal"]',
  },
]) {
  test(`from the moment the next page is there, a press reaches every control of it (from ${from}, by ${press})`, async ({
    page,
  }) => {
    // Arrange
    await page.goto(from)
    await arrived(page)

    // Act
    const watched = await watchPresses(page, 'astro:after-swap')
    await page.locator(press).locator('visible=true').first().click()
    const { looks, missed } = await watched()

    // Assert
    expect(looks).toBeGreaterThan(50)
    expect(missed).toEqual([])
  })
}
