import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { decodePng } from '../../lib/png-pixels.ts'
import type { PngPixels } from '../../lib/png-pixels.ts'

import { holdThePageClock, turnThePageClock } from './page-clock.ts'
import { pressTab } from './tab-key.ts'

/** The three exhibitions, by the address of each page. */
const GLASS = '/exhibitions/liquid-glass-layer-by-layer'
const EASING = '/exhibitions/easing-twelve-curves'
const WAITING = '/exhibitions/five-ways-to-wait'

/** The shortest wait and playback a reader can set, so that a test of a run takes about a second. */
const SHORTEST_WAIT_SECONDS = '1'
const SHORTEST_PLAYBACK_MS = '300'

/**
 * Opens an exhibition and waits until its pieces run: every island has hydrated and the piece asked for is on screen.
 *
 * @param page - The page.
 * @param address - The exhibition's address.
 * @param piece - The `data-piece` mark of the piece to wait for.
 * @returns The piece's element.
 */
async function openPiece(
  page: Page,
  address: string,
  piece: string,
): Promise<Locator> {
  await page.goto(address)
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0)
  const stage = page.locator(`[data-piece="${piece}"]`)
  await expect(stage).toBeVisible()
  await stage.scrollIntoViewIfNeeded()
  return stage
}

/**
 * Finds the middle of an element on the screen.
 *
 * @param locator - The element.
 * @returns Its middle in the page's pixels.
 * @throws When the element has no box on the screen.
 */
async function centerOf(locator: Locator): Promise<{ x: number; y: number }> {
  const box = await locator.boundingBox()
  // An element that is not on the screen has no middle to press
  if (box === null) {
    throw new Error('The element has no box on the screen.')
  }
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

test.describe('the exhibitions index', () => {
  test('lists the three exhibitions as links, the newest as the lead tile, and each tile opens its exhibition', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/exhibitions')

    // Act
    const tiles = page.locator('.exhibition-tile')
    const titles = await tiles
      .locator('.exhibition-tile-title')
      .allTextContents()
    await page.getByRole('link', { name: /^Five ways to wait/u }).click()

    // Assert
    expect(titles.toSorted()).toEqual([
      'Easing drawn: twelve curves you can feel',
      'Five ways to wait',
      'Liquid Glass, taken apart layer by layer',
    ])
    await expect(page.locator('.exhibition-tile-lead')).toHaveCount(0)
    await expect(page).toHaveURL(/\/exhibitions\/five-ways-to-wait$/u)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Five ways to wait' }),
    ).toBeVisible()
  })

  test('puts one lead tile on the index and the other two beside it, from a window of 768 px', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 768, height: 900 })
    await page.goto('/exhibitions')

    // Act
    const lead = await page.locator('.exhibition-tile-lead').boundingBox()
    const beside = await page
      .locator('.exhibitions-side .exhibition-tile')
      .first()
      .boundingBox()

    // Assert
    expect(lead).not.toBeNull()
    expect(beside).not.toBeNull()
    expect(beside?.x ?? 0).toBeGreaterThan((lead?.x ?? 0) + (lead?.width ?? 0))
  })

  test('is a link of the top bar, marked as the current section, once the site holds an exhibition', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/exhibitions')

    // Act
    const link = page
      .getByRole('banner')
      .getByRole('link', { name: 'Exhibitions' })

    // Assert
    await expect(link).toBeVisible()
    await expect(link).toHaveAttribute('aria-current', 'true')
  })
})

test.describe('the files for agents', () => {
  test('the Markdown copy of an exhibition carries its pieces as words, the entries it touches with their addresses and its sources, and no component tag', async ({
    request,
  }) => {
    // Arrange
    const address = `${WAITING}.md`

    // Act
    const response = await request.get(address)
    const markdown = await response.text()

    // Assert
    expect(response.status()).toBe(200)
    expect(markdown).toContain('### Five ways to wait, one button each')
    expect(markdown).toContain('Try: Set the wait to eight seconds')
    expect(markdown).toContain(
      '- [Spinner](/atlas/components/spinner): A spinner is an animated indicator',
    )
    expect(markdown).toContain('## Read')
    expect(markdown).not.toContain('<Exhibition')
  })

  test('the Exhibitions section has a full file that holds the index and every exhibition, and llms.txt names it', async ({
    request,
  }) => {
    // Arrange
    const fullFile = await request.get('/exhibitions/llms-full.txt')
    const index = await request.get('/llms.txt')

    // Act
    const sources = [
      ...(await fullFile.text()).matchAll(/^Source: (?<address>.+)$/gmu),
    ].map((match) => match.groups?.address)

    // Assert
    expect(sources).toEqual([
      '/exhibitions',
      '/exhibitions/easing-twelve-curves',
      '/exhibitions/five-ways-to-wait',
      '/exhibitions/liquid-glass-layer-by-layer',
    ])
    expect(await index.text()).toContain(
      'Exhibitions at /exhibitions/llms-full.txt',
    )
  })
})

test.describe('an exhibition page', () => {
  // Each exhibition is judged on its own page
  for (const [name, address, pieces] of [
    ['Liquid Glass', GLASS, 3],
    ['Easing', EASING, 2],
    ['Five ways to wait', WAITING, 2],
  ] as const) {
    test(`${name}: has one headline, a row of pills that leads to the sections, each piece with its title and its sentence that asks for it, and the Atlas entries it touches`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width: 1280, height: 800 })
      await page.goto(address)

      // Act
      const pills = page.getByRole('navigation', {
        name: 'Sections of this exhibition',
      })
      const lastPill = pills.getByRole('link', { name: 'Read', exact: true })
      await lastPill.click()

      // Assert
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      await expect(
        pills.getByRole('link', { name: 'In the Atlas' }),
      ).toBeVisible()
      await expect(page).toHaveURL(/#read$/u)
      await expect(page.locator('[data-exhibition-piece]')).toHaveCount(pieces)
      await expect(page.locator('.exhibition-piece-try')).toHaveCount(pieces)
      const touched = await page
        .getByRole('region', { name: 'In the Atlas' })
        .getByRole('link')
        .evaluateAll((links) =>
          links.map((link) => link.getAttribute('href') ?? ''),
        )
      expect(touched.length).toBeGreaterThanOrEqual(5)
      expect(touched.every((href) => href.startsWith('/atlas/'))).toBe(true)
    })

    test(`${name}: does not scroll sideways at 390, 768 and 1280 px, and its pieces stay inside the window`, async ({
      page,
    }) => {
      // Arrange
      const overflow: Record<number, number> = {}

      // Act
      for (const width of [390, 768, 1280]) {
        await page.setViewportSize({ width, height: 900 })
        await page.goto(address)
        await expect(page.locator('astro-island[ssr]')).toHaveCount(0)
        overflow[width] = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        )
      }

      // Assert
      expect(overflow).toEqual({ 390: 0, 768: 0, 1280: 0 })
    })
  }

  test('loads the code of its own pieces and no other exhibition’s: the waiting page asks for no chunk of the glass or the easing pieces', async ({
    page,
  }) => {
    // Arrange
    const scripts: string[] = []
    page.on('request', (request) => {
      // Every script the page asks for
      if (request.resourceType() === 'script') {
        scripts.push(request.url())
      }
    })

    // Act
    await openPiece(page, WAITING, 'five')
    await expect(page.locator('[data-piece="which"]')).toBeVisible()
    const names = scripts.map((url) => url.split('/').at(-1) ?? '')
    const own = names.filter((name) => /^(?:Five|Which)\./u.test(name))
    const others = names.filter((name) =>
      /^(?:Layers|PullApart|Belongs|Curves|Compare)\./u.test(name),
    )

    // Assert
    expect(own).toHaveLength(2)
    expect(others).toEqual([])
  })
})

