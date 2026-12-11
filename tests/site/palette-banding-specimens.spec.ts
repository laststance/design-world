import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import {
  leastHueGap,
  leastPairwiseDistance,
  lightnessRange,
  oklabDistance,
  simulateVision,
  toOklab,
} from '../../lib/colour-vision.ts'
import type { Srgb, Vision } from '../../lib/colour-vision.ts'

import { axeResultsOf } from './axe-results.ts'
import { measureHitAreas } from './hit-area.ts'
import { pressTabToControl } from './tab-key.ts'

/** The widths a specimen is judged at, with the height of the window a phone, a tablet and a laptop have. */
const WINDOWS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
] as const

/** The stage's window on a phone: an entry page at 390 lays the specimen out in this width. */
const STAGE_WINDOW = { width: 342, height: 576 } as const

/** The four variants this file judges. */
const VARIANTS = [
  'categorical-palette--trip-shares',
  'color-banding--dark-panel',
  'aurora-ui--blobs-and-card',
  'color-coding--week',
] as const

/**
 * Opens a specimen page and waits until its specimen runs: a read before that would judge an empty page.
 *
 * @param page - The browser's page.
 * @param variantId - The variant whose specimen page to open.
 */
async function openSpecimen(page: Page, variantId: string): Promise<void> {
  await page.goto(`/specimens/${variantId}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Finds the label of one of a specimen's radio choices by the words it starts with: "4 categories" is not the label of
 * "14 categories".
 *
 * @param page - The page.
 * @param words - The words the label starts with.
 * @returns The label of the choice.
 */
function choiceLabel(page: Page, words: string): Locator {
  return page.locator('label.opt', {
    hasText: new RegExp(`^\\s*${words}`, 'u'),
  })
}

/**
 * Chooses one of a specimen's radio choices with the mouse, by the words it starts with.
 *
 * @param page - The page.
 * @param words - The words of the choice's label.
 */
async function choose(page: Page, words: string): Promise<void> {
  await choiceLabel(page, words).click()
}

/** A rectangle of a picture, in CSS px from its top left. */
interface Block {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

/**
 * Finds the box of an element on the page.
 *
 * @param target - The element.
 * @returns Its box, in px.
 * @throws When the element has no box on the screen.
 */
async function boxOf(target: Locator): Promise<Block> {
  const box = await target.boundingBox()
  // An element that is not drawn has no box to read
  if (box === null) {
    throw new Error('The element has no box on the screen.')
  }
  return box
}

/**
 * Finds the 6 by 6 px block at the middle of an element's picture.
 *
 * @param target - The element.
 * @returns The block, in px from the top left of the element's picture.
 */
async function centreBlock(target: Locator): Promise<Block> {
  const box = await boxOf(target)
  return {
    x: Math.floor(box.width / 2) - 3,
    y: Math.floor(box.height / 2) - 3,
    width: 6,
    height: 6,
  }
}

/**
 * Finds the two bands of the aurora stage that hold no card: the one above it and the one below it, which are the
 * backdrop alone.
 *
 * @param stage - The stage that holds the backdrop and the card.
 * @param card - The card, which stands in the stage.
 * @returns The two bands, in px from the top left of the stage's picture.
 */
async function backdropBands(stage: Locator, card: Locator): Promise<Block[]> {
  const stageBox = await boxOf(stage)
  const cardBox = await boxOf(card)
  const width = Math.floor(stageBox.width)
  const belowTop = Math.ceil(cardBox.y + cardBox.height - stageBox.y)
  return [
    { x: 0, y: 0, width, height: Math.floor(cardBox.y - stageBox.y) },
    {
      x: 0,
      y: belowTop,
      width,
      height: Math.floor(stageBox.height) - belowTop,
    },
  ]
}

/**
 * Takes the picture of an element as the browser paints it, one CSS px to a pixel, and gives the mean colour of a
 * block of its pixels. Every engine can decode its own PNG in the page, which is how the pixels are read.
 *
 * @param page - The page the element is on.
 * @param target - The element to take the picture of.
 * @param part - The block of the picture to average.
 * @returns The mean red, green and blue of the block, each from 0 to 255.
 */
async function paintedMean(
  page: Page,
  target: Locator,
  part: Block,
): Promise<Srgb> {
  const png = await target.screenshot({ scale: 'css' })
  const [red = 0, green = 0, blue = 0] = await page.evaluate(
    async ({ encoded, region }) => {
      const image = new Image()
      image.src = `data:image/png;base64,${encoded}`
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const context = canvas.getContext('2d')
      // A page that cannot draw a canvas cannot be read
      if (context === null) {
        throw new Error('no canvas context')
      }
      context.drawImage(image, 0, 0)
      const { data } = context.getImageData(
        region.x,
        region.y,
        region.width,
        region.height,
      )
      let red = 0
      let green = 0
      let blue = 0
      // Each pixel of the block, four bytes at a time
      for (let at = 0; at < data.length; at += 4) {
        red += Number(data[at])
        green += Number(data[at + 1])
        blue += Number(data[at + 2])
      }
      const count = data.length / 4
      return [red / count, green / count, blue / count]
    },
    { encoded: png.toString('base64'), region: part },
  )
  return [red, green, blue]
}

/**
 * Reads the six bars of the hues palette as they are painted, as whole colours.
 *
 * @param page - The trip-shares page, in the view whose colours are wanted.
 * @returns The colour of each bar, in the order of the bars.
 */
async function paintedBars(page: Page): Promise<Srgb[]> {
  const fills = page.locator('[data-palette="hues"] .fill')
  const colours: Srgb[] = []
  // Each bar, one picture each
  for (let at = 0; at < (await fills.count()); at++) {
    const bar = fills.nth(at)
    const [red, green, blue] = await paintedMean(
      page,
      bar,
      await centreBlock(bar),
    )
    colours.push([Math.round(red), Math.round(green), Math.round(blue)])
  }
  return colours
}

/**
 * Reads a panel's picture row by row: the mean colour of each row between two columns, for the rows between two others.
 *
 * @param page - The page the panel is on.
 * @param target - The panel.
 * @returns The mean colour of each row, from the top; 3 px at the top and the bottom are left out, where the panel
 * meets its screenshot's edge and its rounded corners, and 12 px at each side.
 */
async function paintedRows(page: Page, target: Locator): Promise<Srgb[]> {
  const png = await target.screenshot({ scale: 'css' })
  const rows = await page.evaluate(async (encoded) => {
    const image = new Image()
    image.src = `data:image/png;base64,${encoded}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d')
    // A page that cannot draw a canvas cannot be read
    if (context === null) {
      throw new Error('no canvas context')
    }
    context.drawImage(image, 0, 0)
    const { data } = context.getImageData(0, 0, image.width, image.height)
    const columns = image.width - 24
    const result: number[][] = []
    // Each row between the 3 px margins
    for (let y = 3; y < image.height - 3; y++) {
      let red = 0
      let green = 0
      let blue = 0
      // Each pixel of the row between the side margins
      for (let x = 12; x < image.width - 12; x++) {
        const at = (y * image.width + x) * 4
        red += Number(data[at])
        green += Number(data[at + 1])
        blue += Number(data[at + 2])
      }
      result.push([red / columns, green / columns, blue / columns])
    }
    return result
  }, png.toString('base64'))
  return rows.map(([red = 0, green = 0, blue = 0]): Srgb => [red, green, blue])
}

