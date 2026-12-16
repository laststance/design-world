import { existsSync, readFileSync } from 'node:fs'

import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { waitForArrivalToEnd } from './arrival-settled.ts'
import { builtAddresses, pagesDealtOut } from './built-pages.ts'
import { pressTab } from './tab-key.ts'

/**
 * The windows the scan reads every page in: a low laptop window (a box's container ends highest at the page's end there:
 * 1280 by 720 and lower, #1067, #1075), a narrow one (the section tracks and the decision page's band) and a phone (the
 * band). From 1280px Blume draws its column "On this page", from 64rem the page tree and the decision page's column.
 */
const SCAN_WINDOWS = [
  { width: 1280, height: 700 },
  { width: 768, height: 700 },
  { width: 390, height: 844 },
] as const

/** A folder of the build with more pages than this is one kind of page: the scan opens its first page alone. */
const PAGES_OF_ONE_KIND = 10

/** How many pages one test of the scan opens in one window, so that a test stays well under its time limit. */
const PAGES_PER_SCAN_PART = 8

/**
 * Picks the pages the scan opens: every page of the build, but only the first and the last of a folder below the root
 * that holds more than ten pages, whose pages are mostly of one kind (an area's entries, the specimen pages; the A to Z
 * index sorts first among the area indexes, so the last of them is an area index). The pages at the root (the front
 * doors, the indexes, About, For agents, the Licence) are each of a kind of their own and all opened. So every kind of
 * page is opened, and none is named here: a new kind of page is opened as soon as the build has it.
 *
 * @param addresses - Every page of the build, sorted.
 * @returns The pages to open, sorted.
 */
function aPageOfEachKind(addresses: readonly string[]): string[] {
  const folderOf = (address: string): string =>
    address.slice(0, address.lastIndexOf('/'))
  const pagesInFolder = new Map<string, string[]>()
  // The pages of each folder, in the build's order
  for (const address of addresses) {
    const folder = folderOf(address)
    pagesInFolder.set(folder, [...(pagesInFolder.get(folder) ?? []), address])
  }
  return addresses.filter((address) => {
    const pages = pagesInFolder.get(folderOf(address)) ?? []
    // The root's pages, and a folder of a few pages, are opened whole; a folder of many at its first and its last
    return (
      folderOf(address) === '' ||
      pages.length <= PAGES_OF_ONE_KIND ||
      address === pages[0] ||
      address === pages.at(-1)
    )
  })
}

/** The pages the scan opens. */
const SCANNED_PAGES = aPageOfEachKind(builtAddresses('.html'))

/** What the scan finds on a page: every box that sticks under the top bar, and what is wrong with each. */
interface StuckBoxScan {
  /** Each box found, by its tag and first two classes or its id. */
  readonly boxes: readonly string[]
  /** What breaks the rule, one line each. */
  readonly faults: readonly string[]
}

/**
 * Finds every box of the page that sticks under the top bar by its computed style (`position: sticky`, a top at the
 * bar's foot or below it, no box between it and the window that scrolls or clips) and holds each to the rule of
 * `DESIGN.md`, "The frame": nothing of it drawn above the bar's foot, no link of it drawn in part, never hidden, and a
 * row of links whole under the bar. It runs in the page, so it uses nothing outside itself.
 *
 * @returns The boxes found and the faults; nothing on a page with no top bar.
 */