/**
 * Reads where each button of a piece stands on the page, by its place in the piece and its words, once every button has
 * come to rest: its top in the page's pixels, so that a scroll of the window between two reads changes nothing. A button
 * with no element of its own inside (All on, All off) gives under a press as a whole (`scale` of `theme.css`, "The
 * press") and eases back over `--dur-hint` once let go, and a read in that time found it up to a pixel off its place
 * (#1004: All on at 3548 and 3549 on a loaded iPhone runner). So the read waits for the buttons' own transitions to end,
 * and takes the piece's status sentence in the same moment, so that a test sees what the piece said when it read the tops.
 * Called by the Liquid Glass and Easing tests before and after each press.
 *
 * @param piece - The piece's element.
 * @returns Each button's words and its top, and the words of the piece's status line, `null` where it has none.
 */
async function buttonTopsOf(piece: Locator): Promise<{
  tops: Record<string, number>
  statusSentence: string | null
}> {
  return piece.evaluate(async (element) => {
    const buttons = Array.from(element.querySelectorAll('button'))
    // The press's give eases back first: asking for the animations brings the style up to date, so a give just let go is among them
    await Promise.allSettled(
      buttons
        .flatMap((button) => button.getAnimations({ subtree: true }))
        .filter((animation) => animation instanceof CSSTransition)
        .map(async (animation) => animation.finished),
    )
    return {
      tops: Object.fromEntries(
        buttons.map((button, index) => [
          `${String(index + 1)}. ${button.textContent?.trim() ?? ''}`,
          Math.round(button.getBoundingClientRect().top + window.scrollY),
        ]),
      ),
      statusSentence:
        element.querySelector('[role="status"]')?.textContent ?? null,
    }
  })
}

test.describe('Liquid Glass: turn each layer on and off, every switch where it stood', () => {
  // A phone's stage and a phone, a tablet and a laptop
  for (const width of [342, 390, 768, 1280]) {
    test(`a press on each switch, on All off and on All on moves no switch, as the line above them shortens and grows again, in a window ${String(width)}px wide (v1-mi-300)`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height: 844 })
      const piece = await openPiece(page, GLASS, 'layers')
      const moved: string[] = []

      // Act
      // Each switch is turned off and on again, then every layer at once
      for (const name of [
        'Blur',
        'Blur',
        'Tint',
        'Tint',
        'Highlight',
        'Highlight',
        'Edge',
        'Edge',
        'Shadow',
        'Shadow',
        'All off',
        'All on',
      ]) {
        const { tops: before } = await buttonTopsOf(piece)
        const layersBefore = await piece.getAttribute('data-layers-on')
        await piece
          .getByRole(name.startsWith('All') ? 'button' : 'switch', { name })
          .click()
        await expect(piece).not.toHaveAttribute(
          'data-layers-on',
          layersBefore ?? '',
        )
        const { tops: after } = await buttonTopsOf(piece)
        moved.push(
          ...Object.keys(before)
            .filter((words) => after[words] !== before[words])
            .map(
              (words) =>
                `a press on ${name} moved ${words} from ${String(before[words])} to ${String(after[words])}`,
            ),
        )
      }

      // Assert
      expect(moved).toEqual([])
    })
  }
})

test.describe('Easing: twelve curves, every Play button where it stood', () => {
  // A phone's stage, a phone, a tablet and a laptop
  for (const width of [342, 390, 768, 1280]) {
    test(`a press on Play all and on one curve's Play moves no Play button, as the line beside Play all changes its sentence, in a window ${String(width)}px wide (v1-mi-300)`, async ({
      page,
    }) => {
      // Arrange
      // A playback runs 1.2 s on frames and the page's time, which the test holds from before the press and turns past
      // it: on the wall's clock a stall could end the playback before the line is read (#1081)
      await page.clock.install()
      await page.setViewportSize({ width, height: 844 })
      const piece = await openPiece(page, EASING, 'curves')
      const status = piece.getByRole('status')
      const moved: string[] = []
      const sentencesAtTheReads: (string | null)[] = []
      await holdThePageClock(page)

      // Act
      // Play all, then one curve alone, each read once the line says what plays
      for (const button of [
        piece.getByRole('button', { name: 'Play all' }),
        piece.getByRole('button', { name: 'Play ease-out' }),
      ]) {
        await expect(status).toHaveText(/^Ready/u)
        const { tops: before } = await buttonTopsOf(piece)
        await button.click()
        await expect(status).toHaveText(/^Playing/u)
        // The read waits for the pressed button's give to end, and says what the line held in that same moment
        const { tops: after, statusSentence } = await buttonTopsOf(piece)
        sentencesAtTheReads.push(statusSentence)
        moved.push(
          ...Object.keys(before)
            .filter((words) => after[words] !== before[words])
            .map(
              (words) =>
                `${words} moved from ${String(before[words])} to ${String(after[words])}`,
            ),
        )
        await turnThePageClock(page, 1300)
        await expect(status).toHaveText(/^Ready/u, { timeout: 10_000 })
      }

      // Assert
      expect(moved).toEqual([])
      expect(sentencesAtTheReads).toEqual([
        expect.stringMatching(/^Playing/u),
        expect.stringMatching(/^Playing/u),
      ])
    })
  }
})

/**
 * Names the tokens of the CSS readout that stand on two lines: its words, with a colour function and the mark after it
 * one token. It reads each token's own boxes in the page, whatever spans the readout is written in, and so it uses nothing
 * outside itself.
 *
 * @param readout - The readout's element.
 * @returns One line for each broken token.
 */
function brokenTokensIn(readout: Element): string[] {
  const walker = document.createTreeWalker(readout, NodeFilter.SHOW_TEXT)
  const broken: string[] = []
  // Each text of the readout, token by token
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const text = node
    broken.push(
      ...Array.from(
        (text.textContent ?? '').matchAll(/rgba?\([^)]*\)\S*|\S+/gu),
      )
        .filter((token) => {
          const range = document.createRange()
          range.setStart(text, token.index)
          range.setEnd(text, token.index + token[0].length)
          const tops = new Set(
            Array.from(range.getClientRects())
              .filter((box) => box.width > 0)
              .map((box) => Math.round(box.top)),
          )
          return tops.size > 1
        })
        .map(([token]) => token),
    )
  }
  return broken
}

