import { once } from 'node:events'
import { createServer } from 'node:http'
import { setTimeout } from 'node:timers/promises'

import { expect, test } from '@playwright/test'
import type { Locator } from '@playwright/test'

import { waitForArrivalToEnd } from './arrival-settled.ts'
import { pressTab } from './tab-key.ts'

/**
 * The home page and the Atlas index, the front doors of the site: each opens with a headline, a picture made of the
 * site's own stills and one white main action, and shows every area with a sentence (`DESIGN.md`, "The front doors").
 */

/** The windows the front doors are looked at in, as `DESIGN.md` names them. */
const WIDTHS_PX = [390, 768, 1280]

/** The height of the window; any height shows the same layout. */
const WINDOW_HEIGHT_PX = 900

/**
 * Says whether a picture has loaded and decodes, once the page has asked for it: a lazy picture asks for its file only
 * when it comes near the window, and Firefox calls off a `decode()` asked before that request with "Invalid image
 * request" (#778), so the read waits for the picture's own load, or its error, and only then decodes it.
 *
 * @param picture - The `<img>`, brought into view.
 * @returns Whether it loaded with a width of its own and decoded; `false` for a picture whose file is missing or broken.
 */
async function hasPictureLoaded(picture: Locator): Promise<boolean> {
  return picture.evaluate(async (image) => {
    // Only a picture has a file to load
    if (!(image instanceof HTMLImageElement)) {
      return false
    }
    // A picture still on its way ends with its load or its error; one that ended already says so by `complete`
    if (!image.complete) {
      await new Promise((resolve) => {
        image.addEventListener('load', resolve, { once: true })
        image.addEventListener('error', resolve, { once: true })
      })
    }
    return image.decode().then(
      () => image.naturalWidth > 0,
      () => false,
    )
  })
}

// protects=the read of the Atlas's Systems tile sees a picture that never loads; fails_when=a tile whose picture's file
// is missing reads as loaded, so that the test of the tile passes with no picture; no_claim=the tile's words and link
test('the read of the Systems tile’s picture says it has not loaded when its file is missing (768px)', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 768, height: WINDOW_HEIGHT_PX })
  await page.route('**/stills/**', async (route) => {
    await route.fulfill({ status: 404, body: '' })
  })
  await page.goto('/atlas')
  const tile = page.locator('.atlas-tile').last()

  // Act
  await tile.scrollIntoViewIfNeeded()
  const hasLoaded = await hasPictureLoaded(tile.locator('img'))

  // Assert
  await expect(tile).toHaveAttribute('data-area-id', 'systems')
  expect(hasLoaded).toBe(false)
})

/** How long a slow line holds back the second half of the home page: long enough for the browser to draw the first. */
const HELD_BACK_MS = 500

/**
 * Serves the site from an address of its own, as a slow line brings the home page: the first part of its HTML ends in
 * the middle of the list of worked examples, and the rest comes {@link HELD_BACK_MS} later. Every other file comes from
 * the build's own server as it is.
 *
 * @param site - The address of the build's server.
 * @returns The address of the slow server, and the function that stops it.
 */