function scanStuckBoxes(): StuckBoxScan {
  const bar = document.querySelector('.site-header')
  // A page with no top bar (a specimen's) holds no box under it
  if (bar === null) {
    return { boxes: [], faults: [] }
  }
  const barFoot = bar.getBoundingClientRect().bottom
  const isScrollport = (element: Element): boolean => {
    const style = getComputedStyle(element)
    return [style.overflowX, style.overflowY].some((overflow) =>
      ['auto', 'scroll', 'hidden'].includes(overflow),
    )
  }
  const sticksToTheWindow = (element: Element): boolean => {
    // A box that sticks inside a box of its own (the page tree's names, the stage's fades) is no box of the frame
    for (
      let ancestor = element.parentElement;
      ancestor !== null && ancestor !== document.body;
      ancestor = ancestor.parentElement
    ) {
      // An ancestor that scrolls or clips is the box it sticks in
      if (isScrollport(ancestor)) {
        return false
      }
    }
    return true
  }
  const nameOf = (element: Element): string =>
    element.id === ''
      ? `${element.tagName.toLowerCase()}.${[...element.classList].slice(0, 2).join('.')}`
      : `${element.tagName.toLowerCase()}#${element.id}`
  const boxes: string[] = []
  const faults: string[] = []
  // Every element whose computed style makes it stick
  for (const box of document.querySelectorAll('body *')) {
    const style = getComputedStyle(box)
    const place = box.getBoundingClientRect()
    const isStuckUnderTheBar =
      style.position === 'sticky' &&
      Number.parseFloat(style.top) >= barFoot - 1 &&
      box.getClientRects().length > 0 &&
      place.height > 0 &&
      sticksToTheWindow(box)
    // Only a box that sticks under the bar, drawn at this width, is held to the rule
    if (!isStuckUnderTheBar) {
      continue
    }
    const name = nameOf(box)
    boxes.push(name)
    const cut = style.clipPath.startsWith('inset(')
      ? Number.parseFloat(style.clipPath.slice('inset('.length))
      : 0
    const drawnTop = place.top + cut
    const isCutWhole = drawnTop >= place.bottom - 0.5
    // A hidden box takes its links out of the Tab order and a focus on them falls to the page's body (#1065)
    if (style.visibility === 'hidden') {
      faults.push(`${name}: hidden, its links out of the Tab order`)
    }
    // No part of a box is drawn above the bar's foot, where it shows through the glass and takes no press (#883)
    if (!isCutWhole && drawnTop < barFoot - 0.5) {
      faults.push(
        `${name}: drawn from ${String(Math.round(drawnTop))}px, behind a bar to ${String(Math.round(barFoot))}px`,
      )
    }
    const links = [...box.querySelectorAll('a[href], button, summary')]
      .map((link) => ({
        text: link.textContent.trim(),
        place: link.getBoundingClientRect(),
      }))
      // A link the box's own scroll keeps out of its box is not drawn by it
      .filter(
        ({ place: linkPlace }) =>
          linkPlace.height > 0 &&
          linkPlace.top >= place.top - 0.5 &&
          linkPlace.bottom <= place.bottom + 0.5,
      )
    // Each link is drawn whole or not at all: never its words cut by the cut's edge (#1067)
    for (const { text, place: linkPlace } of links) {
      // A link that the cut's edge crosses is drawn in part
      if (
        !isCutWhole &&
        linkPlace.top < drawnTop - 0.5 &&
        linkPlace.bottom > drawnTop + 0.5
      ) {
        faults.push(`${name}: "${text}" drawn in part`)
      }
    }
    const tops = links.map(({ place: linkPlace }) => linkPlace.top)
    const isARow = links.length > 1 && Math.max(...tops) - Math.min(...tops) < 1
    // A row of links is there for the reader at the page's end, whole under the bar (#1067)
    if (isARow && (cut > 0.5 || place.top < barFoot - 0.5)) {
      faults.push(
        `${name}: a row not whole under the bar, at ${String(Math.round(place.top))}..${String(Math.round(place.bottom))}px, ${String(Math.round(cut))}px cut`,
      )
    }
  }
  return { boxes, faults }
}

/**
 * Opens a page, takes it to its end and waits for its boxes to stand still: the frames of the judgment that a scroll asks
 * for, then the end of every CSS transition that a box which sticks runs, in itself or in its parts (a box that fades out
 * stays in reach until its fade is over), after the page's arrival has ended.
 *
 * @param page - The browser's page.
 * @param address - The page to open.
 */