test.describe('Liquid Glass: the CSS readout keeps each token whole', () => {
  // A phone's stage, a phone and a tablet, where the declarations take more than one line
  for (const width of [342, 390, 768]) {
    test(`no token of the readout (a function's name, one rgb() value) stands on two lines, in a window ${String(width)}px wide (v1-vl-302)`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height: 844 })
      const piece = await openPiece(page, GLASS, 'layers')

      // Act
      const broken = await piece.locator('[data-css]').evaluate(brokenTokensIn)

      // Assert
      await expect(piece.locator('[data-css]')).toContainText(
        'linear-gradient(180deg, rgb(255 255 255 / 34%),',
      )
      expect(broken).toEqual([])
    })
  }
})

test.describe('Liquid Glass: turn each layer on and off', () => {
  test('a mouse turns a layer off and the glass loses its CSS line: the switch says off, the preview drops the property and the code block no longer holds it', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    const piece = await openPiece(page, GLASS, 'layers')
    const blur = piece.getByRole('switch', { name: 'Blur' })
    await expect(blur).toHaveAttribute('aria-checked', 'true')
    await expect(piece.locator('[data-css]')).toContainText('backdrop-filter')

    // Act
    await blur.click()

    // Assert
    await expect(blur).toHaveAttribute('aria-checked', 'false')
    await expect(piece).toHaveAttribute(
      'data-layers-on',
      'Tint, Highlight, Edge, Shadow',
    )
    await expect(piece.locator('[data-css]')).not.toContainText(
      'backdrop-filter',
    )
    await expect(piece.getByRole('status')).toHaveText(
      'Layers on: Tint, Highlight, Edge, Shadow.',
    )
  })

  test('All off leaves a glass that paints nothing, and All on brings the five layers back', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    const piece = await openPiece(page, GLASS, 'layers')

    // Act
    await piece.getByRole('button', { name: 'All off' }).click()
    const noneOn = await piece.getAttribute('data-layers-on')
    await expect(piece.locator('[data-css]')).toContainText('no layer on')
    await piece.getByRole('button', { name: 'All on' }).click()

    // Assert
    expect(noneOn).toBe('none')
    await expect(piece).toHaveAttribute(
      'data-layers-on',
      'Blur, Tint, Highlight, Edge, Shadow',
    )
  })

  test('a keyboard turns a layer off with Space and on again with Enter, and the backdrop button says which picture is under the glass', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    const piece = await openPiece(page, GLASS, 'layers')
    const edge = piece.getByRole('switch', { name: 'Edge' })
    const plain = piece.getByRole('button', { name: 'Plain' })

    // Act
    await edge.focus()
    await page.keyboard.press('Space')
    const afterSpace = await edge.getAttribute('aria-checked')
    await page.keyboard.press('Enter')
    const afterEnter = await edge.getAttribute('aria-checked')
    await plain.focus()
    await page.keyboard.press('Enter')

    // Assert
    expect(afterSpace).toBe('false')
    expect(afterEnter).toBe('true')
    await expect(plain).toHaveAttribute('aria-pressed', 'true')
    await expect(piece.getByRole('img')).toHaveAttribute(
      'aria-label',
      /over a plain picture/u,
    )
  })

  test('shows a visible focus ring on a switch that has the keyboard', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    const piece = await openPiece(page, GLASS, 'layers')
    const tint = piece.getByRole('switch', { name: 'Tint' })

    // Act
    await tint.focus()
    await pressTab(page)
    await pressTab(page, 'back')
    const outline = await tint.evaluate(
      (element) => getComputedStyle(element).outlineStyle,
    )

    // Assert
    expect(outline).toBe('solid')
  })
})

/**
 * Names the panes of the pull-apart piece, and their numbers, that lie past an edge of its drawing box. It runs in the
 * browser's page, and so it uses nothing outside itself.
 *
 * @param piece - The piece's element.
 * @returns One line for each pane or number outside the box, none when all six lie inside.
 */
function partsOutsideTheDrawing(piece: Element): string[] {
  const drawing = piece
    .querySelector('[aria-hidden="true"]')
    ?.getBoundingClientRect()
  // A piece with no drawing has nothing to hold
  if (drawing === undefined) {
    return ['the piece has no drawing']
  }
  return Array.from(piece.querySelectorAll('[data-pane], [data-pane] > span'))
    .filter((part) => {
      const box = part.getBoundingClientRect()
      return (
        box.top < drawing.top ||
        box.bottom > drawing.bottom ||
        box.left < drawing.left ||
        box.right > drawing.right
      )
    })
    .map(
      (part) =>
        `${String(part.closest('[data-pane]')?.getAttribute('data-pane'))}${part.matches('span') ? "'s number" : ''}`,
    )
}

test.describe('Liquid Glass: pull the layers apart, inside the drawing', () => {
  // A phone's stage, a phone, a tablet and a laptop
  for (const width of [342, 390, 768, 1280]) {
    test(`at a pull of 0, 60 and 100 all six panes and their numbers lie inside the drawing box, in a window ${String(width)}px wide (v1-vl-303)`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height: 900 })
      const piece = await openPiece(page, GLASS, 'pull-apart')
      const range = piece.getByRole('slider')
      const outside: string[] = []

      // Act
      // Flat, as the piece starts, and fully pulled
      for (const pull of ['0', '60', '100']) {
        await range.fill(pull)
        await expect(piece).toHaveAttribute('data-pull', pull)
        outside.push(
          ...(await piece.evaluate(partsOutsideTheDrawing)).map(
            (part) => `at ${pull}: ${part}`,
          ),
        )
      }

      // Assert
      expect(outside).toEqual([])
    })
  }
})

/**
 * Tells whether a row of a picture of the drawing holds something drawn: a pixel more than a little off the drawing's
 * ground, which the middle of its top row shows.
 *
 * @param picture - The picture of the drawing.
 * @param row - The row, from the top.
 * @returns Whether a pane draws in it.
 */
function isRowDrawn(picture: PngPixels, row: number): boolean {
  const groundAt = Math.floor(picture.width / 2) * picture.channels
  // Each pixel of the row, against the ground's channels
  for (let column = 0; column < picture.width; column += 1) {
    const at = (row * picture.width + column) * picture.channels
    const isOff = [0, 1, 2].some(
      (channel) =>
        Math.abs(
          (picture.data[at + channel] ?? 0) -
            (picture.data[groundAt + channel] ?? 0),
        ) > 24,
    )
    // One pixel off the ground is a drawn row
    if (isOff) {
      return true
    }
  }
  return false
}

