/**
 * Measures how long a press on a tile of the Variants index leaves the reader on the list (#900): from the press on the
 * picture of `elevation--levels` to the entry's page standing (its address, and two frames after the router has swapped
 * it in, its first heading drawn), on the short list (`?area=effects`, a few tiles) and on the whole list ("Show more"
 * to the end), ten presses each in Chromium, Firefox and WebKit. Both ends are read from the page's own clock and the
 * router's own events, never from the runner's; the router's events also say how long the browser took its picture of
 * the page that leaves (from `astro:after-preparation` to `astro:before-swap`).
 *
 * The press comes once the pictures of the tiles in the window are decoded and two frames drawn: on WebKit 27.2 a press
 * made at once landed while the tiles that "Show more" and the scroll brought still decoded, and read 1216 ms on the
 * whole list for a move of about 360 ms (#912).
 *
 * Run it against a build that a server of this machine hands out, named by its port, one browser at a time on a quiet machine:
 * `pnpm build && pnpm preview --host 127.0.0.1 --port 9800`, then
 * `pnpm exec jiti scripts/specimens/measure-tile-press.ts 9800 chromium,firefox,webkit 10`.
 * It prints the median and the worst of each list in each engine, and the load average it ran under.
 *
 * @example
 * ```sh
 * pnpm exec jiti scripts/specimens/measure-tile-press.ts 9800 webkit 10
 * ```
 */

import { loadavg } from 'node:os'

import { chromium, firefox, webkit } from '@playwright/test'
import type { Browser, BrowserType, Page } from '@playwright/test'

import {
  entryAddress,
  entryOnVariantAddress,
  VARIANTS_ADDRESS,
} from '../../lib/catalog.ts'
import { thisMachineAddress } from '../../lib/this-machine.ts'

/** The tile pressed: a variant of an area with a short list of its own. */
const TILE = 'elevation--levels'

/** The address of the entry the tile opens. */
const ENTRY_ADDRESS = entryOnVariantAddress(
  { address: entryAddress('effects', 'elevation') },
  TILE,
)

/** The two lists, by the address that shows them: the tile's area alone, and every variant. */
const LISTS = [
  {
    name: 'short',
    address: `${VARIANTS_ADDRESS}?${new URLSearchParams({ area: 'effects' }).toString()}`,
  },
  { name: 'whole', address: VARIANTS_ADDRESS },
] as const

/** The engines by the names the command line takes. */
const ENGINES: Readonly<Record<string, BrowserType>> = {
  chromium,
  firefox,
  webkit,
}

/** What the page's own clock noted for one press, in ms of its clock. */
interface PressMarks {
  readonly press: number
  readonly standing: number
  readonly afterPreparation: number
  readonly beforeSwap: number
}

/**
 * Says the middle value of a list of times, the higher of the two middle ones for an even count.
 *
 * @param times - The times, in any order.
 * @returns The median.
 *
 * @example
 * ```ts
 * medianOf([3, 1, 2]) // => 2
 * ```
 */
function medianOf(times: readonly number[]): number {
  return times.toSorted((a, b) => a - b)[Math.floor(times.length / 2)] ?? 0
}

/**
 * Shows every tile of the list: presses "Show more" once the tiles of the last press stand, until the pill goes.
 *
 * @param page - The browser's page, on the Variants index once its island has started.
 */
async function showEveryTile(page: Page): Promise<void> {
  const more = page.getByRole('button', { name: 'Show more' })
  // The list stands whole once the pill has gone
  if (!(await more.isVisible())) {
    return
  }
  const shown = page.locator('[data-variant-tile]:visible')
  const before = await shown.count()
  await more.click()
  await shown.nth(before).waitFor()
  await showEveryTile(page)
}

/**
 * Opens a list, presses the tile's picture, and reads the page's own marks of the press once the entry stands.
 *
 * @param browser - The browser.
 * @param origin - The server's origin.
 * @param list - The list to open.
 * @returns The marks of the press.
 */