async function openAtTheEnd(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await waitForArrivalToEnd(page)
  await page.evaluate(async () => {
    scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: 'instant',
    })
    // The scroll's judgment runs in the next frame, and a row's new room is judged once more in the one after
    for (let frame = 0; frame < 3; frame += 1) {
      await new Promise((resolve) => requestAnimationFrame(resolve))
    }
    const stuck = [...document.querySelectorAll('body *')].filter(
      (element) => getComputedStyle(element).position === 'sticky',
    )
    await Promise.all(
      stuck
        .flatMap((box) => box.getAnimations({ subtree: true }))
        .filter((animation) => animation instanceof CSSTransition)
        .map(async (animation) => animation.finished),
    )
  })
}

// Each window, and each part of the pages of every kind, is a test of its own
for (const { width, height } of SCAN_WINDOWS) {
  // Each part of the pages
  for (const part of pagesDealtOut(SCANNED_PAGES, PAGES_PER_SCAN_PART)) {
    // protects=no box that sticks under the top bar, on any kind of page, shows through the bar's glass or takes no
    // press there at the page's end, none hides its links from the keyboard, and a row of links stays whole (#883, #981,
    // #1011, #1065, #1067, #1075); fails_when=a box found by its computed style ends part behind the bar, cut through a
    // link, hidden, or a row not whole, whatever its name, so that a sixth box cannot be left out; no_claim=the frames of
    // the scroll on the way to the end, and a kind of page the build first has after this test was written is read only
    // as one of its folder
    test(`at the page’s end every box that sticks under the top bar is drawn whole under it or cut at its foot, never hidden: ${String(width)}x${String(height)}, ${part.name}`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height })
      const found: string[] = []

      // Act
      for (const address of part.addresses) {
        await openAtTheEnd(page, address)
        const { faults } = await page.evaluate(scanStuckBoxes)
        found.push(...faults.map((fault) => `${address}: ${fault}`))
      }

      // Assert
      expect(found).toEqual([])
    })
  }
}

// protects=the scan reaches the boxes it is for: Blume's column and the page tree, the decision page's column and band,
// and the section track of an exhibition and of a system, each found by its computed style alone (#1067, #1075);
// fails_when=the scan finds none of a kind, which would leave every test of it green; no_claim=whether they keep the rule,
// which the tests above read
test('the scan finds, by their computed style, every box that sticks under the top bar on the pages that have one', async ({
  page,
}) => {
  // Arrange
  const pages = [
    { address: '/about', width: 1280, height: 700 },
    { address: '/atlas/components/drawer', width: 1280, height: 700 },
    { address: '/decisions/skeleton-or-spinner', width: 1280, height: 700 },
    { address: '/decisions/skeleton-or-spinner', width: 390, height: 844 },
    { address: '/exhibitions/five-ways-to-wait', width: 768, height: 700 },
    { address: '/systems/airbnb', width: 1280, height: 700 },
  ]
  const found: string[] = []

  // Act
  for (const { address, width, height } of pages) {
    await page.setViewportSize({ width, height })
    await openAtTheEnd(page, address)
    const { boxes } = await page.evaluate(scanStuckBoxes)
    found.push(`${address} ${String(width)}: ${boxes.join(', ')}`)
  }

  // Assert
  expect(found).toEqual([
    '/about 1280: aside#blume-nav-drawer, aside.sticky.top-16',
    '/atlas/components/drawer 1280: aside#blume-nav-drawer',
    '/decisions/skeleton-or-spinner 1280: nav.decision-contents.not-prose',
    '/decisions/skeleton-or-spinner 390: nav.decision-contents-row.section-nav',
    '/exhibitions/five-ways-to-wait 768: nav.exhibition-pills.section-nav',
    '/systems/airbnb 1280: nav.system-nav.section-nav',
  ])
})

/** The folder the build writes its pages into (`pnpm build`). */
const BUILD = new URL('../../dist/', import.meta.url)