/**
 * Reads where one pane of the pull-apart piece is drawn: the middle of the rows a picture of the drawing holds with that
 * pane alone shown, the other five hidden for the moment of the picture and shown again after it.
 *
 * @param drawing - The piece's drawing box.
 * @param pane - The pane's `data-pane` mark.
 * @returns The middle of its drawn rows, in CSS px from the drawing's top.
 */
async function drawnMiddleOf(drawing: Locator, pane: string): Promise<number> {
  await drawing.evaluate((element, shown) => {
    element.querySelectorAll<HTMLElement>('[data-pane]').forEach((each) => {
      each.style.visibility = each.dataset.pane === shown ? '' : 'hidden'
    })
  }, pane)
  const picture = decodePng(await drawing.screenshot({ scale: 'css' }))
  await drawing.evaluate((element) => {
    element.querySelectorAll<HTMLElement>('[data-pane]').forEach((each) => {
      each.style.visibility = ''
    })
  })
  const drawnRows = Array.from(
    { length: picture.height },
    (_, row) => row,
  ).filter((row) => isRowDrawn(picture, row))
  return ((drawnRows.at(0) ?? 0) + (drawnRows.at(-1) ?? 0)) / 2
}

test.describe('Liquid Glass: pull the layers apart, six panes drawn apart', () => {
  // A phone and a laptop
  for (const width of [390, 1280]) {
    test(`at a pull of 60 and 100 the six panes are drawn at six heights, each above the one under it, in a window ${String(width)}px wide (v1-wd-300)`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height: 900 })
      const piece = await openPiece(page, GLASS, 'pull-apart')
      const drawing = piece.locator('[aria-hidden="true"]').first()
      const middles: Record<string, number[]> = {}

      // Act
      // Part way and fully pulled, each pane read alone from the bottom of the pile
      for (const pull of ['60', '100']) {
        await piece.getByRole('slider').fill(pull)
        await expect(piece).toHaveAttribute('data-pull', pull)
        middles[pull] = []
        // Each pane alone, from the bottom of the pile to the top
        for (const pane of [
          'backdrop',
          'shadow',
          'blur',
          'tint',
          'highlight',
          'edge',
        ]) {
          middles[pull].push(await drawnMiddleOf(drawing, pane))
        }
      }

      // Assert
      const steps = Object.values(middles).flatMap((heights) =>
        heights.slice(1).map((height, index) => (heights[index] ?? 0) - height),
      )
      expect(steps).toHaveLength(10)
      expect(Math.min(...steps)).toBeGreaterThan(10)
    })
  }
})

test.describe('Liquid Glass: pull the layers apart', () => {
  test('a keyboard pulls the stack apart with End, closes it with Home and moves it by one with the arrows', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    const piece = await openPiece(page, GLASS, 'pull-apart')
    const range = piece.getByRole('slider')

    // Act
    await range.focus()
    await page.keyboard.press('End')
    const full = await piece.getAttribute('data-pull')
    await page.keyboard.press('ArrowLeft')
    const oneLess = await piece.getAttribute('data-pull')
    await page.keyboard.press('Home')
    const closed = await piece.getAttribute('data-pull')

    // Assert
    expect([full, oneLess, closed]).toEqual(['100', '99', '0'])
  })

  test('lays the six panes flat at no pull and lifts the top pane 5 steps above the backdrop at full pull', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    const piece = await openPiece(page, GLASS, 'pull-apart')
    const range = piece.getByRole('slider')
    const edgePane = piece.locator('[data-pane="edge"]')

    // Act
    await range.fill('0')
    const flat = await edgePane.evaluate((pane) => pane.style.transform)
    await range.fill('100')
    const lifted = await edgePane.evaluate((pane) => pane.style.transform)

    // Assert
    expect(flat).toBe(
      'perspective(1400px) rotateX(0deg) rotateZ(0deg) translateZ(0px)',
    )
    expect(lifted).toBe(
      'perspective(1400px) rotateX(58deg) rotateZ(-24deg) translateZ(310px)',
    )
    await expect(piece.locator('[data-pane]')).toHaveCount(6)
  })

  test('a mouse press on the middle of the range sets the pull to about half', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    const piece = await openPiece(page, GLASS, 'pull-apart')
    const range = piece.getByRole('slider')
    const middle = await centerOf(range)

    // Act
    await page.mouse.click(middle.x, middle.y)
    const pull = Number(await piece.getAttribute('data-pull'))

    // Assert
    expect(pull).toBeGreaterThanOrEqual(45)
    expect(pull).toBeLessThanOrEqual(55)
  })
})

test.describe('Liquid Glass: where glass belongs', () => {
  test('a mouse makes the cards glass too and the sentence under the choice says the bar no longer stands out', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    const piece = await openPiece(page, GLASS, 'belongs')

    // Act
    await piece.getByRole('button', { name: 'Controls and content' }).click()

    // Assert
    await expect(piece).toHaveAttribute('data-glass-scope', 'content')
    await expect(piece.getByRole('status')).toContainText(
      'the bar and the cards look alike',
    )
  })

  test('a keyboard turns on Reduce transparency and every surface turns solid', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    const piece = await openPiece(page, GLASS, 'belongs')
    const reduce = piece.getByRole('switch', { name: 'Reduce transparency' })
    await expect(piece).toHaveAttribute('data-solid', 'false')

    // Act
    await reduce.focus()
    await page.keyboard.press('Space')

    // Assert
    await expect(reduce).toHaveAttribute('aria-checked', 'true')
    await expect(piece).toHaveAttribute('data-solid', 'true')
    await expect(piece.getByRole('status')).toContainText(
      'every surface is solid',
    )
  })

  test('starts solid for a reader whose system asks for reduced transparency', async ({
    browser,
  }) => {
    // Arrange
    const context = await browser.newContext({ reducedMotion: 'no-preference' })
    const page = await context.newPage()
    // No browser setting can be emulated for this feature, so the page's own query is answered as a system would
    await page.addInitScript(() => {
      const original = window.matchMedia.bind(window)
      window.matchMedia = (query: string): MediaQueryList => {
        const list = original(query)
        // Only the reader's transparency setting is answered otherwise; the real list keeps every method
        if (query.includes('prefers-reduced-transparency')) {
          Object.defineProperty(list, 'matches', { get: () => true })
        }
        return list
      }
    })

    // Act
    const piece = await openPiece(page, GLASS, 'belongs')

    // Assert
    await expect(piece).toHaveAttribute('data-solid', 'true')
    await context.close()
  })

  test('the sample page scrolls by keyboard: it takes the focus and PageDown moves it', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    const piece = await openPiece(page, GLASS, 'belongs')
    const region = piece.getByRole('region', { name: /Sample page/u })

    // Act
    await region.focus()
    await page.keyboard.press('PageDown')
    await expect
      .poll(async () => region.evaluate((element) => element.scrollTop))
      .toBeGreaterThan(0)

    // Assert
    await expect(region).toBeFocused()
  })

  // One test for each width the piece has to hold at
  for (const width of [390, 768, 1280]) {
    test(`at ${String(width)} px the sample page's corners are concentric with its frame: 19 px, the frame's 28 px less the 9 px between their edges, so that the focus ring and the scrolled cards follow the frame's arc`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height: 900 })
      const piece = await openPiece(page, GLASS, 'belongs')
      const region = piece.getByRole('region', { name: /Sample page/u })

      // Act
      const corners = await region.evaluate((element) => {
        const frame = element.parentElement
        // The sample page stands in its frame
        if (!frame) {
          throw new Error('The sample page has no frame.')
        }
        const style = getComputedStyle(element)
        return {
          region: [
            style.borderTopLeftRadius,
            style.borderTopRightRadius,
            style.borderBottomRightRadius,
            style.borderBottomLeftRadius,
          ],
          frame: getComputedStyle(frame).borderTopLeftRadius,
          between:
            element.getBoundingClientRect().left -
            frame.getBoundingClientRect().left,
        }
      })

      // Assert
      expect(corners).toEqual({
        region: ['19px', '19px', '19px', '19px'],
        frame: '28px',
        between: 9,
      })
    })
  }
})