async function serveHomeInTwoParts(
  site: string,
): Promise<{ readonly address: string; readonly stop: () => void }> {
  const server = createServer((request, response) => {
    void (async (): Promise<void> => {
      const answer = await fetch(new URL(request.url ?? '/', site))
      const body = Buffer.from(await answer.arrayBuffer())
      response.writeHead(answer.status, {
        'content-type': answer.headers.get('content-type') ?? '',
      })
      // The home page alone comes in two parts
      if (request.url === '/') {
        const cut = body.indexOf('/stills/kanban-board--columns.png')
        response.write(body.subarray(0, cut))
        await setTimeout(HELD_BACK_MS)
        response.end(body.subarray(cut))
        return
      }
      response.end(body)
    })()
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  // A server that listens on a port has an address with that port
  const port =
    typeof address === 'object' && address !== null ? address.port : 0
  return {
    address: `http://127.0.0.1:${port}/`,
    stop: (): void => {
      server.closeAllConnections()
      server.close()
    },
  }
}

// Each width is a set of tests of its own
for (const width of WIDTHS_PX) {
  // protects=a reader of the home page at any width meets one headline, a lead, the facts, the search field, one white
  // main action beside a dark pill, the worked example, then the stage and the Atlas, in that order and 32, 24, 40 and
  // 48px apart, and one picture, the example's still; fails_when=the opening loses its headline, its field, its main
  // action or its example, a second control is white, the order or a gap changes, or another image comes; no_claim=the
  // words and the look are judged by a reader
  test(`the home page opens with a headline, a lead, its facts, the search field, one white main action, the worked example and the stage, in that order, with the example's still its one picture (${width}px)`, async ({
    page,
  }) => {
    // Arrange
    // The gaps are those of a page at rest: while the blocks of an arriving page rise (28px, each from its own moment) a
    // box is measured part of the way, which a slow machine did (the stage 52px and 57px under the pills, not 48)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })

    // Act
    await page.goto('/')
    const opening = page.locator('[data-page-opening]')
    const whitePills = await page
      .locator('[data-home-page] .pill')
      .evaluateAll((pills) =>
        pills
          .filter(
            (pill) =>
              getComputedStyle(pill).backgroundColor === 'rgb(255, 255, 255)',
          )
          .map((pill) => pill.textContent.trim()),
      )
    const boxes = await page.evaluate(() => {
      const edgesOf = (selector: string): [number, number] => {
        const box = document.querySelector(selector)?.getBoundingClientRect()
        return [Math.round(box?.top ?? -1), Math.round(box?.bottom ?? -1)]
      }
      return {
        title: edgesOf('[data-home-page] .page-title'),
        lead: edgesOf('[data-home-page] .page-lead'),
        facts: edgesOf('[data-home-page] .page-facts'),
        field: edgesOf('[data-home-page] [data-open-search]'),
        pills: edgesOf('[data-home-page] .page-actions'),
        example: edgesOf('[data-home-page] [data-home-example]'),
        stage: edgesOf('[data-home-page] [data-home-parts]'),
        atlas: edgesOf('[data-home-page] #library-heading'),
      }
    })

    // Assert
    await expect(opening.getByRole('heading', { level: 1 })).toHaveCount(1)
    await expect(
      opening.getByText(
        'Seen something on a screen that you cannot name? Describe it in your own words and find the name to give a coding agent.',
        { exact: true },
      ),
    ).toBeVisible()
    await expect(opening.getByRole('listitem').first()).toContainText(
      'entries in',
    )
    await expect(
      opening.getByRole('button', { name: 'Search or describe a UI' }),
    ).toBeVisible()
    await expect(
      opening.getByRole('link', { name: 'Browse the Atlas' }),
    ).toHaveAttribute('href', '/atlas')
    await expect(
      opening.getByRole('link', { name: 'See every variant' }),
    ).toHaveAttribute('href', '/variants')
    expect(whitePills).toEqual(['Browse the Atlas'])
    await expect(page.locator('[data-home-page] img')).toHaveCount(1)
    await expect(
      page.locator('[data-home-example] .still-picture img'),
    ).toHaveAttribute('src', /^\/stills\/[\w-]+\.png$/u)
    await expect(page.locator('[data-home-parts] .home-part')).toHaveCount(6)
    // The order, top to bottom, and the gaps the design names: the field 32px under the facts, the pills 24px under the
    // field, the example 40px under the pills and the stage 48px under the example
    expect(boxes.title[1]).toBeLessThanOrEqual(boxes.lead[0])
    expect(boxes.lead[1]).toBeLessThanOrEqual(boxes.facts[0])
    expect(boxes.field[0] - boxes.facts[1]).toBe(32)
    expect(boxes.pills[0] - boxes.field[1]).toBe(24)
    expect(boxes.example[0] - boxes.pills[1]).toBe(40)
    expect(boxes.stage[0] - boxes.example[1]).toBe(48)
    expect(boxes.atlas[0]).toBeGreaterThan(boxes.stage[1])
  })

  // protects=the lead of the home page ends on no line shorter than a quarter of its box, which `text-wrap: balance`
  // gives it; fails_when=the lead's last line is a word or two; no_claim=the words of the lead are judged by a reader
  test(`the lead of the home page has no last line shorter than a quarter of its box (${width}px)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })

    // Act
    await page.goto('/')
    const lines = await page
      .locator('[data-home-page] .page-lead')
      .evaluate((lead) => {
        const range = document.createRange()
        range.selectNodeContents(lead)
        const rects = [...range.getClientRects()]
        const lastLine = rects.reduce((last, rect) =>
          rect.top > last.top ? rect : last,
        )
        return {
          lineCount: new Set(rects.map((rect) => Math.round(rect.top))).size,
          lastLineWidthPx: lastLine.width,
          boxWidthPx: lead.getBoundingClientRect().width,
        }
      })

    // Assert
    expect(lines.lineCount).toBeGreaterThan(1)
    expect(lines.lastLineWidthPx).toBeGreaterThanOrEqual(lines.boxWidthPx / 4)
  })

  // protects=the search field of the home page opens the search dialog with the cursor in its field, by a press of the
  // mouse and by Enter on the focused field; fails_when=the field does nothing, opens the dialog twice or leaves the
  // cursor elsewhere; no_claim=a tap is held by home-parts.spec.ts, which has a touch screen
  test(`the search field of the home page opens the search dialog by the mouse and by Enter (${width}px)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })
    await page.goto('/')
    const field = page
      .locator('[data-page-opening]')
      .getByRole('button', { name: 'Search or describe a UI' })
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    await field.click()
    const openedByMouse = await dialog.isVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await field.focus()
    await page.keyboard.press('Enter')

    // Assert
    expect(openedByMouse).toBe(true)
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('combobox')).toBeFocused()
  })

  // protects=every sentence of the home page stands in its opening, in its stage or under the heading of a section: none
  // stands loose between two blocks; fails_when=a paragraph appears outside them, as the directions did above the
  // heading of the list of areas; no_claim=the words of the sentences are judged by a reader
  test(`every paragraph of the home page is in the opening, in the stage or in a section that has a heading (${width}px)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })

    // Act
    await page.goto('/')
    const looseParagraphs = await page
      .locator('[data-home-page] p')
      .evaluateAll((paragraphs) =>
        paragraphs
          .filter((paragraph) => {
            const isInOpeningOrStage =
              paragraph.closest('[data-page-opening], [data-home-parts]') !==
              null
            const section = paragraph.closest('section')
            const isUnderAHeading =
              section !== null && section.querySelector('h2') !== null
            return !isInOpeningOrStage && !isUnderAHeading
          })
          .map((paragraph) => paragraph.textContent.trim()),
      )
    const headings = await page.locator('[data-home-page] h2').allInnerTexts()

    // Assert
    expect(looseParagraphs).toEqual([])
    expect(headings).toEqual(['Atlas', 'Decisions', 'For agents'])
  })

  // protects=the home page's list of areas is headed "Atlas" and led into by one paragraph that holds the step a row
  // leads to and the directions about an entry page; fails_when=the heading is another name, or the two sentences are
  // two blocks again; no_claim=the rows are held by the area-sentence test below
  test(`the Atlas section of the home page is led into by one paragraph (${width}px)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })

    // Act
    await page.goto('/')
    const section = page.locator('[data-index-library]')
    const leads = await section.locator('.list-lead').allInnerTexts()

    // Assert
    await expect(section.getByRole('heading', { level: 2 })).toHaveText('Atlas')
    expect(leads).toEqual([
      'Choose an area to find a pattern. On an entry page, read what the thing is used for and its checks.',
    ])
  })

  // protects=a reader of the home page or the Atlas finds the decision from the first two pages of the site; fails_when=
  // either page stops linking the decision, or links it through the sidebar only; no_claim=the number of decisions
  test(`the home page and the Atlas index link the decision, in their own content and not in the page tree (${width}px)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })
    const addressOfTheDecision = '/decisions/drawer-over-or-beside'

    // Act
    const linksInContent: Record<string, number> = {}
    // Each front door is asked for the decision in its own content
    for (const address of ['/', '/atlas']) {
      await page.goto(address)
      linksInContent[address] = await page
        // The pager at the foot of the page leads to the decision too: it is the page tree's order, not the page's content
        .locator(
          `#blume-content :not(nav[aria-label="Pagination"]) > a[href="${addressOfTheDecision}"]`,
        )
        .count()
    }

    // Assert
    expect(linksInContent).toEqual({ '/': 1, '/atlas': 1 })
  })

  // protects=a reader of the Atlas index meets the opening with the white main action to every entry by name, and a
  // still for each area; fails_when=the pill goes to the foot of the list again, a second control is white, or a still
  // does not load; no_claim=which still stands for an area and how it is cropped are judged by still-pictures.spec.ts
  test(`the Atlas index opens with a headline, its eyebrow, one white main action to every entry and a still that loads for each area (${width}px)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })

    // Act
    await page.goto('/atlas')
    const opening = page.locator('[data-page-opening]')
    // The tiles below the first screen load as the page scrolls to them: the first three load at once
    const images = page.locator('.atlas-tile img[loading="eager"]')
    const imagesThatLoaded = await images.evaluateAll((pictures) =>
      pictures.map(
        (picture) =>
          picture instanceof HTMLImageElement &&
          picture.complete &&
          picture.naturalWidth > 0,
      ),
    )
    const whitePills = await page
      .locator('[data-atlas-page] .pill')
      .evaluateAll((pills) =>
        pills
          .filter(
            (pill) =>
              getComputedStyle(pill).backgroundColor === 'rgb(255, 255, 255)',
          )
          .map((pill) => pill.textContent.trim()),
      )

    // Assert
    await expect(opening.getByText('Atlas', { exact: true })).toBeVisible()
    await expect(opening.getByRole('heading', { level: 1 })).toHaveCount(1)
    await expect(
      opening.getByRole('link', { name: 'Browse all entries' }),
    ).toHaveAttribute('href', '/atlas/a-z')
    expect(whitePills).toEqual(['Browse all entries'])
    await expect(
      page.getByRole('link', { name: 'Browse all entries' }),
    ).toHaveCount(1)
    expect(imagesThatLoaded).toEqual([true, true, true])
    await expect(page.locator('.atlas-tile img')).toHaveCount(
      await page.locator('.atlas-tile').count(),
    )
  })

  // protects=the worked example under the home page's field is another one for another visit: its description, its name, its
  // link and its still all of one entry, and a press on the still opens that entry on that variant; fails_when=every visit
  // meets the same example, a part of it stays another entry's, the link leads elsewhere, or the still takes no press;
  // no_claim=which entries are examples is chosen by a person, and their words are the entries' own (home-view.test.ts)
  for (const { random, texts, still, address } of [
    {
      random: 0,
      texts: [
        'For example',
        '"panel that slides out from the right edge"',
        'Drawer',
      ],
      still: '/stills/drawer--overlay.png',
      address: /\/atlas\/components\/drawer\?variant=drawer--overlay$/u,
    },
    {
      random: 0.999,
      texts: [
        'For example',
        '"a half-circle dial with a needle pointing at a number, like a car speedometer"',
        'Gauge',
      ],
      still: '/stills/gauge--readouts.png',
      address: /\/atlas\/components\/gauge\?variant=gauge--readouts$/u,
    },
  ]) {
    test(`a visit whose random number is ${String(random)} meets a worked example of its own, and a press anywhere on it opens the entry on that variant (${width}px)`, async ({
      page,
    }) => {
      // Arrange
      await page.addInitScript((held) => {
        Math.random = () => held
      }, random)
      await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })
      await page.goto('/')
      const example = page.locator('[data-home-example]')

      // Act
      const textsShown = await example
        .locator('p, .home-example-name')
        .allInnerTexts()
      // The still lies under the link's stretched box: the press is aimed at the still's middle, where a finger lands
      const picture = example.locator('.still-picture')
      const stillShown = await picture.locator('img').getAttribute('src')
      await picture.scrollIntoViewIfNeeded()
      const box = await picture.boundingBox()
      await page.mouse.click(
        (box?.x ?? 0) + (box?.width ?? 0) / 2,
        (box?.y ?? 0) + (box?.height ?? 0) / 2,
      )

      // Assert
      expect(textsShown).toEqual(texts)
      expect(stillShown).toBe(still)
      await expect(page).toHaveURL(address)
    })
  }

  // protects=the keyboard goes from the opening's last pill to the worked example and then to the stage's first part, so
  // the order from the opening to the stage holds end to end; fails_when=the example takes no stop, or a stop stands
  // between it and the stage; no_claim=the stops inside the stage are held by home-parts.spec.ts
  test(`a Tab from "See every variant" lands on the worked example's link, and the next on the stage's first part (${width}px)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })
    await page.goto('/')
    const exampleLink = await page
      .locator('[data-home-example] a')
      .getAttribute('href')
    await page.getByRole('link', { name: 'See every variant' }).focus()

    // Act
    await pressTab(page)
    const atTheExample = await page.evaluate(() =>
      document.activeElement?.closest('[data-home-example]') === null
        ? null
        : document.activeElement?.getAttribute('href'),
    )
    await pressTab(page)
    const atTheStage = await page.evaluate(() =>
      document.activeElement?.closest('[data-home-parts]') === null
        ? null
        : document.activeElement?.textContent.trim(),
    )

    // Assert
    expect(exampleLink).toMatch(/^\/atlas\/[\w-]+\/[\w-]+\?variant=[\w-]+$/u)
    expect([atTheExample, atTheStage]).toEqual([
      exampleLink,
      'Segmented control',
    ])
  })

  // protects=the home page ends with a panel that points coding agents to their page by its own title, with a dark pill;
  // fails_when=the panel goes, its pill is white or leads elsewhere; no_claim=the sentence is judged by a reader
  test(`the home page ends with a panel for agents, whose dark pill opens /agents (${width}px)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })
    await page.goto('/')
    const panel = page.locator('[data-home-agents]')

    // Act
    const isLastBlock = await panel.evaluate(
      (element) => element.nextElementSibling === null,
    )
    const pillGround = await panel
      .getByRole('link', { name: 'For agents' })
      .evaluate((pill) => getComputedStyle(pill).backgroundColor)

    // Assert
    await expect(panel.getByRole('heading', { level: 2 })).toHaveText(
      'For agents',
    )
    await expect(
      panel.getByRole('link', { name: 'For agents' }),
    ).toHaveAttribute('href', '/agents')
    expect(isLastBlock).toBe(true)
    expect(pillGround).not.toBe('rgb(255, 255, 255)')
  })

  // protects=the Atlas ends its tiles with Systems, which links the systems' index, counts the systems and shows a still
  // that loads; fails_when=the tile goes, leads elsewhere, counts something else or has no picture; no_claim=what the
  // crop shows is held by still-pictures.spec.ts
  test(`the Atlas's last tile is Systems: a still, "8 systems", the area's sentence and a link to /systems (${width}px)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })
    await page.goto('/atlas')
    const tile = page.locator('.atlas-tile').last()

    // Act
    await tile.scrollIntoViewIfNeeded()
    const hasLoaded = await hasPictureLoaded(tile.locator('img'))

    // Assert
    await expect(tile).toHaveAttribute('data-area-id', 'systems')
    await expect(tile.getByRole('link')).toHaveAttribute('href', '/systems')
    await expect(tile.getByRole('link')).toHaveText('Systems')
    await expect(tile.locator('.atlas-tile-count')).toHaveText('8 systems')
    await expect(
      tile.getByText('The design systems, one page for each.'),
    ).toBeVisible()
    expect(hasLoaded).toBe(true)
  })

  // protects=the Atlas offers four reading paths under its tiles and before its decisions, each a job and its entries in
  // order as an ordered list, and every row is one link whose target is the whole row; fails_when=a path or a step goes,
  // the order changes, the section moves, or a press beside a name misses the link; no_claim=a finger's 44px is held by
  // touch.spec.ts
  test(`the Atlas offers four reading paths in order under its tiles, each row's whole box its link (${width}px)`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })
    await page.goto('/atlas')
    // While the page arrives, WebKit moves its scroll under the row that is measured below (#1165)
    await waitForArrivalToEnd(page)
    const section = page.locator('[data-reading-paths]')

    // Act
    const jobs = await section.locator('h3').allInnerTexts()
    const formSteps = await section
      .getByRole('list', { name: 'Build a form' })
      .getByRole('link')
      .allInnerTexts()
    const order = await page.evaluate(() => {
      const tiles = document.querySelector('.atlas-tiles')
      const paths = document.querySelector('[data-reading-paths]')
      const decisions = document.querySelector('[data-index-decisions]')
      return [
        tiles !== null &&
          paths !== null &&
          Boolean(
            tiles.compareDocumentPosition(paths) &
            Node.DOCUMENT_POSITION_FOLLOWING,
          ),
        paths !== null &&
          decisions !== null &&
          Boolean(
            paths.compareDocumentPosition(decisions) &
            Node.DOCUMENT_POSITION_FOLLOWING,
          ),
      ]
    })
    const firstRow = section.locator('.reading-path-steps > li').first()
    await firstRow.scrollIntoViewIfNeeded()
    const box = await firstRow.boundingBox()
    const linkAtTheRowsEnd = await page.evaluate(
      ({ x, y }) => document.elementFromPoint(x, y)?.closest('a')?.textContent,
      { x: (box?.x ?? 0) + (box?.width ?? 0) - 4, y: (box?.y ?? 0) + 4 },
    )

    // Assert
    await expect(section.getByRole('heading', { level: 2 })).toHaveText(
      'Reading paths',
    )
    expect(jobs).toEqual([
      'Build a form',
      'Show that something is loading',
      'Lay out a page',
      'Make it work with a keyboard',
    ])
    expect(formSteps).toEqual([
      'Form',
      'Form field',
      'Text input',
      'Required field indicator',
      'Inline validation',
      'Error message',
    ])
    expect(order).toEqual([true, true])
    expect(linkAtTheRowsEnd).toBe('Form')
    expect(box?.height).toBeGreaterThanOrEqual(44)
  })

  // protects=no part of either front door reaches past the window's right edge; fails_when=a tile, a still or a row is
  // wider than the column; no_claim=only the page's own width is measured, not a box inside it
  test(`neither front door scrolls sideways (${width}px)`, async ({ page }) => {
    // Arrange
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })
    const overflowPxByAddress: Record<string, number> = {}

    // Act
    // Each front door is measured once the page has been opened
    for (const address of ['/', '/atlas']) {
      await page.goto(address)
      overflowPxByAddress[address] = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      )
    }

    // Assert
    expect(overflowPxByAddress).toEqual({ '/': 0, '/atlas': 0 })
  })
}