async function pressOnce(
  browser: Browser,
  origin: string,
  list: (typeof LISTS)[number],
): Promise<PressMarks> {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
  })
  const page = await context.newPage()
  await page.goto(`${origin}${list.address}`)
  await page.locator('html:not([data-variants-origin])').waitFor({
    state: 'attached',
  })
  await showEveryTile(page)
  const tile = page.locator(`[data-variant-id="${TILE}"]`)
  await tile.scrollIntoViewIfNeeded()
  // The reader presses a tile they see: the pictures in the window are decoded and two frames drawn, so that the press
  // measures the move and not the tiles still arriving under it
  await page.evaluate(async () => {
    const inWindow = [
      ...document.querySelectorAll<HTMLImageElement>('[data-variant-tile] img'),
    ].filter((picture) => {
      const box = picture.getBoundingClientRect()
      return box.bottom > 0 && box.top < innerHeight
    })
    await Promise.allSettled(inWindow.map(async (picture) => picture.decode()))
    await new Promise((drawn) =>
      requestAnimationFrame(() => requestAnimationFrame(drawn)),
    )
  })
  await page.evaluate(() => {
    const marks: Record<string, number> = {}
    Object.assign(window, { pressMarks: marks })
    document.addEventListener(
      'pointerdown',
      (press) => {
        marks.press = press.timeStamp
      },
      { capture: true, once: true },
    )
    document.addEventListener(
      'astro:after-preparation',
      () => {
        marks.afterPreparation = performance.now()
      },
      { once: true },
    )
    document.addEventListener(
      'astro:before-swap',
      () => {
        marks.beforeSwap = performance.now()
      },
      { once: true },
    )
    // Two frames after the swap the entry's first heading is drawn
    document.addEventListener(
      'astro:after-swap',
      () => {
        requestAnimationFrame(() =>
          requestAnimationFrame((drawn) => {
            marks.standing = drawn
          }),
        )
      },
      { once: true },
    )
  })
  await tile.locator('img').click()
  await page.waitForURL(`**${ENTRY_ADDRESS}`)
  await page.waitForFunction(() =>
    Object.hasOwn(Reflect.get(window, 'pressMarks') ?? {}, 'standing'),
  )
  const marks: PressMarks = JSON.parse(
    await page.evaluate(() =>
      JSON.stringify(Reflect.get(window, 'pressMarks')),
    ),
  )
  await context.close()
  return marks
}

/**
 * Presses the tile ten times (or as many as asked) on each list in one engine and prints what it took.
 *
 * @param name - The engine's name.
 * @param origin - The server's origin.
 * @param presses - How many presses each list gets.
 */
async function measureEngine(
  name: string,
  origin: string,
  presses: number,
): Promise<void> {
  const engine = ENGINES[name]
  // A name the script does not know is said, and skipped
  if (engine === undefined) {
    console.error(`No engine named ${name}: chromium, firefox or webkit.`)
    return
  }
  const browser = await engine.launch()
  // Each list in turn, its presses one after the other
  for (const list of LISTS) {
    const marks = []
    // One press after the other, each in a page of its own
    for (let count = 0; count < presses; count += 1) {
      marks.push(await pressOnce(browser, origin, list))
    }
    const waits = marks.map(({ press, standing }) => standing - press)
    const pictures = marks.map(
      ({ afterPreparation, beforeSwap }) => beforeSwap - afterPreparation,
    )
    console.log(
      `${name} ${list.name} list: press to entry standing median ${medianOf(waits).toFixed(0)} ms, worst ${Math.max(...waits).toFixed(0)} ms; the leaving picture median ${medianOf(pictures).toFixed(0)} ms (${String(presses)} presses)`,
    )
  }
  await browser.close()
}

const [port = '9800', engines = 'chromium,firefox,webkit', count = '10'] =
  process.argv.slice(2)
// A port and no address: the run loads dozens of pages, which the deployed site would bill
const origin = thisMachineAddress(port)
console.log(
  `Load average at the start: ${loadavg()
    .map((load) => load.toFixed(1))
    .join(' ')}`,
)
// One engine at a time, so that two browsers never share the machine
for (const name of engines.split(',')) {
  await measureEngine(name, origin, Number(count))
}
console.log(
  `Load average at the end: ${loadavg()
    .map((load) => load.toFixed(1))
    .join(' ')}`,
)