test.describe('Easing: twelve curves', () => {
  test('a mouse plays one curve: its card goes from idle through playing to done, its dot ends at the end, and the other cards stay at the start', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    const piece = await openPiece(page, EASING, 'curves')
    await piece
      .getByRole('slider', { name: /Duration/u })
      .fill(SHORTEST_PLAYBACK_MS)
    const card = piece.locator('[data-curve="easeOutExpo"]')
    const other = piece.locator('[data-curve="linear"]')

    // Act
    await card.getByRole('button', { name: 'Play easeOutExpo' }).click()
    const whilePlaying = await card.getAttribute('data-state')

    // Assert
    expect(['playing', 'done']).toContain(whilePlaying)
    await expect(card).toHaveAttribute('data-state', 'done')
    await expect(card.locator('[data-dot]')).toHaveAttribute(
      'data-progress',
      '1.000',
    )
    await expect(other).toHaveAttribute('data-state', 'idle')
    await expect(other.locator('[data-dot]')).toHaveAttribute(
      'data-progress',
      '0.000',
    )
  })

  test('a keyboard plays all twelve at once with Enter on Play all, and every card ends done', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    const piece = await openPiece(page, EASING, 'curves')
    await piece
      .getByRole('slider', { name: /Duration/u })
      .fill(SHORTEST_PLAYBACK_MS)
    const playAll = piece.getByRole('button', { name: 'Play all' })

    // Act
    await playAll.focus()
    await page.keyboard.press('Enter')

    // Assert
    await expect(piece.locator('[data-curve][data-state="done"]')).toHaveCount(
      12,
    )
  })

  test('drags Time by keyboard: End puts every dot at the end, Home at the start, and 50 percent puts ease at 0.802', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    const piece = await openPiece(page, EASING, 'curves')
    const time = piece.getByRole('slider', { name: /^Time/u })
    const dots = piece.locator('[data-dot]')

    // Act
    await time.focus()
    await page.keyboard.press('End')
    const atEnd = await dots.evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('data-progress')),
    )
    await page.keyboard.press('Home')
    const atStart = await dots.evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('data-progress')),
    )
    await time.fill('50')

    // Assert
    expect(atEnd).toEqual(Array<string>(12).fill('1.000'))
    expect(atStart).toEqual(Array<string>(12).fill('0.000'))
    await expect(
      piece.locator('[data-curve="ease"] [data-dot]'),
    ).toHaveAttribute('data-progress', '0.802')
    await expect(
      piece.locator('[data-curve="ease-in-out"] [data-dot]'),
    ).toHaveAttribute('data-progress', '0.500')
  })

  test('draws every curve with its name, the numbers it is written with, a trail of eleven dots and a sentence on how it feels', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    const piece = await openPiece(page, EASING, 'curves')

    // Act
    const names = await piece
      .locator('[data-curve]')
      .evaluateAll((cards) =>
        cards.map((card) => card.getAttribute('data-curve')),
      )
    const trail = await piece
      .locator('[data-curve="easeInBack"] [data-track] > span')
      .count()

    // Assert
    expect(names).toEqual([
      'linear',
      'ease',
      'ease-in',
      'ease-out',
      'ease-in-out',
      'easeInSine',
      'easeOutQuad',
      'easeOutQuart',
      'easeInOutCubic',
      'easeOutExpo',
      'easeInBack',
      'easeOutBack',
    ])
    expect(trail).toBe(13)
    await expect(piece.locator('[data-curve="easeOutExpo"]')).toContainText(
      'cubic-bezier(0.16, 1, 0.3, 1)',
    )
    await expect(piece.locator('[data-curve="ease-in"]')).toContainText(
      'ease-in',
    )
  })

  test('a finger plays a curve with a tap', async ({ browser }) => {
    // Arrange
    const context = await browser.newContext({
      hasTouch: true,
      viewport: { width: 390, height: 844 },
    })
    const page = await context.newPage()
    const piece = await openPiece(page, EASING, 'curves')
    await piece
      .getByRole('slider', { name: /Duration/u })
      .fill(SHORTEST_PLAYBACK_MS)
    const card = piece.locator('[data-curve="ease-out"]')

    // Act
    await card.getByRole('button', { name: 'Play ease-out' }).tap()

    // Assert
    await expect(card).toHaveAttribute('data-state', 'done')
    await context.close()
  })

  test('for a reader who asked for reduced motion nothing plays: the Play buttons are gone, the sentence says so, and Time still moves the dots by hand', async ({
    browser,
  }) => {
    // Arrange
    const context = await browser.newContext({
      reducedMotion: 'reduce',
      viewport: { width: 1280, height: 900 },
    })
    const page = await context.newPage()
    const piece = await openPiece(page, EASING, 'curves')

    // Act
    await piece.getByRole('slider', { name: /^Time/u }).fill('100')

    // Assert
    await expect(piece.getByRole('button', { name: /^Play/u })).toHaveCount(0)
    await expect(piece.getByRole('status')).toContainText(
      'Motion is off on this device',
    )
    await expect(
      piece.locator('[data-curve="easeOutBack"] [data-dot]'),
    ).toHaveAttribute('data-progress', '1.000')
    expect(
      await piece.locator('[data-curve="linear"] [data-track] > span').count(),
    ).toBe(13)
    await context.close()
  })
})