/**
 * Says whether a page of the build draws Blume's column "On this page": a documentation page with headings, whose aside
 * holds the list. Read from the page's file, so that a page that gains headings is read by the tests below as well.
 *
 * @param address - The page's address, as {@link builtAddresses} lists it.
 * @returns Whether the page's file holds the aside and the list.
 */
function drawsBlumesColumn(address: string): boolean {
  const file = new URL(`.${address.replace(/\/$/u, '')}/index.html`, BUILD)
  // A page that stands beside its folder (`404.html`) is no documentation page of Blume's
  if (!existsSync(file)) {
    return false
  }
  const html = readFileSync(file, 'utf8')
  return html.includes('data-blume-toc') && html.includes('<blume-toc')
}

/** The pages whose build draws Blume's column "On this page" (About, For agents, the Galleries page, the Licence), and the windows #1065 names. */
const COLUMN_PAGES = builtAddresses('.html').filter(drawsBlumesColumn)
const COLUMN_WINDOWS = [
  { width: 1280, height: 720 },
  { width: 1280, height: 900 },
] as const

/**
 * Lists what of Blume's column "On this page" takes the keyboard, in order: its links, then "Scroll to top" and "Copy
 * page".
 *
 * @param page - The browser's page.
 * @returns The words of each.
 */
async function columnStops(page: Page): Promise<string[]> {
  return page
    .locator('[data-blume-toc]')
    .locator('a[href], button')
    .evaluateAll((stops) => stops.map((stop) => stop.textContent.trim()))
}

/**
 * Says what has the focus and whether a reader sees it: where it is in Blume's column, whether it is drawn whole there
 * (below the column's cut and the bar's foot) and inside the window.
 *
 * @param page - The browser's page.
 * @returns The focused element's words, and "whole" or what is wrong.
 */
async function focusSeen(page: Page): Promise<string> {
  return page.evaluate(() => {
    const focused = document.activeElement
    // The page's body has the focus when nothing has it
    if (focused === null || focused === document.body) {
      return 'BODY'
    }
    const words = focused.textContent.trim()
    const column = focused.closest('[data-blume-toc]')
    // A stop outside the column is named only
    if (column === null) {
      return `${words} (outside the column)`
    }
    const barFoot =
      document.querySelector('.site-header')?.getBoundingClientRect().bottom ??
      0
    const style = getComputedStyle(column)
    const cut = style.clipPath.startsWith('inset(')
      ? Number.parseFloat(style.clipPath.slice('inset('.length))
      : 0
    const drawnTop = column.getBoundingClientRect().top + cut
    const place = focused.getBoundingClientRect()
    const isWhole =
      style.visibility !== 'hidden' &&
      place.top >= Math.max(barFoot, drawnTop) - 0.5 &&
      place.bottom <= innerHeight + 0.5
    return `${words} ${isWhole ? 'whole' : `not seen whole at ${String(Math.round(place.top))}..${String(Math.round(place.bottom))}px`}`
  })
}

