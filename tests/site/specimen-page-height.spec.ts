import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { builtAddresses, pagesInParts, withOpenStates } from './built-pages.ts'

/**
 * A specimen page ends where its own content ends (the visual scan of production, finding `v1-scan-S02-1`). The fake
 * application is one window tall and scrolls inside itself, but an element that is `position: absolute` and has no
 * positioned parent lies against the page, not against the scrolling area, and takes the place it would have had in the
 * scrolling content: the hidden words of a row (`sr-only`) stood 1,597px down on `file-upload--drop-and-paste`, so the
 * document scrolled past the app into a black screen with nothing on it. Five pages had it (the file upload, the password
 * rules, the task steps, the node graph's hints and the sign-in keypad's sample).
 */

/** The time a test that opens a part of the specimens allows for each page: its load, its island and its measure. */
const MS_PER_PAGE = 6_000

/** The specimens' pages: bare documents of a fake application, without the site's top bar. */
const SPECIMEN_PAGE = /^\/specimens\//u

/** What a page measured of how far its document reaches past its own content. */
interface DocumentTail {
  /** How many px the document is taller than the window and the body together need; 0 or 1 when it ends where its content ends. */
  readonly tailPx: number
  /** The absolute element, lying against the page, that reaches furthest down, as a line to read; `null` when there is none. */
  readonly furthest: string | null
}

/**
 * Measures how far the document reaches past the window and past its own body, and names the element that lies against the
 * page and reaches furthest down. It runs in the browser's page, and so it uses nothing outside itself.
 *
 * @returns The tail and the furthest element.
 */
function readDocumentTail(): DocumentTail {
  const root = document.documentElement
  const bodyBottom = Math.ceil(
    document.body.getBoundingClientRect().bottom + window.scrollY,
  )
  const tailPx = root.scrollHeight - Math.max(window.innerHeight, bodyBottom)
  let furthest: Element | null = null
  let furthestBottom = 0
  // An absolute element with no positioned parent lies against the page: the body is the parent it reports
  for (const element of document.body.querySelectorAll('*')) {
    const isAgainstThePage =
      getComputedStyle(element).position === 'absolute' &&
      element instanceof HTMLElement &&
      element.offsetParent === document.body
    const bottom = element.getBoundingClientRect().bottom + window.scrollY
    // Of those, the one that reaches furthest down is the one to name
    if (isAgainstThePage && bottom > furthestBottom) {
      furthest = element
      furthestBottom = bottom
    }
  }
  const words = (furthest?.textContent ?? '').trim().slice(0, 24)
  return {
    tailPx,
    furthest:
      furthest === null
        ? null
        : `${furthest.tagName.toLowerCase()}.${String(furthest.getAttribute('class')).slice(0, 40)} "${words}" bottom=${String(Math.round(furthestBottom))}`,
  }
}

/**
 * Opens a specimen's page and waits until its specimen runs. A measure made before that would pass on a page that is not
 * there yet.
 *
 * @param page - The browser's page.
 * @param address - The specimen page to open, from the build's own files.
 */
async function openWhole(page: Page, address: string): Promise<void> {
  await page.goto(address)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Builds a page that is one window tall and scrolls inside itself, with a hidden word far down its scrolling content.
 *
 * @param page - The browser's page.
 * @param parentStyle - The style of the element that holds the hidden word: `position: relative` keeps it inside the area.
 */
async function openShellWithHiddenWord(
  page: Page,
  parentStyle: string,
): Promise<void> {
  // The viewport line makes the layout viewport the window's own on a phone's engine (without it the page lays out 980px wide
  // and scales down, so `innerHeight` is 735 in a window of 600). `clip-path` hides the word as the legacy `clip` does, and
  // Firefox alone counts a word that `clip: rect(0 0 0 0)` hides as no overflow of the document
  await page.setContent(`<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>
    html, body { margin: 0; }
    .shell { display: flex; height: 100vh; overflow: hidden; }
    .shell > main { flex: 1; overflow-y: auto; }
    .hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  </style></head><body><div class="shell"><main>
    <div style="height: 2000px"></div>
    <div style="${parentStyle}"><span class="hidden">Uploading</span></div>
    <div style="height: 400px"></div>
  </main></div></body></html>`)
}

// A laptop's window and a phone's, each with its own tests
for (const size of [
  { name: 'a laptop', width: 1280, height: 800, isPhone: false },
  { name: 'a phone', width: 390, height: 844, isPhone: true },
] as const) {
  test.describe(`on ${size.name}`, () => {
    test.use({
      viewport: { width: size.width, height: size.height },
      hasTouch: size.isPhone,
      isMobile: size.isPhone,
    })

    // Every specimen page of the build, in parts of ten pages, each a test of its own so that the part that fails names itself
    for (const part of pagesInParts(
      withOpenStates(
        builtAddresses('.html').filter((address) =>
          SPECIMEN_PAGE.test(address),
        ),
      ),
    )) {
      test(`no specimen page of ${part.name} scrolls past its own content at ${String(size.width)}px`, async ({
        page,
      }) => {
        // Arrange
        // The test opens each page of its part once, so the time it has grows with the part
        test.setTimeout(MS_PER_PAGE * part.addresses.length)
        await page.emulateMedia({ reducedMotion: 'reduce' })
        const longPages: string[] = []

        // Act
        // Each page: how far its document reaches past its content, and what lies against the page and reaches furthest
        for (const address of part.addresses) {
          await openWhole(page, address)
          const { tailPx, furthest } = await page.evaluate(readDocumentTail)
          // A document that ends with its content says nothing; a longer one names the element that lies against the page
          if (tailPx > 1) {
            longPages.push(
              `${address}: ${String(tailPx)}px of nothing under the content, furthest ${String(furthest)}`,
            )
          }
        }

        // Assert
        expect(longPages).toEqual([])
      })
    }
  })
}

test('a hidden word that lies against the page grows the document past the window, and the measure names it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 800, height: 600 })
  await openShellWithHiddenWord(page, '')

  // Act
  const { tailPx, furthest } = await page.evaluate(readDocumentTail)

  // Assert
  expect(tailPx).toBe(1401)
  expect(furthest).toBe('span.hidden "Uploading" bottom=2001')
})

test('a hidden word whose parent is positioned stays inside the scrolling area and the document ends at the window', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 800, height: 600 })
  await openShellWithHiddenWord(page, 'position: relative')

  // Act
  const { tailPx, furthest } = await page.evaluate(readDocumentTail)

  // Assert
  expect(tailPx).toBe(0)
  expect(furthest).toBeNull()
})

test('a page that has content in the flow under its app is taller than the window and no fault', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 800, height: 600 })
  // The viewport line makes the layout viewport the window's own on a phone's engine, as in the page above
  await page.setContent(`<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>
    html, body { margin: 0; }
    .shell { height: 100vh; overflow: hidden; }
  </style></head><body><div class="shell"></div><section style="height: 500px"></section></body></html>`)

  // Act
  const { tailPx } = await page.evaluate(readDocumentTail)

  // Assert
  expect(tailPx).toBe(0)
})