/**
 * Averages the colour of a list of rows, as the mean level of the part of the panel they are.
 *
 * @param rows - The rows' colours.
 * @returns The mean red, green and blue.
 */
function meanOfRows(rows: readonly Srgb[]): Srgb {
  const sum = rows.reduce<Srgb>(
    (total, row) => [total[0] + row[0], total[1] + row[1], total[2] + row[2]],
    [0, 0, 0],
  )
  return [sum[0] / rows.length, sum[1] / rows.length, sum[2] / rows.length]
}

/**
 * Cuts a list of rows into runs of rows with the same colour (whole levels, as painted).
 *
 * @param rows - The rows' colours, from the top.
 * @returns Each run's colour and how many rows it has.
 */
function runsOf(rows: readonly Srgb[]): { colour: Srgb; length: number }[] {
  const runs: { colour: Srgb; length: number }[] = []
  // Each row either continues the run before it or starts the next
  for (const row of rows) {
    const last = runs.at(-1)
    const rounded: Srgb = [
      Math.round(row[0]),
      Math.round(row[1]),
      Math.round(row[2]),
    ]
    // A row of the colour the last run has extends it; any other colour starts the next run
    if (last !== undefined && last.colour.join() === rounded.join()) {
      last.length += 1
    } else {
      runs.push({ colour: rounded, length: 1 })
    }
  }
  return runs
}

/**
 * Compares a part of the aurora specimen's backdrop in two pictures of the stage.
 *
 * @param page - The page, to decode the pictures in.
 * @param pictures - The two PNGs of the stage, as the browser painted them.
 * @param part - The part of the stage to compare: a band of backdrop with no card in it.
 * @returns The mean absolute difference of the two pictures per channel, and the mean level of each.
 */
async function compareBackdrops(
  page: Page,
  pictures: readonly [Buffer, Buffer],
  part: Block,
): Promise<{ meanDifference: number; levelOne: number; levelTwo: number }> {
  return page.evaluate(
    async ({ encoded, region }) => {
      /**
       * Decodes one PNG into the bytes of its pixels, in the page.
       *
       * @param data - The PNG, as base64.
       * @returns The picture's width and the bytes of its pixels.
       */
      const decode = async (data: string) => {
        const image = new Image()
        image.src = `data:image/png;base64,${data}`
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = image.width
        canvas.height = image.height
        const context = canvas.getContext('2d')
        // A page that cannot draw a canvas cannot be read
        if (context === null) {
          throw new Error('no canvas context')
        }
        context.drawImage(image, 0, 0)
        const { data: bytes } = context.getImageData(
          0,
          0,
          image.width,
          image.height,
        )
        return { width: image.width, bytes }
      }
      const one = await decode(String(encoded[0]))
      const two = await decode(String(encoded[1]))
      let difference = 0
      let levelOne = 0
      let levelTwo = 0
      // Each pixel of the band, and each of its red, green and blue
      for (let y = region.y; y < region.y + region.height; y++) {
        // Each pixel of the row
        for (let x = region.x; x < region.x + region.width; x++) {
          // Each of red, green and blue
          for (let channel = 0; channel < 3; channel++) {
            const at = (y * one.width + x) * 4 + channel
            difference += Math.abs(
              Number(one.bytes[at]) - Number(two.bytes[at]),
            )
            levelOne += Number(one.bytes[at])
            levelTwo += Number(two.bytes[at])
          }
        }
      }
      const count = region.width * region.height * 3
      return {
        meanDifference: difference / count,
        levelOne: levelOne / count,
        levelTwo: levelTwo / count,
      }
    },
    {
      encoded: pictures.map((picture) => picture.toString('base64')),
      region: part,
    },
  )
}

/**
 * Lists the `:hover` rules of the page's style sheets that stand outside `@media (hover: hover)`, as the browser holds
 * them. A hover that stands outside leaves a control lit after a tap on a touch screen.
 *
 * @param page - The specimen's page.
 * @returns The selector of each such rule.
 */