// protects=the headline of the home page and the Atlas index is the display step from 64rem and the documentation title
// step below, so that a front door reads as the first page; fails_when=either headline is set at another size;
// no_claim=the line height and the tracking are held by design-document.test.ts
test('the headline of a front door is 64px from 1024px and 40px below it', async ({
  page,
}) => {
  // Arrange
  const sizesPx: Record<string, string> = {}

  // Act
  // Each front door is looked at in a wide and in a narrow window
  for (const [width, address] of [
    [1280, '/'],
    [1280, '/atlas'],
    [768, '/'],
    [768, '/atlas'],
  ] as const) {
    await page.setViewportSize({ width, height: WINDOW_HEIGHT_PX })
    await page.goto(address)
    sizesPx[`${address} at ${width}`] = await page
      .getByRole('heading', { level: 1 })
      .evaluate((heading) => getComputedStyle(heading).fontSize)
  }

  // Assert
  expect(sizesPx).toEqual({
    '/ at 1280': '64px',
    '/atlas at 1280': '64px',
    '/ at 768': '40px',
    '/atlas at 768': '40px',
  })
})

// protects=every live area shows its own sentence on the home page and on the Atlas index and the page of the area says
// the same sentence as its lead; fails_when=a row or a tile is a name and a count alone, or the area page says another
// sentence; no_claim=the sentences are judged by a reader
test('the home page, the Atlas index and the area page say the same sentence about the Components area', async ({
  page,
}) => {
  // Arrange
  const sentence =
    'The parts an interface is built from, such as buttons, menus, dialogs and tables.'
  const countsOfSentence: Record<string, number> = {}

  // Act
  // Each page that shows the area is asked for the sentence
  for (const address of ['/', '/atlas', '/atlas/components']) {
    await page.goto(address)
    countsOfSentence[address] = await page
      .getByText(sentence, { exact: true })
      .count()
  }

  // Assert
  expect(countsOfSentence).toEqual({
    '/': 1,
    '/atlas': 1,
    '/atlas/components': 1,
  })
})

