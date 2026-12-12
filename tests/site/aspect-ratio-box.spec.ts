import { expect, test } from '@playwright/test'
import type { BrowserContext } from '@playwright/test'

/**
 * The rates by which the runs below slow the CPU, as #384 asked of its 200 loads: from the machine as it is to one eight
 * times slower. Each rate is a test of its own, so that the shard reporter deals the four to four jobs.
 */
const CPU_RATES = [1, 2, 4, 8] as const

/** Loads of the page for each rate: 50, so 200 in all. */
const LOADS_PER_RATE = 50

/**
 * Pages that load at once: two, about the share of the runner's four cores that one of a job's two workers has. On the
 * specimen as it stood before #439 fixed #384, on Linux, two at once read the stale padding (35.0938px) in each of three
 * rounds of the 200 loads, eight loads in all, where six at once read it in one round of three, once, and slowed the
 * job's other worker more: the bulk action bar's row test beside it took a median of 1.6 s against 1.3 s (#897).
 */
const PAGES_AT_ONCE = 2

/**
 * Loads `aspect-ratio-box--states` as its still is recorded (a 1024 px window, the state of its variant file, framed) in a
 * page of its own with the CPU slowed, and reads the padding of the old way's box as the look of the still reads it.
 *
 * @param context - The context the page opens in.
 * @param rate - How many times slower the CPU runs.
 * @returns The computed `padding-top` of `.hack`.
 */
async function readOldWayPadding(
  context: BrowserContext,
  rate: number,
): Promise<string> {
  const page = await context.newPage()
  await page.setViewportSize({ width: 1024, height: 576 })
  const devtools = await context.newCDPSession(page)
  await devtools.send('Emulation.setCPUThrottlingRate', { rate })
  await page.goto('/specimens/aspect-ratio-box--states?state=open&framed=1')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
  const padding = await page
    .locator('.hack')
    .evaluate((box) => getComputedStyle(box).paddingTop)
  await page.close()
  return padding
}

// One test for each rate
for (const rate of CPU_RATES) {
  test(
    `the old way's percentage padding reads 88.3125px on each of 50 loads, two at once, with the CPU slowed ${String(rate)} times`,
    { tag: '@chromium' },
    async ({ context }) => {
      // Arrange
      // The four rates' 200 loads, two at once, took 1.4 min on a Linux runner with two workers (#897): two minutes hold a
      // runner several times slower
      test.setTimeout(120_000)
      const reads: string[] = []

      // Act
      await Promise.all(
        Array.from({ length: PAGES_AT_ONCE }, async (_, lane) => {
          // Each lane loads every other page of the run, one after another
          for (let load = lane; load < LOADS_PER_RATE; load += PAGES_AT_ONCE) {
            reads.push(await readOldWayPadding(context, rate))
          }
        }),
      )

      // Assert
      expect(reads).toHaveLength(50)
      expect(new Set(reads)).toEqual(new Set(['88.3125px']))
    },
  )
}

/** The windows the old way's boxes must fill their card in, with how many stand side by side there. */
const FILL_CASES = [
  { widthPx: 342, columns: 1 },
  { widthPx: 390, columns: 1 },
  { widthPx: 768, columns: 1 },
  { widthPx: 1280, columns: 2 },
] as const

// One window after the other
for (const { widthPx, columns } of FILL_CASES) {
  // protects=the old way's two boxes reach from one edge of their card to the other, and each code caption stands on one line (pr563-dr-105, pr563-mi-105); fails_when=the boxes keep a fixed 104px in a card of 260 to 318px and "padding-top: 56.25%" and "aspect-ratio: 16 / 9" break after their colon; no_claim=the 200 loads above, which hold the padding's read
  test(`the old way's two boxes fill their card, ${columns === 1 ? 'one over the other' : 'side by side'}, with each code caption on one line at ${String(widthPx)} px`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: widthPx, height: 900 })
    await page.goto('/specimens/aspect-ratio-box--states')
    await expect(page.locator('html')).toHaveAttribute(
      'data-specimen-ready',
      '',
    )

    // Act
    const read = await page.locator('.hack-twin').evaluate((row) => {
      const card = row.closest('.cell')
      // A row outside its card is a fault of the page
      if (card === null) {
        throw new Error('The old way has no card.')
      }
      const cardStyle = getComputedStyle(card)
      const cardBox = card.getBoundingClientRect()
      const contentLeft =
        cardBox.left +
        parseFloat(cardStyle.borderLeftWidth) +
        parseFloat(cardStyle.paddingLeft)
      const contentRight =
        cardBox.right -
        parseFloat(cardStyle.borderRightWidth) -
        parseFloat(cardStyle.paddingRight)
      const boxes = [...row.querySelectorAll('.hack, .modern')].map((box) =>
        box.getBoundingClientRect(),
      )
      const tops = new Set(boxes.map((box) => Math.round(box.top)))
      return {
        startGap: Math.round(
          Math.min(...boxes.map((box) => box.left)) - contentLeft,
        ),
        endGap: Math.round(
          contentRight - Math.max(...boxes.map((box) => box.right)),
        ),
        columns: boxes.length + 1 - tops.size,
        lines: [...row.querySelectorAll('figcaption code')].map(
          (code) => code.getClientRects().length,
        ),
      }
    })

    // Assert
    expect(read).toEqual({ startGap: 0, endGap: 0, columns, lines: [1, 1] })
  })
}