// Each page and each window is a test of its own
for (const address of COLUMN_PAGES) {
  // Each window #1065 names
  for (const { width, height } of COLUMN_WINDOWS) {
    // protects=a reader who walks the end of About or For agents with Tab reaches the column "On this page", "Scroll to top"
    // and "Copy page", and sees each whole when it takes the focus (#1065: at 1280x720 the walk went from the pager to the
    // footer); fails_when=a stop of the column is skipped, or takes the focus cut, behind the bar or out of the window;
    // no_claim=a screen reader's reading of the column
    test(
      `a Tab walk from the pager reaches every link of the column “On this page”, Scroll to top and Copy page, each whole when it takes the focus: ${address} at ${String(width)}x${String(height)} (#1065)`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        await page.setViewportSize({ width, height })
        await openAtTheEnd(page, address)
        const stops = await columnStops(page)
        // The reader is at the pager, at the page's end, where the end of the grid has pushed the column up
        await page
          .locator('nav[aria-label="Pagination"] a')
          .last()
          .evaluate((card) => {
            // The card is a link, which takes the focus without the page moving
            if (card instanceof HTMLElement) {
              card.focus({ preventScroll: true })
            }
          })
        const walked: string[] = []

        // Act
        for (const stop of stops) {
          await pressTab(page)
          // The browser's scroll to the stop, smooth here, and the frame of its cut end before it is read
          await expect.poll(async () => focusSeen(page)).toBe(`${stop} whole`)
          walked.push(await focusSeen(page))
        }

        // Assert
        expect(walked).toEqual(stops.map((stop) => `${stop} whole`))
      },
    )

    // protects=a focus on a link of the column stays on it when the page goes to its end, by any key or the wheel, and
    // never falls to the page's body (#1065: End dropped it to BODY, DESIGN.md "Focus never falls to the page body");
    // fails_when=End, Page Down or a wheel to the end leaves the focus on the body; no_claim=where the next Tab goes,
    // which the walk above reads
    test(
      `a focus on a link of the column stays on it when End, Page Down or a wheel takes the page to its end: ${address} at ${String(width)}x${String(height)} (#1065)`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        await page.setViewportSize({ width, height })
        await page.goto(address)
        await waitForArrivalToEnd(page)
        const firstLink = page.locator('[data-blume-toc] a[href]').first()
        const words = (await firstLink.textContent())?.trim() ?? ''
        const focusAfter = async (
          takeToTheEnd: () => Promise<void>,
        ): Promise<string> => {
          await page.evaluate(() => {
            scrollTo({ top: 0, behavior: 'instant' })
          })
          await firstLink.focus()
          await takeToTheEnd()
          await expect
            .poll(async () =>
              page.evaluate(
                () =>
                  innerHeight + scrollY >=
                  document.documentElement.scrollHeight - 1,
              ),
            )
            .toBe(true)
          return page.evaluate(() =>
            document.activeElement === document.body
              ? 'BODY'
              : (document.activeElement?.textContent.trim() ?? 'nothing'),
          )
        }

        // Act
        const afterEnd = await focusAfter(async () => {
          await page.keyboard.press('End')
        })
        const afterPageDown = await focusAfter(async () => {
          const isAtTheEnd = async (): Promise<boolean> =>
            page.evaluate(
              () =>
                innerHeight + scrollY >=
                document.documentElement.scrollHeight - 1,
            )
          const scrollAtRest = async (): Promise<number> =>
            page.evaluate(async () => {
              // The page's scroll stands still for two frames: a Page Down's smooth scroll has ended
              for (let last = scrollY; ; last = scrollY) {
                await new Promise((resolve) => requestAnimationFrame(resolve))
                await new Promise((resolve) => requestAnimationFrame(resolve))
                // A scroll that moved nothing over the two frames is at rest
                if (scrollY === last) {
                  return scrollY
                }
              }
            })
          // Page Down until the end, each held until the page moves: WebKit scrolls nothing for a key let go at once
          for (let press = 0; press < 20; press += 1) {
            const before = await scrollAtRest()
            // The page at its end, once its scroll has come to rest, takes no more Page Down
            if (await isAtTheEnd()) {
              break
            }
            await page.keyboard.down('PageDown')
            await expect
              .poll(async () => page.evaluate(() => scrollY))
              .not.toBe(before)
            await page.keyboard.up('PageDown')
          }
        })
        const afterWheel = await focusAfter(async () => {
          await page.mouse.move(640, 400)
          await page.mouse.wheel(0, 20_000)
        })

        // Assert
        expect([afterEnd, afterPageDown, afterWheel]).toEqual([
          words,
          words,
          words,
        ])
      },
    )

    // protects=a reader whose focus is on a link of the column can press a footer link at the page's end, the focus kept
    // on the column's link until the press (#1065: the column hid the focused link as the page reached its end, so the
    // focus had fallen to the body before the press); fails_when=the focus is on the body before the press, or the press
    // lands on anything but the footer's link; no_claim=where the focus goes under the press, the browser's own: Chromium
    // and Firefox give it to the link, WebKit to no link (CLAUDE.md, "WebKit on a Mac")
    test(
      `a press on a footer link at the page’s end lands on the link, the focus kept on the column’s link until it: ${address} at ${String(width)}x${String(height)} (#1065)`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        await page.setViewportSize({ width, height })
        await page.goto(address)
        await waitForArrivalToEnd(page)
        const firstLink = page.locator('[data-blume-toc] a[href]').first()
        const words = (await firstLink.textContent())?.trim() ?? ''
        await firstLink.focus()
        await page.keyboard.press('End')
        // The page scrolls smoothly to its end: the footer's link is pressed where it then stands
        await expect
          .poll(async () =>
            page.evaluate(
              () =>
                innerHeight + scrollY >=
                document.documentElement.scrollHeight - 1,
            ),
          )
          .toBe(true)
        const footerLink = page.locator('footer a[href]').first()
        const box = await footerLink.boundingBox()
        const x = (box?.x ?? 0) + (box?.width ?? 0) / 2
        const y = (box?.y ?? 0) + (box?.height ?? 0) / 2

        // Act
        const focusBeforeThePress = await page.evaluate(() =>
          document.activeElement === document.body
            ? 'BODY'
            : (document.activeElement?.textContent.trim() ?? 'nothing'),
        )
        const pressedPart = await page.evaluate(
          ([pointX, pointY]) => {
            const link = document
              .elementFromPoint(pointX ?? 0, pointY ?? 0)
              ?.closest('a')
            return link?.closest('footer')
              ? 'a link of the footer'
              : 'not the footer'
          },
          [x, y],
        )
        await page.mouse.move(x, y)
        await page.mouse.down()
        await page.mouse.move(0, 0)
        await page.mouse.up()

        // Assert
        expect([focusBeforeThePress, pressedPart]).toEqual([
          words,
          'a link of the footer',
        ])
      },
    )

    // protects=a mouse at the end of About or For agents presses "Scroll to top" and "Copy page" (#1065: both were drawn
    // away with the column); fails_when=either is not drawn at the end, or something else takes a press at its middle;
    // no_claim=what Copy page copies, which tests/site/agents.spec.ts reads
    test(
      `at the page’s end a mouse presses Scroll to top and Copy page: ${address} at ${String(width)}x${String(height)} (#1065)`,
      { tag: '@desktop' },
      async ({ page }) => {
        // Arrange
        await page.setViewportSize({ width, height })
        await openAtTheEnd(page, address)
        const actions = ['[data-blume-scroll-top]', '[data-blume-copy-page]']

        // Act
        const pressed = await page.evaluate((selectors) => {
          return selectors.map((selector) => {
            const action = document.querySelector(
              `[data-blume-toc] ${selector}`,
            )
            const place = action?.getBoundingClientRect()
            // An action with no box is not there to press
            if (action === null || place === undefined || place.height === 0) {
              return `${selector}: not there`
            }
            const hit = document.elementFromPoint(
              place.left + place.width / 2,
              place.top + place.height / 2,
            )
            return `${selector}: ${hit !== null && action.contains(hit) ? 'pressed' : 'covered'}`
          })
        }, actions)
        await page.locator('[data-blume-toc] [data-blume-scroll-top]').click()
        await expect.poll(async () => page.evaluate(() => scrollY)).toBe(0)

        // Assert
        expect(pressed).toEqual([
          '[data-blume-scroll-top]: pressed',
          '[data-blume-copy-page]: pressed',
        ])
      },
    )
  }
}