// protects=a visit pays for one still, the one it shows; fails_when=the browser fetches the still the server drew beside the
// one the page picked; no_claim=how soon the still comes
test("the home page asks for one still, the one of the example it picked, and never for the server's beside it", async ({
  page,
}) => {
  // Arrange
  const stillsAsked: string[] = []
  page.on('request', (request) => {
    const { pathname } = new URL(request.url())
    // The page's other files are no still
    if (pathname.startsWith('/stills/')) {
      stillsAsked.push(pathname)
    }
  })
  await page.addInitScript(() => {
    Math.random = () => 0.999
  })

  // Act
  await page.goto('/')
  await expect
    .poll(async () => hasPictureLoaded(page.locator('[data-home-example] img')))
    .toBe(true)

  // Assert
  expect(stillsAsked).toEqual(['/stills/gauge--readouts.png'])
})

// protects=a reader on a slow line, whose page comes in parts, never sees the server's example first and pays for one still;
// fails_when=the browser can draw the example while the list it is picked from is still on its way; no_claim=a line that
// stops inside the short script after the example
test('a home page that comes in two parts asks for the still of the example it picked alone', async ({
  page,
  baseURL,
}) => {
  // Arrange
  const slowSite = await serveHomeInTwoParts(baseURL ?? '')
  const stillsAsked: string[] = []
  page.on('request', (request) => {
    const { pathname } = new URL(request.url())
    // The page's other files are no still
    if (pathname.startsWith('/stills/')) {
      stillsAsked.push(pathname)
    }
  })
  await page.addInitScript(() => {
    Math.random = () => 0.999
  })

  // Act
  try {
    await page.goto(slowSite.address)
    await expect
      .poll(async () =>
        hasPictureLoaded(page.locator('[data-home-example] img')),
      )
      .toBe(true)
  } finally {
    slowSite.stop()
  }

  // Assert
  expect(stillsAsked).toEqual(['/stills/gauge--readouts.png'])
})