async function hoverRulesOutsideHoverMedia(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found: string[] = []
    /**
     * Walks a list of rules, and the rules inside a media rule that is no hover query.
     *
     * @param rules - The rules of a sheet or a media rule.
     * @param isInsideHoverMedia - Whether a `(hover: hover)` query holds the rules.
     */
    const walk = (rules: CSSRuleList, isInsideHoverMedia: boolean): void => {
      // Each rule of the list
      for (const rule of Array.from(rules)) {
        // A media rule holds more rules, which are hover rules only outside a hover query
        if (rule instanceof CSSMediaRule) {
          walk(
            rule.cssRules,
            isInsideHoverMedia || /hover:\s*hover/u.test(rule.conditionText),
          )
        } else if (
          rule instanceof CSSStyleRule &&
          !isInsideHoverMedia &&
          rule.selectorText.includes(':hover')
        ) {
          found.push(rule.selectorText)
        }
      }
    }
    // Each style sheet of the document
    for (const sheet of Array.from(document.styleSheets)) {
      walk(sheet.cssRules, false)
    }
    return found
  })
}

/**
 * Finds the text on the page that is drawn under 12 px, the least a specimen's words may be.
 *
 * @param page - The specimen's page.
 * @returns The words of each such element, with its size.
 */
async function smallText(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const small: string[] = []
    // Each element of the specimen's main area
    for (const element of Array.from(document.querySelectorAll('main *'))) {
      const own = Array.from(element.childNodes)
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent?.trim() ?? '')
        .join('')
      const style = getComputedStyle(element)
      // Only elements that hold words of their own and are drawn count
      if (
        own === '' ||
        style.display === 'none' ||
        style.visibility === 'hidden'
      ) {
        continue
      }
      // A word block under 12 px is too small to read
      if (
        Number.parseFloat(style.fontSize) < 12 &&
        element.getClientRects().length > 0
      ) {
        small.push(`${own.slice(0, 30)} ${style.fontSize}`)
      }
    }
    return small
  })
}

/**
 * Reads the position of an element on the page (not the window), so that a scroll does not read as a move.
 *
 * @param target - The element.
 * @returns Its top edge, in px from the top of the page.
 */
async function pageTop(target: Locator): Promise<number> {
  return target.evaluate(
    (element) => element.getBoundingClientRect().top + window.scrollY,
  )
}