/** The pages of #1067 and #1075: the three exhibitions and the eight systems, read from the build. */
const TRACK_PAGES = builtAddresses('.html').filter((address) =>
  /^\/(?:exhibitions|systems)\/[^/]+$/u.test(address),
)

/** The low windows of #1067 and #1075. */
const TRACK_WINDOWS = [
  { width: 1280, height: 720 },
  { width: 1280, height: 700 },
  { width: 768, height: 700 },
] as const

// Each window is a test of its own
for (const { width, height } of TRACK_WINDOWS) {
  // protects=at an exhibition's or a system's end in a low window the section track is there whole, and a press near the
  // top, the middle and the foot of each pill presses that pill, never a link of the top bar (#1067: a press on a pill's
  // top opened Variants or Atlas; #1075); fails_when=a pill stands part behind the bar, or something else takes a press on
  // it; no_claim=the section a press brings, which section-track-press.spec.ts reads
  test(
    `at the end of an exhibition and of a system every pill of the section track takes a press over its whole height, and a click on one goes to its section: ${String(width)}x${String(height)} (#1067, #1075)`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await page.setViewportSize({ width, height })
      const missed: string[] = []
      const reached: string[] = []

      // Act
      for (const address of TRACK_PAGES) {
        await openAtTheEnd(page, address)
        const presses = await page.evaluate(() =>
          [...document.querySelectorAll('.section-nav a[href]')].flatMap(
            (pill) => {
              const place = pill.getBoundingClientRect()
              const track = (
                pill.closest('.section-track') ?? pill
              ).getBoundingClientRect()
              const shownLeft = Math.max(place.left, track.left)
              const shownRight = Math.min(place.right, track.right)
              // A pill that the track's own scroll keeps out of its box does not show, and a press cannot reach it
              if (shownRight - shownLeft < 8) {
                return []
              }
              return [3, place.height / 2, place.height - 3].flatMap(
                (depth) => {
                  const hit = document.elementFromPoint(
                    (shownLeft + shownRight) / 2,
                    place.top + depth,
                  )
                  return hit !== null && pill.contains(hit)
                    ? []
                    : [
                        `"${pill.textContent.trim()}" at ${String(Math.round(place.top + depth))}px`,
                      ]
                },
              )
            },
          ),
        )
        missed.push(...presses.map((press) => `${address}: ${press}`))
        const firstPill = page.locator('.section-nav a[href]').first()
        const target = (await firstPill.getAttribute('href')) ?? ''
        const box = await firstPill.boundingBox()
        await page.mouse.click(
          (box?.x ?? 0) + (box?.width ?? 0) / 2,
          (box?.y ?? 0) + 4,
        )
        await expect.poll(() => new URL(page.url()).hash).toBe(target)
        reached.push(address)
      }

      // Assert
      expect([missed, reached]).toEqual([[], TRACK_PAGES])
    },
  )
}