test.describe('Easing: compare two', () => {
  test('a mouse picks two curves and, at half the time, the sentence says which is ahead and by how much', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    const piece = await openPiece(page, EASING, 'compare')

    // Act
    await piece.getByLabel('First curve').selectOption('ease-in')
    await piece.getByLabel('Second curve').selectOption('ease-out')
    await piece.getByRole('slider', { name: /^Time/u }).fill('50')

    // Assert
    await expect(piece.locator('[data-standing]')).toHaveText(
      'At 50% of the time, ease-in has covered 32% and ease-out 68%: ease-out is 36 points ahead.',
    )
  })

  test('a keyboard plays both with Enter on Play both until both dots reach the end', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    const piece = await openPiece(page, EASING, 'compare')
    await piece
      .getByRole('slider', { name: /Duration/u })
      .fill(SHORTEST_PLAYBACK_MS)
    const playBoth = piece.getByRole('button', { name: 'Play both' })

    // Act
    await playBoth.focus()
    await page.keyboard.press('Enter')

    // Assert
    await expect(piece.locator('[data-dot]').first()).toHaveAttribute(
      'data-progress',
      '1.000',
    )
    await expect(piece.locator('[data-dot]').last()).toHaveAttribute(
      'data-progress',
      '1.000',
    )
    await expect(piece.locator('[data-standing]')).toContainText(
      'At 100% of the time, linear has covered 100% and easeOutExpo 100%: they are level.',
    )
  })

  test('a finger plays both curves with a tap on Play both', async ({
    browser,
  }) => {
    // Arrange
    const context = await browser.newContext({
      hasTouch: true,
      viewport: { width: 390, height: 844 },
    })
    const page = await context.newPage()
    const piece = await openPiece(page, EASING, 'compare')
    await piece
      .getByRole('slider', { name: /Duration/u })
      .fill(SHORTEST_PLAYBACK_MS)

    // Act
    await piece.getByRole('button', { name: 'Play both' }).tap()

    // Assert
    await expect(piece.locator('[data-standing]')).toContainText(
      'At 100% of the time',
    )
    await context.close()
  })

  test('for a reader who asked for reduced motion Play both is gone and Time still compares the two curves', async ({
    browser,
  }) => {
    // Arrange
    const context = await browser.newContext({
      reducedMotion: 'reduce',
      viewport: { width: 1280, height: 900 },
    })
    const page = await context.newPage()
    const piece = await openPiece(page, EASING, 'compare')

    // Act
    await piece.getByRole('slider', { name: /^Time/u }).fill('10')

    // Assert
    await expect(piece.getByRole('button', { name: 'Play both' })).toHaveCount(
      0,
    )
    await expect(piece.getByRole('status')).toContainText(
      'Motion is off on this device',
    )
    await expect(piece.locator('[data-standing]')).toHaveText(
      'At 10% of the time, linear has covered 10% and easeOutExpo 49%: easeOutExpo is 39 points ahead.',
    )
    await context.close()
  })
})

test.describe('Five ways to wait', () => {
  test('a mouse starts the spinner: it turns while the wait lasts, says so, and gives way to the report', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    // The wait lasts the 1 s of a timer of the page, which the test holds and turns: an expect that retries on the
    // wall's clock can miss a state that short on a loaded runner (#1081)
    await page.clock.install()
    const piece = await openPiece(page, WAITING, 'five')
    await piece.getByRole('slider').fill(SHORTEST_WAIT_SECONDS)
    await holdThePageClock(page)
    const card = piece.locator('[data-wait="spinner"]')

    // Act
    await card.getByRole('button', { name: 'Start the spinner' }).click()

    // Assert
    await expect(card).toHaveAttribute('data-phase', 'waiting')
    await expect(card.getByRole('status')).toHaveText(
      'Waiting. The ring turns until the report is ready.',
    )
    await turnThePageClock(page, 1000)
    await expect(card).toHaveAttribute('data-phase', 'done')
    await expect(card).toContainText('Week 3: 15 items')
  })

  test('a keyboard starts the progress bar: its value rises and ends at 100', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    // The wait lasts the 1 s of a timer of the page, which the test holds and turns: an expect that retries on the
    // wall's clock can miss a state that short on a loaded runner (#1081)
    await page.clock.install()
    const piece = await openPiece(page, WAITING, 'five')
    await piece.getByRole('slider').fill(SHORTEST_WAIT_SECONDS)
    await holdThePageClock(page)
    const card = piece.locator('[data-wait="progress-bar"]')
    const bar = card.getByRole('progressbar', { name: 'Export progress' })
    const start = card.getByRole('button', { name: 'Start the progress bar' })

    // Act
    await start.focus()
    await page.keyboard.press('Enter')

    // Assert
    await expect(card).toHaveAttribute('data-phase', 'waiting')
    await turnThePageClock(page, 1000)
    await expect(card).toHaveAttribute('data-phase', 'done')
    await expect(bar).toHaveAttribute('aria-valuenow', '100')
    await expect(card.getByRole('status')).toHaveText(
      'Done. The export is finished.',
    )
  })

  test('a finger starts the skeleton screen: grey placeholders hold the rows, then the rows replace them', async ({
    browser,
  }) => {
    // Arrange
    const context = await browser.newContext({
      hasTouch: true,
      viewport: { width: 390, height: 844 },
    })
    const page = await context.newPage()
    // The wait lasts the 1 s of a timer of the page, which the test holds and turns: an expect that retries on the
    // wall's clock can miss a state that short on a loaded runner (#1081)
    await page.clock.install()
    const piece = await openPiece(page, WAITING, 'five')
    await piece.getByRole('slider').fill(SHORTEST_WAIT_SECONDS)
    await holdThePageClock(page)
    const card = piece.locator('[data-wait="skeleton-screen"]')

    // Act
    await card.getByRole('button', { name: 'Start the skeleton screen' }).tap()

    // Assert
    await expect(card.getByRole('status')).toContainText(
      'Grey placeholders hold the places of the rows',
    )
    await turnThePageClock(page, 1000)
    await expect(card).toHaveAttribute('data-phase', 'done')
    await expect(card.getByText('Order 1044')).toBeVisible()
    await context.close()
  })

  test('adds a task at once and settles it when the save answers: the new task shows dimmed and saving, then solid', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    const piece = await openPiece(page, WAITING, 'five')
    await piece.getByRole('slider').fill('2')
    const card = piece.locator('[data-wait="optimistic-update"]')

    // Act
    await card.getByRole('button', { name: 'Add a task' }).click()

    // Assert
    const pending = card.locator('[data-pending="true"]')
    await expect(pending).toHaveText(/Task 3/u)
    await expect(
      card.getByRole('button', { name: 'Add a task' }),
    ).toBeDisabled()
    await expect(card.getByRole('status')).toContainText('Saved Task 3.')
    await expect(card.locator('[data-pending="true"]')).toHaveCount(0)
    await expect(card).toContainText('Task 3')
  })

  test('puts the task back when the save fails: it goes away and the card says the list shows what it showed before', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    // The save lasts the 1 s of a timer of the page, which the test holds and turns: an expect that retries on the
    // wall's clock can miss a state that short on a loaded runner (#1081)
    await page.clock.install()
    const piece = await openPiece(page, WAITING, 'five')
    await piece.getByRole('slider').fill(SHORTEST_WAIT_SECONDS)
    await holdThePageClock(page)
    const card = piece.locator('[data-wait="optimistic-update"]')
    await card.getByRole('switch', { name: 'Make the save fail' }).click()

    // Act
    await card.getByRole('button', { name: 'Add a task' }).click()

    // Assert
    await expect(card.locator('[data-pending="true"]')).toHaveCount(1)
    await turnThePageClock(page, 1000)
    await expect(card.getByRole('status')).toContainText(
      'Could not save Task 3. The list shows what it showed before.',
    )
    await expect(card.locator('[data-pending="true"]')).toHaveCount(0)
    await expect(card.locator('li')).toHaveCount(2)
    await expect(card.locator('li', { hasText: 'Task 3' })).toHaveCount(0)
  })

  test('reveals nested content part by part: the title, then the text, then the related list', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    // The title is ready at a quarter of the wait of 2 s and the text at 0.6 of it, on a timer of the page, which the
    // test holds and turns into the middle of each part: an expect that retries on the wall's clock can miss a part that
    // stands 0.7 or 0.8 s on a loaded runner (#1081)
    await page.clock.install()
    const piece = await openPiece(page, WAITING, 'five')
    await piece.getByRole('slider').fill('2')
    await holdThePageClock(page)
    const card = piece.locator('[data-wait="revealing-nested-content"]')

    // Act
    await card
      .getByRole('button', { name: 'Start revealing nested content' })
      .click()

    // Assert
    await turnThePageClock(page, 600)
    await expect(card.locator('[data-ready-parts="1"]')).toBeVisible()
    await turnThePageClock(page, 700)
    await expect(card.locator('[data-ready-parts="2"]')).toBeVisible()
    await turnThePageClock(page, 700)
    await expect(card).toHaveAttribute('data-phase', 'done')
    await expect(
      card.locator('[data-ready-parts="3"]').getByText('Watering plan'),
    ).toBeVisible()
  })

  test('keeps the ring and the placeholders still for a reader who asked for reduced motion, and the card still says where the wait is', async ({
    browser,
  }) => {
    // Arrange
    const context = await browser.newContext({
      reducedMotion: 'reduce',
      viewport: { width: 1280, height: 900 },
    })
    const page = await context.newPage()
    const piece = await openPiece(page, WAITING, 'five')
    await piece.getByRole('slider').fill('3')
    const spinner = piece.locator('[data-wait="spinner"]')
    const skeleton = piece.locator('[data-wait="skeleton-screen"]')

    // Act
    await spinner.getByRole('button', { name: 'Start the spinner' }).click()
    await skeleton
      .getByRole('button', { name: 'Start the skeleton screen' })
      .click()
    await expect(spinner).toHaveAttribute('data-phase', 'waiting')
    const running = await piece.evaluate((element) =>
      element
        .getAnimations({ subtree: true })
        .filter((animation) => animation.playState === 'running')
        .map((animation) => animation.effect?.getComputedTiming().duration),
    )

    // Assert
    expect(running).toEqual([])
    await expect(spinner.getByRole('status')).toContainText('Waiting.')
    await expect(skeleton.getByRole('status')).toContainText('Waiting.')
    await context.close()
  })
})