// The tests below read painted pixels at one device pixel to a CSS pixel, set their own windows and use a mouse and a
// keyboard: the device projects have their own windows and pixel ratios, so the iPhone and the iPad leave them out
test.describe(
  'the palette, banding, aurora and week specimens',
  { tag: '@desktop' },
  () => {
    // ---------------------------------------------------------------------------------------------------------------
    // Q3: categorical palette
    // ---------------------------------------------------------------------------------------------------------------
    test.describe('Categorical palette, trip shares', () => {
      const VARIANT = 'categorical-palette--trip-shares'

      // protects=the lightness range the note prints; fails_when=a bar is recoloured and the printed range is not; no_claim=a range for other palettes
      test('prints the lightness range of the six painted bars: 0.72 to 0.78, as measured', async ({
        page,
      }) => {
        // Arrange
        await page.setViewportSize({ width: 1280, height: 800 })
        await openSpecimen(page, VARIANT)

        // Act
        const colours = await paintedBars(page)
        const { lowest, highest } = lightnessRange(colours)
        const printed = await page.locator('[data-fig="lightness"]').innerText()

        // Assert
        expect(colours).toHaveLength(6)
        expect(printed).toBe('0.72 to 0.78')
        expect(Math.abs(lowest - 0.72)).toBeLessThan(0.005)
        expect(Math.abs(highest - 0.78)).toBeLessThan(0.005)
      })

      // protects=the table of least distances against the colours the browser paints; fails_when=the table's numbers or pairs differ from what the painted bars give; no_claim=how a reader with colour vision loss sees them (a model)
      test('prints, for normal vision, deuteranopia and protanopia, the least distance of the painted bars and the pair that is closest, and each is at least twice the earlier 1.3', async ({
        page,
      }) => {
        // Arrange
        await page.setViewportSize({ width: 1280, height: 800 })
        await openSpecimen(page, VARIANT)
        const colours = await paintedBars(page)
        const names = await page
          .locator('[data-palette="hues"] .name')
          .allInnerTexts()
        const visions: Vision[] = ['normal', 'deuteranopia', 'protanopia']

        // Act
        const rows = []
        // Each way of seeing the table has a row for
        for (const vision of visions) {
          const closest = leastPairwiseDistance(colours, vision)
          rows.push({
            vision,
            computed: closest.distance,
            printed: Number(
              await page.locator(`[data-vision="${vision}"]`).innerText(),
            ),
            pair: `${names[closest.first]} and ${names[closest.second]}`,
            printedPair: await page
              .locator(`[data-vision="${vision}"] + td`)
              .innerText(),
          })
        }

        // Assert
        expect(rows.map((row) => row.printed)).toEqual([12, 8.3, 9.8])
        expect(rows.map((row) => row.pair)).toEqual([
          'Walk and Ferry',
          'Bus and Walk',
          'Walk and Ferry',
        ])
        expect(rows.map((row) => row.printedPair)).toEqual(
          rows.map((row) => row.pair),
        )
        // The printed number is the computed one to the decimal it is printed at
        for (const row of rows) {
          expect(Math.abs(row.computed - row.printed)).toBeLessThanOrEqual(0.05)
          expect(row.printed).toBeGreaterThanOrEqual(2.6)
        }
      })

      // protects=the claim that the hues are distinct; fails_when=two painted hues stand under 48 degrees apart round the wheel; no_claim=hue names
      test('keeps the six painted hues at least 48 degrees apart round the colour wheel', async ({
        page,
      }) => {
        // Arrange
        await page.setViewportSize({ width: 1280, height: 800 })
        await openSpecimen(page, VARIANT)

        // Act
        const gap = leastHueGap(await paintedBars(page))

        // Assert
        expect(gap).toBeGreaterThanOrEqual(48)
        await expect(page.getByText('at least 48 degrees apart')).toBeVisible()
      })

      // The two ways of seeing that the page simulates
      for (const vision of ['deuteranopia', 'protanopia'] as const) {
        // protects=the view that shows the palette as a reader with colour vision loss sees it; fails_when=the filter paints a colour the simulation does not, or the six bars stand closer than the table says; no_claim=real vision
        test(`shows the bars under ${vision} as the simulation computes them, and the six stay apart as far as the table says`, async ({
          page,
        }) => {
          // Arrange
          await page.setViewportSize({ width: 1280, height: 800 })
          await openSpecimen(page, VARIANT)
          const original = await paintedBars(page)
          const printed = Number(
            await page.locator(`[data-vision="${vision}"]`).innerText(),
          )

          // Act
          await choose(
            page,
            vision === 'deuteranopia' ? 'Deuteranopia' : 'Protanopia',
          )
          const seen = await paintedBars(page)

          // Assert
          // Each bar is the colour the model gives, to what a filter in eight bits can hold: Firefox's is the coarsest, and
          // stays under a fifth of the least difference a reader notices (2), so 0.6 holds in every engine
          original.forEach((colour, at) => {
            const expected = simulateVision(colour, vision)
            const bar = seen[at] ?? [0, 0, 0]
            expect(oklabDistance(bar, expected)).toBeLessThan(0.6)
          })
          const painted = leastPairwiseDistance(seen, 'normal').distance
          expect(Math.abs(painted - printed)).toBeLessThan(0.6)
        })
      }

      // protects=the greyscale view the page offers beside the other two; fails_when=a bar keeps a hue in greyscale, or the greys spread far; no_claim=perceived brightness
      test('shows the bars in greyscale as grey, whose lightness differs by under 0.12', async ({
        page,
      }) => {
        // Arrange
        await page.setViewportSize({ width: 1280, height: 800 })
        await openSpecimen(page, VARIANT)

        // Act
        await choose(page, 'Greyscale')
        const greys = await paintedBars(page)
        const { lowest, highest } = lightnessRange(greys)

        // Assert
        for (const [red, green, blue] of greys) {
          expect(Math.abs(red - green)).toBeLessThanOrEqual(1)
          expect(Math.abs(green - blue)).toBeLessThanOrEqual(1)
        }
        expect(highest - lowest).toBeLessThan(0.12)
        await expect(
          page.getByText('Greyscale: the bars differ little'),
        ).toBeVisible()
      })

      // protects=a category never riding on colour alone; fails_when=a bar of either palette has no name or no figure beside it; no_claim=the contrast of the words
      test('writes the name and the share of every bar of both palettes beside it, so that colour is never the only sign', async ({
        page,
      }) => {
        // Arrange
        await page.setViewportSize({ width: 1280, height: 800 })
        await openSpecimen(page, VARIANT)

        // Act
        const rows = await page
          .locator('.chart li')
          .evaluateAll((items) =>
            items.map(
              (item) =>
                `${item.querySelector('.name')?.textContent ?? ''} ${item.querySelector('.num')?.textContent ?? ''}`,
            ),
          )

        // Assert
        expect(rows).toEqual([
          'Bike 28%',
          'Bus 22%',
          'Tram 17%',
          'Walk 15%',
          'Car 12%',
          'Ferry 6%',
          'Bike 28%',
          'Bus 22%',
          'Tram 17%',
          'Walk 15%',
          'Car 12%',
          'Ferry 6%',
        ])
      })

      // protects=the four views by mouse and keyboard; fails_when=a view cannot be chosen or its note does not show; no_claim=touch (the next test)
      test('lets a reader choose each of the four views with the mouse and with the arrow keys, and each shows its own note', async ({
        page,
      }) => {
        // Arrange
        await page.setViewportSize({ width: 1280, height: 800 })
        await openSpecimen(page, VARIANT)
        const notes = {
          Colour: 'The bars as they are drawn.',
          Greyscale: 'Greyscale: the bars differ little',
          Deuteranopia: 'Deuteranopia, simulated',
          Protanopia: 'Protanopia, simulated',
        }

        // Act
        const shown: boolean[] = []
        // Each view by the mouse
        for (const [view, note] of Object.entries(notes)) {
          await choose(page, view)
          shown.push(await page.getByText(note).isVisible())
        }
        await page.locator('#v-colour').focus()
        const checkedAfterEachArrow: string[] = []
        // Three presses of the right arrow, from the first view
        for (let press = 0; press < 3; press++) {
          await page.keyboard.press('ArrowRight')
          checkedAfterEachArrow.push(
            await page.evaluate(
              () =>
                document.querySelector('input[name="view"]:checked')?.id ?? '',
            ),
          )
        }

        // Assert
        expect(shown).toEqual([true, true, true, true])
        expect(checkedAfterEachArrow).toEqual(['v-grey', 'v-deut', 'v-prot'])
        await expect(page.getByText('Protanopia, simulated')).toBeVisible()
      })

      test.describe('on a touch screen', () => {
        test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })

        // protects=a tap on a touch screen; fails_when=a tap on a view does not choose it; no_claim=a drag
        test('lets a reader tap Deuteranopia and the view changes', async ({
          page,
        }) => {
          // Arrange
          await openSpecimen(page, VARIANT)

          // Act
          await choiceLabel(page, 'Deuteranopia').tap()

          // Assert
          await expect(page.locator('#v-deut')).toBeChecked()
          await expect(page.getByText('Deuteranopia, simulated')).toBeVisible()
        })
      })

      // protects=axe in every state of the page; fails_when=a view leaves a violation; no_claim=the rest of the site
      test('has no accessibility violation in any of the four views', async ({
        page,
      }) => {
        // Arrange
        await page.setViewportSize({ width: 1280, height: 800 })
        await openSpecimen(page, VARIANT)

        // Act
        const violations: Record<string, unknown[]> = {}
        // Each view the page offers
        for (const view of [
          'Colour',
          'Greyscale',
          'Deuteranopia',
          'Protanopia',
        ]) {
          await choose(page, view)
          violations[view] = (await axeResultsOf(page)).violations
        }

        // Assert
        expect(violations).toEqual({
          Colour: [],
          Greyscale: [],
          Deuteranopia: [],
          Protanopia: [],
        })
      })
    })

    // ---------------------------------------------------------------------------------------------------------------
    // Q4: colour banding
    // ---------------------------------------------------------------------------------------------------------------
    test.describe('Color banding, dark panel', () => {
      const VARIANT = 'color-banding--dark-panel'

      // Each width the panel is drawn at
      for (const { width, height } of WINDOWS) {
        // protects=the demonstration matching its arithmetic at the size drawn, and the grain keeping the level; fails_when=the grain lightens the panel, the stripes are under 8 px or under 3 levels, or the panel is not 176 px; no_claim=how a display with fewer levels draws the smooth panel
        test(`at ${width} px draws the panel 176 px tall with twelve stripes of 8 px or more that step by 3 levels or more, and the grain panel is as light as the smooth one`, async ({
          page,
        }) => {
          // Arrange
          await page.setViewportSize({ width, height })
          await openSpecimen(page, VARIANT)
          const panel = page.locator('.hero')

          // Act
          const box = await panel.boundingBox()
          const smooth = await paintedRows(page, panel)
          await choose(page, 'Twelve levels, simulated')
          const stripes = await paintedRows(page, panel)
          await choose(page, 'Twelve levels with grain')
          const grain = await paintedRows(page, panel)

          // Assert
          expect(box?.height).toBeCloseTo(176, 0)
          await expect(page.locator('[data-fig="panel-height"]')).toHaveText(
            '176',
          )
          const smoothMean = meanOfRows(smooth)
          const grainMean = meanOfRows(grain)
          const stripeMean = meanOfRows(stripes)
          // The grain adds noise that averages to zero
          for (let channel = 0; channel < 3; channel++) {
            expect(
              Math.abs((grainMean[channel] ?? 0) - (smoothMean[channel] ?? 0)),
            ).toBeLessThan(0.5)
            expect(
              Math.abs((stripeMean[channel] ?? 0) - (smoothMean[channel] ?? 0)),
            ).toBeLessThan(0.5)
          }
          const runs = runsOf(stripes)
          expect(runs).toHaveLength(12)
          // Each stripe is at least 8 px, and differs from the one before by 3 levels in every channel
          runs.forEach((run, at) => {
            expect(run.length).toBeGreaterThanOrEqual(8)
            const before = runs[at - 1]
            // The first stripe has none before it to differ from
            if (before !== undefined) {
              // Each of red, green and blue
              for (let channel = 0; channel < 3; channel++) {
                expect(
                  Math.abs(
                    (run.colour[channel] ?? 0) - (before.colour[channel] ?? 0),
                  ),
                ).toBeGreaterThanOrEqual(3)
              }
            }
          })
        })
      }

      // protects=the printed arithmetic against the painted ramp; fails_when=the ends of the ramp, the panel's height or the stripe height printed differ from what is painted; no_claim=other panel sizes
      test('prints the ends of the ramp, its 120 levels and the 14.7 px of a stripe as the painted panel has them', async ({
        page,
      }) => {
        // Arrange
        await page.setViewportSize({ width: 1280, height: 800 })
        await openSpecimen(page, VARIANT)
        const panel = page.locator('.hero')

        // Act
        const smooth = await paintedRows(page, panel)
        await choose(page, 'Twelve levels, simulated')
        const runs = runsOf(await paintedRows(page, panel))
        const first = smooth[0] ?? [0, 0, 0]
        const last = smooth.at(-1) ?? [0, 0, 0]
        const inner = runs.slice(1, -1)
        const meanStripe =
          inner.reduce((total, run) => total + run.length, 0) / inner.length

        // Assert
        await expect(
          page.getByText('blue channel: 150 down to 30'),
        ).toBeVisible()
        await expect(page.getByText('= 120 levels')).toBeVisible()
        expect(Math.abs(first[2] - 150)).toBeLessThan(5)
        expect(Math.abs(last[2] - 30)).toBeLessThan(5)
        await expect(page.locator('[data-fig="stripe-height"]')).toHaveText(
          '14.7',
        )
        expect(Math.abs(meanStripe - 14.7)).toBeLessThan(0.7)
      })

      // protects=that the grain is seen; fails_when=the noise is too faint to tell the grain panel from the stripes at 1x; no_claim=how strong it is on another screen
      test('shows the grain panel as noise (the blue channel varies by 3 levels or more along a row) where the stripes are flat', async ({
        page,
      }) => {
        // Arrange
        await page.setViewportSize({ width: 1280, height: 800 })
        await openSpecimen(page, VARIANT)
        const panel = page.locator('.hero')
        await choose(page, 'Twelve levels, simulated')

        // Act
        const flat = await paintedMean(page, panel, {
          x: 20,
          y: 40,
          width: 100,
          height: 1,
        })
        const png = await panel.screenshot({ scale: 'css' })
        await choose(page, 'Twelve levels with grain')
        const noisyPng = await panel.screenshot({ scale: 'css' })
        const spread = await page.evaluate(
          async ({ stripes, noisy }) => {
            /**
             * Finds the spread of the blue channel along one row of a picture.
             *
             * @param data - The PNG, as base64.
             * @returns The standard deviation of the row's blue channel.
             */
            const deviationOf = async (data: string): Promise<number> => {
              const image = new Image()
              image.src = `data:image/png;base64,${data}`
              await image.decode()
              const canvas = document.createElement('canvas')
              canvas.width = image.width
              canvas.height = image.height
              const context = canvas.getContext('2d')
              // A page that cannot draw a canvas cannot be read
              if (context === null) {
                throw new Error('no canvas context')
              }
              context.drawImage(image, 0, 0)
              const { data: bytes } = context.getImageData(20, 40, 100, 1)
              const values = Array.from(
                { length: 100 },
                (_unused, at) => bytes[at * 4 + 2] ?? 0,
              )
              const mean =
                values.reduce((total, value) => total + value, 0) / 100
              return Math.sqrt(
                values.reduce(
                  (total, value) => total + (value - mean) ** 2,
                  0,
                ) / 100,
              )
            }
            return {
              stripes: await deviationOf(stripes),
              noisy: await deviationOf(noisy),
            }
          },
          {
            stripes: png.toString('base64'),
            noisy: noisyPng.toString('base64'),
          },
        )

        // Assert
        expect(flat[2]).toBeGreaterThan(0)
        expect(spread.stripes).toBe(0)
        expect(spread.noisy).toBeGreaterThanOrEqual(3)
      })

      // protects=the page at the stage's own window on a phone; fails_when=the panel or the choices overflow the 342 px window; no_claim=other widths
      test('holds in the stage window of 342 px: no sideways overflow, the panel 176 px tall, and every choice 44 px high', async ({
        page,
      }) => {
        // Arrange
        await page.setViewportSize(STAGE_WINDOW)
        await openSpecimen(page, VARIANT)

        // Act
        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth,
        )
        const box = await page.locator('.hero').boundingBox()
        const choices = await page
          .locator('label.opt')
          .evaluateAll((labels) =>
            labels.map((label) => label.getBoundingClientRect().height),
          )

        // Assert
        expect(overflow).toBeLessThanOrEqual(0)
        expect(box?.height).toBeCloseTo(176, 0)
        expect(choices.every((height) => height >= 44)).toBe(true)
      })

      // protects=axe in each of the three drawings; fails_when=a drawing leaves a violation; no_claim=the rest of the site
      test('has no accessibility violation drawn smooth, in twelve levels or with grain', async ({
        page,
      }) => {
        // Arrange
        await page.setViewportSize({ width: 1280, height: 800 })
        await openSpecimen(page, VARIANT)

        // Act
        const violations: Record<string, unknown[]> = {}
        // Each drawing the page offers
        for (const drawing of [
          'Smooth',
          'Twelve levels, simulated',
          'Twelve levels with grain',
        ]) {
          await choose(page, drawing)
          violations[drawing] = (await axeResultsOf(page)).violations
        }

        // Assert
        expect(violations).toEqual({
          Smooth: [],
          'Twelve levels, simulated': [],
          'Twelve levels with grain': [],
        })
      })
    })

    // ---------------------------------------------------------------------------------------------------------------
    // Q12: aurora
    // ---------------------------------------------------------------------------------------------------------------
    test.describe('Aurora UI, blobs and card', () => {
      const VARIANT = 'aurora-ui--blobs-and-card'

      // Each width the stage is drawn at
      for (const { width, height } of WINDOWS) {
        // Each base the backdrop stands on
        for (const base of ['Dark', 'Light']) {
          // protects=that Grainy is seen and does not change the picture's level; fails_when=the backdrops differ by under 3 of 255 or the mean level moves by over 2; no_claim=the drifting state
          test(`at ${width} px on the ${base.toLowerCase()} base, Grainy differs from Smooth by 3 of 255 or more per pixel on the backdrop and moves its mean level by 2 or less`, async ({
            page,
          }) => {
            // Arrange
            await page.setViewportSize({ width, height })
            await openSpecimen(page, VARIANT)
            const stage = page.locator('.stage')
            // The stage comes into view before the first press, as a reader looks at it before choosing, and by the nearest
            // scroll, so that no press and no screenshot scrolls the page again. For three frames a press puts back any
            // scroll that no reader made (`specimens/label-presses.ts`): in Chromium a screenshot's own scroll was undone, and
            // at 390 px the window's foot cut the stage's last 21 px to black, in one picture alone whenever the other's
            // scroll came after the three frames (#837). Playwright's `scrollIntoViewIfNeeded` centres the stage in Firefox,
            // where the next press scrolls the page back
            await stage.evaluate((element) => {
              element.scrollIntoView({ block: 'nearest', behavior: 'instant' })
            })
            await choose(page, base)
            const bands = await backdropBands(stage, page.locator('.card'))

            // Act
            await choose(page, 'Smooth')
            const smooth = await stage.screenshot({ scale: 'css' })
            await choose(page, 'Grainy')
            const grainy = await stage.screenshot({ scale: 'css' })
            const compared = await Promise.all(
              bands.map(async (band) =>
                compareBackdrops(page, [smooth, grainy], band),
              ),
            )

            // Assert
            expect(
              Math.min(...compared.map((band) => band.meanDifference)),
            ).toBeGreaterThanOrEqual(3)
            expect(
              Math.max(
                ...compared.map((band) =>
                  Math.abs(band.levelOne - band.levelTwo),
                ),
              ),
            ).toBeLessThanOrEqual(2)
          })
        }
      }

      // protects=that motion stays under no-preference; fails_when=Drifting runs an animation for a reader who asked for reduced motion, or runs none for one who did not; no_claim=the speed of the drift
      test('runs four animations for Drifting when motion is welcome and none when reduced motion is asked for', async ({
        browser,
      }) => {
        // Arrange
        const counts: Record<string, number> = {}

        // Act
        // Once for each preference
        for (const reducedMotion of ['no-preference', 'reduce'] as const) {
          const context = await browser.newContext({
            reducedMotion,
            viewport: { width: 1280, height: 800 },
          })
          const page = await context.newPage()
          await openSpecimen(page, VARIANT)
          await choose(page, 'Drifting')
          await choose(page, 'Grainy')
          counts[reducedMotion] = await page.evaluate(
            () =>
              document
                .getAnimations()
                .filter(
                  (animation) =>
                    animation.playState === 'running' &&
                    animation.effect?.getTiming().iterations === Infinity,
                ).length,
          )
          await context.close()
        }

        // Assert
        expect(counts).toEqual({ 'no-preference': 4, reduce: 0 })
      })

      // protects=axe in the states of the page; fails_when=a base, a drift or a grain leaves a violation; no_claim=the rest of the site
      test('has no accessibility violation on the dark base, the light base or with Drifting and Grainy', async ({
        page,
      }) => {
        // Arrange
        await page.setViewportSize({ width: 1280, height: 800 })
        await openSpecimen(page, VARIANT)

        // Act
        const violations: Record<string, unknown[]> = {}
        // Each state a reader can choose
        for (const state of ['Dark', 'Light', 'Drifting', 'Grainy']) {
          await choose(page, state)
          violations[state] = (await axeResultsOf(page)).violations
        }

        // Assert
        expect(violations).toEqual({
          Dark: [],
          Light: [],
          Drifting: [],
          Grainy: [],
        })
      })
    })

    // ---------------------------------------------------------------------------------------------------------------
    // Q11 and R10: colour coding
    // ---------------------------------------------------------------------------------------------------------------
    test.describe('Color coding, week', () => {
      const VARIANT = 'color-coding--week'

      // Each count of categories the page offers, with the step its note states
      for (const [label, count, printedStep] of [
        ['4 categories', 4, 90],
        ['8 categories', 8, 45],
        ['14 categories', 14, 25.7],
      ] as const) {
        // protects=the step the note states against the hues the swatches paint; fails_when=the note says a step the painted hues do not have; no_claim=the lightness of the swatches
        test(`states ${printedStep} degrees for ${label}, and the ${count} painted swatches stand that far apart in hue`, async ({
          page,
        }) => {
          // Arrange
          await page.setViewportSize({ width: 1280, height: 800 })
          await openSpecimen(page, VARIANT)
          await choose(page, label)

          // Act
          const swatches = page.locator('.key-list li:visible .sw')
          const hues: number[] = []
          // Each swatch, one picture each
          for (let at = 0; at < (await swatches.count()); at++) {
            const [red, green, blue] = await paintedMean(
              page,
              swatches.nth(at),
              { x: 4, y: 4, width: 6, height: 6 },
            )
            const { a, b } = toOklab([red, green, blue])
            hues.push(((Math.atan2(b, a) * 180) / Math.PI + 360) % 360)
          }
          const steps = hues.slice(1).map((hue, at) => hue - (hues[at] ?? 0))
          const meanStep =
            steps.reduce((total, step) => total + step, 0) / steps.length

          // Assert
          expect(hues).toHaveLength(count)
          await expect(page.locator(`[data-fig="step-${count}"]`)).toHaveText(
            String(printedStep),
          )
          expect(Math.abs(meanStep - printedStep)).toBeLessThan(0.3)
          // Each step is the printed one to the rounding of an eight bit colour
          for (const step of steps) {
            expect(Math.abs(step - printedStep)).toBeLessThan(1.5)
          }
        })
      }

      // Each width the page is judged at, and the stage's own window
      for (const { width, height } of [...WINDOWS, STAGE_WINDOW]) {
        // protects=that the heading and the choice just pressed stay where they are; fails_when=a longer list moves either; no_claim=the position of the lists below
        test(`at ${width} px choosing 4, 8, 14 and 4 categories moves neither the heading nor the choice just pressed, by 0 px`, async ({
          page,
        }) => {
          // Arrange
          await page.setViewportSize({ width, height })
          await openSpecimen(page, VARIANT)
          const heading = page.getByRole('heading', { name: 'Color coding' })
          const headingAtStart = await pageTop(heading)

          // Act
          const moves: { choice: number; heading: number }[] = []
          // Each choice in turn, and the first again
          for (const label of [
            '4 categories',
            '8 categories',
            '14 categories',
            '4 categories',
          ]) {
            const choice = choiceLabel(page, label)
            const choiceBefore = await pageTop(choice)
            await choice.click()
            await expect(choice.locator('input')).toBeChecked()
            moves.push({
              choice: (await pageTop(choice)) - choiceBefore,
              heading: (await pageTop(heading)) - headingAtStart,
            })
          }

          // Assert
          expect(moves).toEqual([
            { choice: 0, heading: 0 },
            { choice: 0, heading: 0 },
            { choice: 0, heading: 0 },
            { choice: 0, heading: 0 },
          ])
        })
      }

      // protects=the painted agenda bars sharing the key's hues; fails_when=a bar and its swatch differ; no_claim=the order of the rows
      test('paints each agenda bar the colour of its swatch in the key', async ({
        page,
      }) => {
        // Arrange
        await page.setViewportSize({ width: 1280, height: 800 })
        await openSpecimen(page, VARIANT)
        await choose(page, '8 categories')

        // Act
        const pairs = []
        // Each of the eight categories
        for (let at = 0; at < 8; at++) {
          pairs.push({
            swatch: await paintedMean(
              page,
              page.locator('.key-list li .sw').nth(at),
              { x: 4, y: 4, width: 6, height: 6 },
            ),
            bar: await paintedMean(
              page,
              page.locator('.agenda li .bar').nth(at),
              { x: 0, y: 4, width: 8, height: 6 },
            ),
          })
        }

        // Assert
        for (const { swatch, bar } of pairs) {
          expect(Math.abs(swatch[0] - bar[0])).toBeLessThanOrEqual(2)
          expect(Math.abs(swatch[1] - bar[1])).toBeLessThanOrEqual(2)
          expect(Math.abs(swatch[2] - bar[2])).toBeLessThanOrEqual(2)
        }
      })

      // protects=axe in each of the three states; fails_when=a count leaves a violation; no_claim=the rest of the site
      test('has no accessibility violation with 4, 8 or 14 categories', async ({
        page,
      }) => {
        // Arrange
        await page.setViewportSize({ width: 1280, height: 800 })
        await openSpecimen(page, VARIANT)

        // Act
        const violations: Record<string, unknown[]> = {}
        // Each count the page offers
        for (const label of ['4 categories', '8 categories', '14 categories']) {
          await choose(page, label)
          violations[label] = (await axeResultsOf(page)).violations
        }

        // Assert
        expect(violations).toEqual({
          '4 categories': [],
          '8 categories': [],
          '14 categories': [],
        })
      })
    })

    // ---------------------------------------------------------------------------------------------------------------
    // The rules every specimen of this file is brought to
    // ---------------------------------------------------------------------------------------------------------------
    for (const variant of VARIANTS) {
      test.describe(`${variant}, the rules of a specimen`, () => {
        // Each width the page is judged at, and the stage's own window
        for (const { width, height } of [...WINDOWS, STAGE_WINDOW]) {
          // protects=a page that fits its window with targets and words a reader can use; fails_when=a sideways overflow, a target under 44 px or a word under 12 px; no_claim=the words' contrast
          test(`at ${width} px has no sideways overflow, every target is 44 px or more and no word is under 12 px`, async ({
            page,
          }) => {
            // Arrange
            await page.setViewportSize({ width, height })
            await openSpecimen(page, variant)

            // Act
            const overflow = await page.evaluate(
              () =>
                document.documentElement.scrollWidth -
                document.documentElement.clientWidth,
            )
            const areas = await measureHitAreas(page.locator('html'))
            const small = await smallText(page)

            // Assert
            expect(overflow).toBeLessThanOrEqual(0)
            expect(areas.length).toBeGreaterThan(0)
            expect(areas.filter(({ isEnough }) => !isEnough)).toEqual([])
            expect(small).toEqual([])
          })
        }

        // protects=hover that leaves nothing lit after a tap; fails_when=a :hover rule stands outside (hover: hover); no_claim=the shade of the hover
        test('has every :hover rule inside @media (hover: hover)', async ({
          page,
        }) => {
          // Arrange
          await openSpecimen(page, variant)

          // Act
          const outside = await hoverRulesOutsideHoverMedia(page)

          // Assert
          expect(outside).toEqual([])
        })

        // protects=a hover for the mouse and a press that a reader sees; fails_when=a hovered choice does not change or a pressed choice does not darken; no_claim=the colour of the press on every screen
        test('lights a choice under the mouse and darkens it while it is pressed', async ({
          page,
        }) => {
          // Arrange
          await page.setViewportSize({ width: 1280, height: 800 })
          await openSpecimen(page, variant)
          const choice = page.locator('label.opt').nth(1)
          await expect(choice).toHaveCSS('background-color', 'rgb(31, 31, 31)')

          // Act
          await choice.hover()

          // Assert
          await expect(choice).toHaveCSS('background-color', 'rgb(44, 44, 44)')
          await page.mouse.down()
          await expect(choice).toHaveCSS('filter', 'brightness(0.82)')
          await page.mouse.up()
        })

        // protects=a ring that a keyboard reader sees; fails_when=the choice the keyboard reaches has no ring; no_claim=the ring's colour
        test('rings the choice the keyboard reaches, 3 px wide', async ({
          page,
        }) => {
          // Arrange
          await page.setViewportSize({ width: 1280, height: 800 })
          await openSpecimen(page, variant)

          // Act
          await pressTabToControl(page)
          const ring = await page.evaluate(() => {
            const label = document.activeElement?.closest('label.opt') ?? null
            // A focus that is on no choice has no ring to read
            if (label === null) {
              return 'the focus is on no choice'
            }
            const style = getComputedStyle(label)
            return `${style.outlineStyle} ${style.outlineWidth}`
          })

          // Assert
          expect(ring).toBe('solid 3px')
        })

        // protects=motion under no-preference alone; fails_when=a press or a choice runs an animation or a transition for a reader who asked for less motion; no_claim=the length of the transitions
        test('runs nothing for a reader who asked for reduced motion, however the choices are pressed', async ({
          browser,
        }) => {
          // Arrange
          const context = await browser.newContext({
            reducedMotion: 'reduce',
            viewport: { width: 1280, height: 800 },
          })
          const page = await context.newPage()
          await openSpecimen(page, variant)
          const labels = page.locator('label.opt')

          // Act
          const running: number[] = []
          // Each choice, pressed and chosen
          for (let at = 0; at < (await labels.count()); at++) {
            await labels.nth(at).hover()
            await page.mouse.down()
            running.push(
              await page.evaluate(() => document.getAnimations().length),
            )
            await page.mouse.up()
            running.push(
              await page.evaluate(() => document.getAnimations().length),
            )
          }
          await context.close()

          // Assert
          expect(running.every((count) => count === 0)).toBe(true)
        })

        // protects=the monospace face of the page's numbers and code; fails_when=a figure falls back to a machine font; no_claim=the font's loading
        test('sets its figures and listings in Geist Mono, never in the machine monospace', async ({
          page,
        }) => {
          // Arrange
          await openSpecimen(page, variant)

          // Act
          const families = await page
            .locator('.fig, .num, .code, .n, .val')
            .evaluateAll((elements) =>
              elements.map((element) => getComputedStyle(element).fontFamily),
            )

          // Assert
          expect(families.length).toBeGreaterThan(0)
          expect(
            families.every((family) =>
              family.replaceAll('"', '').startsWith('Geist Mono'),
            ),
          ).toBe(true)
          expect(
            families.some((family) => family.includes('ui-monospace')),
          ).toBe(false)
        })
      })
    }
  },
)
