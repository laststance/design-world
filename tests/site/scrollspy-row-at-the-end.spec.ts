import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { waitForArrivalToEnd } from './arrival-settled.ts'

/** The page decision whose first layout is the Scrollspy: below 64rem its contents are a row stuck under the top bar. */
const PAGE_DECISION_ADDRESS = '/decisions/contents-beside-or-sections-folded'

/**
 * Says where the Scrollspy row stands against the top bar: whole under it, gone (hidden, or wholly out of the window),
 * cut by a clip, or with a part behind it, which a reader sees through the bar's glass.
 *
 * @param page - The decision page.
 * @returns "whole under the top bar", "gone", the clip that cuts the row, or where the row and the bar stand.
 */
async function rowAgainstTheTopBar(page: Page): Promise<string> {
  return page.evaluate(() => {
    const row = document.querySelector('.decision-contents-row')
    const barBottom =
      document.querySelector('.site-header')?.getBoundingClientRect().bottom ??
      0
    const box = row?.getBoundingClientRect()
    // A row that is not drawn, hidden, or wholly above the window shows nothing of itself
    if (
      row === null ||
      box === undefined ||
      box.height === 0 ||
      getComputedStyle(row).visibility === 'hidden' ||
      box.bottom <= 0
    ) {
      return 'gone'
    }
    // A row that a clip cuts shows a part of itself or none of it, wherever it stands
    if (getComputedStyle(row).clipPath !== 'none') {
      return `cut by ${getComputedStyle(row).clipPath}`
    }
    // A row that starts at the bar's foot or below it stands whole under the bar
    if (box.top >= barBottom - 0.5) {
      return 'whole under the top bar'
    }
    return `part behind the top bar: the row at ${String(Math.round(box.top))}..${String(Math.round(box.bottom))}px, the bar to ${String(Math.round(barBottom))}px`
  })
}

/**
 * Says whether the page stands at its last scroll position.
 *
 * @param page - The decision page.
 * @returns Whether the window's foot is at the page's end.
 */
async function isAtThePageEnd(page: Page): Promise<boolean> {
  return page.evaluate(
    () => innerHeight + scrollY >= document.documentElement.scrollHeight - 1,
  )
}

/**
 * What the row shows at the page's end in each window, with motion and without: a row of links holds whole at the bar's
 * foot while the page's foot passes under it (`DESIGN.md`, "The frame"), where it was gone on a phone, out of reach of a
 * reader at the page's last part, Used for, which it names (#1065, #1067). Each is a test of its own, under the test's
 * time limit.
 */
const AT_THE_PAGE_END = [
  {
    width: 342,
    reducedMotion: 'no-preference',
    shows: 'whole under the top bar',
  },
  {
    width: 390,
    reducedMotion: 'no-preference',
    shows: 'whole under the top bar',
  },
  {
    width: 768,
    reducedMotion: 'no-preference',
    shows: 'whole under the top bar',
  },
  { width: 342, reducedMotion: 'reduce', shows: 'whole under the top bar' },
  { width: 390, reducedMotion: 'reduce', shows: 'whole under the top bar' },
  { width: 768, reducedMotion: 'reduce', shows: 'whole under the top bar' },
] as const

// Each window and each setting of motion is a test of its own
for (const { width, reducedMotion, shows } of AT_THE_PAGE_END) {
  // protects=the row that says where the reader is never hangs half behind the top bar at the page's end (#883, the
  // visual reviews' pr848-wd-102 and pr848-mi-101: at 342 and 390px the row stood at 10..84px under a bar of 0..64px, its
  // pills faint through the glass, and in WebKit they took no tap); fails_when=the row's sticky box rides up with the end
  // of the reading part and stops part behind the bar, or leaves the reader at the page's end; no_claim=the row's place
  // above the page's end, which decision-page.spec.ts reads
  test(`at the page’s end the Scrollspy row stands whole under the top bar, never part behind it and never gone: ${String(width)}px, motion ${reducedMotion} (#883, #1067)`, async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion })
    await page.setViewportSize({ width, height: 844 })
    await page.goto(PAGE_DECISION_ADDRESS)
    await waitForArrivalToEnd(page)

    // Act
    await page.keyboard.press('End')
    await expect.poll(async () => isAtThePageEnd(page)).toBe(true)
    // The row settles once the scroll has ended: poll until it shows what it is to show, and keep what it shows then
    await expect.poll(async () => rowAgainstTheTopBar(page)).toBe(shows)
    const atTheEnd = await rowAgainstTheTopBar(page)

    // Assert
    expect(atTheEnd).toBe(shows)
  })
}

// Each phone's width is a test of its own
for (const width of [342, 390]) {
  // protects=while the row shows near the page's end, each of its pills takes a press and brings its part (#883: in WebKit
  // two taps on its first two pills at the page's end changed no address and brought no heading); fails_when=a pill near
  // the page's end lies behind the top bar, which takes the press; no_claim=a finger's swipe, which decision-page.spec.ts
  // drives in Chromium
  test(`near the page’s end, as long as the Scrollspy row shows, each of its pills takes a press and brings its part under the row: ${String(width)}px (#883)`, async ({
    page,
  }, testInfo) => {
    // Arrange
    const pills = page.locator('.decision-contents-row').getByRole('link')
    const hasTouch = testInfo.project.use.hasTouch === true
    await page.setViewportSize({ width, height: 844 })
    await page.goto(PAGE_DECISION_ADDRESS)
    await waitForArrivalToEnd(page)
    const landed: string[] = []

    // Act
    for (const pill of await pills.all()) {
      const id = ((await pill.getAttribute('href')) ?? '').slice(1)
      // The last place before the end where the whole row still stands: the reading part ends at the row's foot
      await page.evaluate(() => {
        const readingEnd =
          document.querySelector('.decision-reading')?.getBoundingClientRect()
            .bottom ?? 0
        const rowFoot =
          document
            .querySelector('.decision-contents-row')
            ?.getBoundingClientRect().height ?? 0
        const barFoot =
          document.querySelector('.site-header')?.getBoundingClientRect()
            .bottom ?? 0
        // 2px short of it, so that a scroll position rounded to a whole pixel still leaves the row whole
        scrollBy({
          top: readingEnd - (barFoot + rowFoot) - 2,
          behavior: 'instant',
        })
      })
      await expect
        .poll(async () => rowAgainstTheTopBar(page))
        .toBe('whole under the top bar')
      // A finger on a touch screen, a mouse on a desktop's
      await (hasTouch ? pill.tap() : pill.click())
      await expect.poll(() => new URL(page.url()).hash).toBe(`#${id}`)
      await expect
        .poll(async () =>
          page.evaluate((headingId) => {
            const heading = document.getElementById(headingId)
            const rowFoot =
              document
                .querySelector('.decision-contents-row')
                ?.getBoundingClientRect().bottom ?? 0
            const top = heading?.getBoundingClientRect().top ?? -1
            // The heading stands under the row and in the window's top half
            return top >= rowFoot && top < innerHeight / 2
          }, id),
        )
        .toBe(true)
      landed.push(id)
    }

    // Assert
    expect(landed).toEqual([
      'contents-beside-the-article',
      'sections-folded',
      'side-by-side',
      'what-does-not-differ',
      'read',
      'used-for',
    ])
  })
}