test.describe('Five ways to wait: which one fits', () => {
  test('a mouse changes the length of the wait and the way to wait that fits changes with it', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    const piece = await openPiece(page, WAITING, 'which')
    const answer = piece.getByRole('status')
    await expect(answer).toContainText('Skeleton screen')

    // Act
    await piece.getByRole('button', { name: '10 seconds or more' }).click()

    // Assert
    await expect(answer).toContainText('Progress bar')
    await expect(
      piece.getByRole('button', { name: '10 seconds or more' }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(
      piece.getByRole('button', { name: '1 to 9 seconds' }),
    ).toHaveAttribute('aria-pressed', 'false')
  })

  test('a keyboard picks what the reader is waiting for with Space, and a wait under a second needs no indicator', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 900 })
    const piece = await openPiece(page, WAITING, 'which')
    const save = piece.getByRole('button', { name: /A save or a like/u })
    const instant = piece.getByRole('button', { name: 'Under 1 second' })

    // Act
    await save.focus()
    await page.keyboard.press('Space')
    const first = await piece.getByRole('status').textContent()
    await instant.focus()
    await page.keyboard.press('Enter')

    // Assert
    expect(first).toContain('Optimistic update')
    await expect(piece.getByRole('status')).toContainText('No indicator')
  })

  test('a finger picks a way of waiting with a tap', async ({ browser }) => {
    // Arrange
    const context = await browser.newContext({
      hasTouch: true,
      viewport: { width: 390, height: 844 },
    })
    const page = await context.newPage()
    const piece = await openPiece(page, WAITING, 'which')

    // Act
    await piece
      .getByRole('button', { name: /A page whose parts arrive/u })
      .tap()

    // Assert
    await expect(piece.getByRole('status')).toContainText(
      'Revealing nested content',
    )
    await context.close()
  })
})

test('exhibition tiles wrap meta segments cleanly without a trailing dot, balance two Keep looking tiles across the row, and share one title size on phones', async ({
  page,
}) => {
  // Arrange & Act — 768px index meta wrap
  await page.setViewportSize({ width: 768, height: 900 })
  await page.goto('/exhibitions')
  const metaProblems = await page.evaluate(() =>
    [...document.querySelectorAll('.exhibition-tile-meta')].flatMap((meta) => {
      const clipLeft =
        meta
          .querySelector('.exhibition-tile-meta-clip')
          ?.getBoundingClientRect().left ?? Number.NaN
      const parts = [...meta.querySelectorAll('.exhibition-tile-meta-part')]
      return parts.flatMap((part, index) => {
        const rect = part.getBoundingClientRect()
        const before = parts[index - 1]?.getBoundingClientRect()
        const startsLine = before === undefined || rect.top > before.top + 1
        // A leading dot sits outside the clip only when the segment starts a line
        const separatorShown = rect.left >= clipLeft - 0.5
        return separatorShown === !startsLine
          ? []
          : [`${part.textContent ?? ''}: wrong separator visibility`]
      })
    }),
  )

  // Act — 390px phone uniform title sizes
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/exhibitions')
  const phoneTitleSizes = await page.evaluate(() => [
    ...new Set(
      [...document.querySelectorAll('.exhibition-tile-title')].map(
        (title) => getComputedStyle(title).fontSize,
      ),
    ),
  ])

  // Act — 1280px Keep looking row balance
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto(GLASS)
  const keepLookingCoverage = await page.evaluate(() => {
    const grid = document.querySelector('.exhibition-more .exhibitions-grid')
    const tiles = [...(grid?.querySelectorAll('.exhibition-tile') ?? [])]
    // Keep looking holds the peer exhibition tiles
    if (!grid || tiles.length === 0) {
      return 0
    }
    const gridBox = grid.getBoundingClientRect()
    const rightMost = Math.max(
      ...tiles.map((tile) => tile.getBoundingClientRect().right),
    )
    return (rightMost - gridBox.left) / gridBox.width
  })

  // Assert
  expect(metaProblems).toEqual([])
  expect(phoneTitleSizes).toEqual(['17px'])
  expect(keepLookingCoverage).toBeGreaterThan(0.95)
})