// protects=the keyboard reaches each pill of the section track whole in the window, and at the page's end a pill that
// takes the focus stands whole under the bar without a scroll (#1067); fails_when=a pill is out of the Tab order, or takes
// the focus cut or behind the bar; no_claim=the fades of a track that scrolls, which section-track-keyboard.spec.ts reads
test(
  'the keyboard reaches each pill of an exhibition’s section track whole, and at the page’s end a focused pill stands whole under the bar: 1280x700 (#1067)',
  { tag: '@desktop' },
  async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 700 })
    await page.goto('/exhibitions/five-ways-to-wait')
    await waitForArrivalToEnd(page)
    const pills = page.locator('.section-nav a[href]')
    const words = await pills.evaluateAll((links) =>
      links.map((link) => link.textContent.trim()),
    )
    const seen = async (): Promise<string> =>
      page.evaluate(() => {
        const focused = document.activeElement
        const place = focused?.getBoundingClientRect()
        const barFoot =
          document.querySelector('.site-header')?.getBoundingClientRect()
            .bottom ?? 0
        return `${focused?.textContent.trim() ?? ''} ${place !== undefined && place.top >= barFoot - 0.5 && place.bottom <= innerHeight ? 'whole' : 'not whole'}`
      })
    await pills.first().focus()
    await pressTab(page, 'back')
    const walked: string[] = []

    // Act
    for (const word of words) {
      await pressTab(page)
      await expect.poll(seen).toBe(`${word} whole`)
      walked.push(await seen())
    }
    await openAtTheEnd(page, '/exhibitions/five-ways-to-wait')
    const scrollAtTheEnd = await page.evaluate(() => scrollY)
    await pills.last().focus()
    const atTheEnd = await seen()
    const scrollAfterTheFocus = await page.evaluate(() => scrollY)

    // Assert
    expect([walked, atTheEnd, scrollAfterTheFocus]).toEqual([
      words.map((word) => `${word} whole`),
      `${words.at(-1) ?? ''} whole`,
      scrollAtTheEnd,
    ])
  },
)