// protects=a reader whose browser runs no script still meets a whole example; fails_when=the server draws none, or its still
// waits for the script; no_claim=which example the server draws
test.describe('with scripts off', () => {
  test.use({ javaScriptEnabled: false })

  test('the home page shows the example the server drew, its still included', async ({
    page,
  }) => {
    // Arrange
    const still = page.waitForResponse('**/stills/drawer--overlay.png')

    // Act
    await page.goto('/')
    await page.locator('[data-home-example]').scrollIntoViewIfNeeded()
    const answer = await still

    // Assert
    expect(answer.ok()).toBe(true)
    await expect(page.locator('.home-example-name')).toHaveText('Drawer')
  })
})

// protects=a reader who comes back to the home page by a link inside the site meets another example, as one who loads the page
// does; fails_when=the router runs the page's inline script once in a visit and the server's example stands from then on;
// no_claim=two picks in a row may be the same entry
test('a return to the home page by its link picks the example again', async ({
  page,
}) => {
  // Arrange
  await page.addInitScript(() => {
    Math.random = () => 0.999
  })
  await page.goto('/')
  const name = page.locator('.home-example-name')
  await expect(name).toHaveText('Gauge')
  await page.getByRole('link', { name: 'Browse the Atlas' }).click()
  await expect(page).toHaveURL(/\/atlas$/u)
  await page.evaluate(() => {
    Math.random = () => 0.05
  })

  // Act
  await page
    .locator('header')
    .getByRole('link', { name: 'Design World' })
    .click()

  // Assert
  await expect(page).toHaveURL(/\/$/u)
  await expect(name).toHaveText('Modal')
})