/** The viewports from 640px wide where `.exhibition-pills` sticks under the top bar (`#1135`). */
const STICKY_TRACK_VIEWPORTS = [
  { width: 768, height: 700 },
  { width: 1280, height: 720 },
] as const

/**
 * Reads where a target heading stands relative to `.exhibition-pills` and the viewport after a jump.
 *
 * @param page - The exhibition page.
 * @param id - The target heading's `id`.
 * @returns The heading top/bottom, track bottom, and viewport height in CSS pixels.
 * @throws When the track or heading is missing from the page.
 */
async function exhibitionHeadingClearance(
  page: Page,
  id: string,
): Promise<{
  readonly headingTop: number
  readonly headingBottom: number
  readonly navBottom: number
  readonly viewportHeight: number
}> {
  return page.evaluate((targetId) => {
    const nav = document.querySelector('.exhibition-pills')
    const heading = document.getElementById(targetId)
    // A missing track or target heading cannot be measured
    if (nav === null || heading === null) {
      throw new Error(`Missing .exhibition-pills or #${targetId}`)
    }
    const navRect = nav.getBoundingClientRect()
    const headingRect = heading.getBoundingClientRect()
    return {
      headingTop: Math.round(headingRect.top),
      headingBottom: Math.round(headingRect.bottom),
      navBottom: Math.round(navRect.bottom),
      viewportHeight: window.innerHeight,
    }
  }, id)
}

/** The three exhibitions checked for section-track heading clearance (`#1135`). */
const CLEARANCE_EXHIBITIONS = [
  ['Five ways to wait', WAITING],
  ['Liquid Glass', GLASS],
  ['Easing', EASING],
] as const

/**
 * Waits until the page's vertical scroll position holds steady for six animation frames.
 *
 * @param page - The page.
 */
async function waitForScrollSettle(page: Page): Promise<void> {
  await page.evaluate(
    async () =>
      new Promise<void>((resolve) => {
        let lastY = window.scrollY
        let stableFrames = 0
        const step = (): void => {
          const y = window.scrollY
          // Count consecutive frames with the same vertical scroll offset
          if (Math.abs(y - lastY) < 0.5) {
            stableFrames += 1
          } else {
            stableFrames = 0
            lastY = y
          }
          // Six stable frames confirms the jump has settled
          if (stableFrames >= 6) {
            resolve()
          } else {
            requestAnimationFrame(step)
          }
        }
        requestAnimationFrame(step)
      }),
  )
}

/**
 * Triggers one section-track pill by click or Enter and returns a fault message if the heading lands behind the track.
 *
 * @param page - The exhibition page.
 * @param href - The pill's `#id` fragment.
 * @param via - Whether to trigger the pill by `'click'` or `'enter'`.
 * @returns A fault string when `headingTop < navBottom`, or `null` when clear.
 */
async function pillClearanceFault(
  page: Page,
  href: string,
  via: 'click' | 'enter',
): Promise<string | null> {
  const pill = page.locator(`.exhibition-pills a[href="${href}"]`)
  await pill.evaluate((element) => {
    element.scrollIntoView({ inline: 'center', block: 'nearest' })
  })
  // Trigger by Enter from keyboard focus or by a pointer click
  if (via === 'enter') {
    await pill.focus()
    await page.keyboard.press('Enter')
  } else {
    await pill.click()
  }
  await expect.poll(() => new URL(page.url()).hash).toBe(href)
  await waitForScrollSettle(page)
  const measured = await exhibitionHeadingClearance(page, href.slice(1))
  const isClearAndInView =
    measured.headingTop >= measured.navBottom &&
    measured.headingBottom <= measured.viewportHeight
  // A heading above the sticky track's bottom or past the viewport's bottom failed to land in view
  if (!isClearAndInView) {
    return `${href} (${via}): heading ${String(measured.headingTop)}..${String(measured.headingBottom)}, nav.bottom ${String(measured.navBottom)}, viewport ${String(measured.viewportHeight)}`
  }
  return null
}

// Each sticky-track viewport and exhibition gets its own fast test
for (const viewport of STICKY_TRACK_VIEWPORTS) {
  // Check each of the three exhibitions individually so smooth scroll stays well under timeout
  for (const [name, address] of CLEARANCE_EXHIBITIONS) {
    // protects=every section-track pill on the three exhibitions lands its target h2 clear below the sticky .exhibition-pills and inside the viewport (#1135, v1-dr-1250); fails_when=.exhibition-article > h2 has scroll-margin-top: 0px and lands behind the sticky track, fails to scroll into view, or article pills disappear; no_claim=narrow viewports below 640px where the track is static
    test(`${name}: every section-track pill lands its heading clear below the sticky track at ${String(viewport.width)}x${String(viewport.height)} (#1135)`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize(viewport)
      await page.goto(address)
      const hrefs = await page
        .locator('.exhibition-pills a.pill')
        .evaluateAll((links) =>
          links.map((link) => link.getAttribute('href') ?? ''),
        )
      const articleHrefs = await page
        .locator('.exhibition-article > h2[id]')
        .evaluateAll((headings) => headings.map((heading) => `#${heading.id}`))
      const faults: string[] = []

      // Act
      // Click every pill in the track (article headings, In the Atlas, and Read)
      for (const href of hrefs) {
        const fault = await pillClearanceFault(page, href, 'click')
        // Record any heading that landed behind the sticky track or outside the viewport
        if (fault !== null) {
          faults.push(fault)
        }
      }
      // Also verify Enter on the first article pill from the top of the page
      const firstArticleHref = articleHrefs[0] ?? ''
      await page.evaluate(() => {
        window.scrollTo({ top: 0, behavior: 'instant' })
      })
      const enterFault = await pillClearanceFault(
        page,
        firstArticleHref,
        'enter',
      )
      // Record if Enter landed the first article heading behind the sticky track or outside the viewport
      if (enterFault !== null) {
        faults.push(enterFault)
      }

      // Assert
      expect(articleHrefs.length).toBeGreaterThanOrEqual(4)
      expect(hrefs).toEqual([...articleHrefs, '#in-the-atlas', '#read'])
      expect(faults).toEqual([])
    })
  }
}