// Each window at which the decision page's column stands beside the article and its container's end cuts it
for (const { width, height } of [
  { width: 1280, height: 900 },
  { width: 1024, height: 768 },
] as const) {
  // protects=the focused link of a decision page's column at the page's end shows its whole ring, and "you are here" its
  // bar, both drawn outside the column's box (the review of the pull request: the cut's sides clipped them; DESIGN.md,
  // the focus mark: "No frame cuts it"); fails_when=the cut clips the column's sides or its foot; no_claim=the ring's
  // look, which the focus mark's own tests read
  test(
    `at a decision page’s end the cut of its column takes only its top: a focused link keeps its whole ring and “you are here” its bar: ${String(width)}x${String(height)} (#1065)`,
    { tag: '@desktop' },
    async ({ page }) => {
      // Arrange
      await page.setViewportSize({ width, height })
      await openAtTheEnd(page, '/decisions/contents-beside-or-sections-folded')
      const lastLink = page.locator('.decision-contents a[href]').last()
      await lastLink.evaluate((link) => {
        // The link takes the focus where it stands, as a Tab onto it from the article would leave it at the end
        if (link instanceof HTMLElement) {
          link.focus({ preventScroll: true })
        }
      })

      // Act
      const reaches = async (): Promise<string> =>
        page.evaluate(() => {
          const column = document.querySelector('.decision-contents')
          const focused = document.activeElement
          const style = column === null ? null : getComputedStyle(column)
          // A column with no cut clips nothing
          if (
            column === null ||
            style === null ||
            focused === null ||
            !style.clipPath.startsWith('inset(')
          ) {
            return 'no cut'
          }
          const [top = 0, right = top, bottom = top, left = right] =
            style.clipPath
              .slice('inset('.length, -1)
              .split(' ')
              .map((value) => Number.parseFloat(value))
          const box = column.getBoundingClientRect()
          const link = focused.getBoundingClientRect()
          const ring =
            Number.parseFloat(getComputedStyle(focused).outlineWidth) +
            Number.parseFloat(getComputedStyle(focused).outlineOffset)
          const drawn = {
            top: box.top + top,
            right: box.right - right,
            bottom: box.bottom - bottom,
            left: box.left + left,
          }
          // "You are here" is a bar 12px left of the column, and the ring reaches past the link on every side
          const isRingWhole =
            link.top - ring >= drawn.top - 0.5 &&
            link.right + ring <= drawn.right + 0.5 &&
            link.bottom + ring <= drawn.bottom + 0.5 &&
            link.left - ring >= drawn.left - 0.5
          const isBarDrawn = box.left - 12 >= drawn.left - 0.5
          return `ring ${isRingWhole ? 'whole' : 'cut'}, bar ${isBarDrawn ? 'drawn' : 'cut'}`
        })
      // The cut answers the focus in the frame after it moves, keeping the focused link's ring
      await expect.poll(reaches).toBe('ring whole, bar drawn')

      // Assert
      expect(await reaches()).toBe('ring whole, bar drawn')
    },
  )
}
