import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

import { searchIsBuilt } from './search-index.ts'

/** What the page measures: the width of five 1s and of five 0s, in one place of the page and one face. */
interface DigitWidths {
  readonly ones: number
  readonly zeros: number
}

/**
 * Sets five 1s and five 0s at 100px in each of the four served faces of Albert Sans, inside each place the page is
 * given, and measures their widths. A 100px size makes a width the font's advance sum in tenths of a unit: a digit of
 * 655 font units is 65.5px wide.
 *
 * @param page - The built page to measure on.
 * @returns For each face (named by its weight and style) and each place, the widths of the 1s and the 0s, and the
 * faces the page has loaded.
 */
async function measureDigits(page: Page): Promise<{
  widths: Record<string, Record<string, DigitWidths>>
  loadedFaces: string[]
}> {
  await page.goto('/decisions/drawer-over-or-beside')
  return page.evaluate(async () => {
    const faces = [
      { name: '400 normal', weight: '400', style: 'normal' },
      { name: '400 italic', weight: '400', style: 'italic' },
      { name: '500 normal', weight: '500', style: 'normal' },
      { name: '600 normal', weight: '600', style: 'normal' },
    ]
    // Each place is an element that the site's rule for numerals names (a table, a time element, a data-numerals
    // element) or none; the text goes in the element that holds it
    const places: Record<
      string,
      () => { root: HTMLElement; cell: HTMLElement }
    > = {
      table: () => {
        const table = document.createElement('table')
        const cell = table.createTBody().insertRow().insertCell()
        return { root: table, cell }
      },
      time: () => {
        const time = document.createElement('time')
        return { root: time, cell: time }
      },
      numerals: () => {
        const element = document.createElement('div')
        element.dataset.numerals = ''
        return { root: element, cell: element }
      },
      plain: () => {
        const element = document.createElement('div')
        return { root: element, cell: element }
      },
    }
    const host = document.createElement('div')
    // Out of the way of the page, but laid out, so that the browser measures and loads the faces
    host.style.cssText =
      'position:absolute;top:0;left:-9999px;white-space:nowrap'
    const spans = new Map<string, HTMLSpanElement>()
    // One element of each place for each face, with the 1s and the 0s side by side in it
    for (const [place, makePlace] of Object.entries(places)) {
      // The four faces of the family, one after the other
      for (const face of faces) {
        const { root, cell } = makePlace()
        // The same text in the same size in both rows of digits, so that only the face and the place differ
        for (const digit of ['1', '0']) {
          const span = document.createElement('span')
          // The face's own advances: text-rendering: geometricPrecision, since a browser that hints the letters (Linux)
          // rounds each advance to a whole pixel, and the test measures the face's digits, not a rounding
          span.style.cssText = `font-size:100px;font-weight:${face.weight};font-style:${face.style};text-rendering:geometricPrecision`
          span.textContent = digit.repeat(5)
          spans.set(`${face.name}|${place}|${digit}`, span)
          cell.append(span, ' ')
        }
        host.append(root)
      }
    }
    document.body.append(host)
    // Laying the text out asks for the faces; the page measures once they are all in
    host.getBoundingClientRect()
    await document.fonts.ready
    // To a hundredth of a pixel: WebKit lays text out in steps of 1/1024 px, so five digits of one advance come out a
    // step apart, which is no difference in the face
    const widthOf = (face: string, place: string, digit: string): number =>
      Math.round(
        (spans.get(`${face}|${place}|${digit}`)?.getBoundingClientRect()
          .width ?? Number.NaN) * 100,
      ) / 100
    return {
      widths: Object.fromEntries(
        faces.map((face) => [
          face.name,
          Object.fromEntries(
            Object.keys(places).map((place) => [
              place,
              {
                ones: widthOf(face.name, place, '1'),
                zeros: widthOf(face.name, place, '0'),
              },
            ]),
          ),
        ]),
      ),
      loadedFaces: [...document.fonts]
        .filter(
          (face) =>
            face.family.includes('Albert Sans') &&
            !face.family.includes('fallback') &&
            face.status === 'loaded',
        )
        .map((face) => `${face.weight} ${face.style}`)
        .toSorted(),
    }
  })
}

test('digits stand in one width inside a table, a time element and an element marked data-numerals, in each of the four faces of Albert Sans the site serves', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })

  // Act
  const { widths, loadedFaces } = await measureDigits(page)
  // The widths of the 1s and the 0s in all three places, without repeats: one number when every one of them agrees
  const distinctWidthsOfEachFace = Object.fromEntries(
    Object.entries(widths).map(([face, places]) => [
      face,
      [
        ...new Set(
          ['table', 'time', 'numerals'].flatMap((place) => [
            places[place]?.ones,
            places[place]?.zeros,
          ]),
        ),
      ],
    ]),
  )

  // Assert
  // A face that did not load would be Arial, whose digits all share one width, and would pass for the wrong reason
  expect(loadedFaces).toEqual([
    '400 italic',
    '400 normal',
    '500 normal',
    '600 normal',
  ])
  // Five digits of the face's widest-digit advance: 655 and 654 font units at 100px
  expect(distinctWidthsOfEachFace).toEqual({
    '400 normal': [327.5],
    '400 italic': [327.5],
    '500 normal': [327],
    '600 normal': [327],
  })
})

test('digits keep their own widths outside a table, a time element and a data-numerals element, where five 1s are about half as wide as five 0s', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })

  // Act
  const { widths } = await measureDigits(page)
  const widthsOutsideTheseElements = Object.fromEntries(
    Object.entries(widths).map(([face, places]) => [face, places.plain]),
  )

  // Assert
  // Five digits of the face's own advances at 100px: 306 and 629 font units in the 400 face, and so on
  expect(widthsOutsideTheseElements).toEqual({
    '400 normal': { ones: 153, zeros: 314.5 },
    '400 italic': { ones: 153, zeros: 314.5 },
    '500 normal': { ones: 157, zeros: 317.5 },
    '600 normal': { ones: 161.5, zeros: 320.5 },
  })
})

test('digits stand in one width inside a specimen tabular-nums element and differ outside it', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/specimens/file-upload--drop-and-paste')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')

  // Act
  const measured = await page.evaluate(async () => {
    const host = document.createElement('div')
    host.style.cssText =
      'position:absolute;top:0;left:-9999px;white-space:nowrap;font-size:100px;font-weight:500;text-rendering:geometricPrecision'
    const makePair = (
      className: string,
    ): [HTMLSpanElement, HTMLSpanElement] => {
      const wrap = document.createElement('div')
      wrap.className = className
      const ones = document.createElement('span')
      ones.textContent = '11111'
      const zeros = document.createElement('span')
      zeros.textContent = '00000'
      wrap.append(ones, ' ', zeros)
      host.append(wrap)
      return [ones, zeros]
    }
    const [tabOnes, tabZeros] = makePair('tabular-nums')
    const [plainOnes, plainZeros] = makePair('')
    document.body.append(host)
    host.getBoundingClientRect()
    await document.fonts.ready
    const widthOf = (element: HTMLSpanElement): number =>
      Math.round(element.getBoundingClientRect().width * 100) / 100
    const result = {
      tabular: { ones: widthOf(tabOnes), zeros: widthOf(tabZeros) },
      plain: { ones: widthOf(plainOnes), zeros: widthOf(plainZeros) },
    }
    host.remove()
    return result
  })

  // Assert
  expect(measured.tabular.ones).toBe(measured.tabular.zeros)
  expect(measured.plain.ones).toBeLessThan(measured.plain.zeros)
})

test('file upload Uploading N% keeps one width across two-digit percentages', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/specimens/file-upload--drop-and-paste')
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')

  // Act
  const widths = await page.evaluate(async () => {
    await document.fonts.ready
    const statusLine = document.querySelector('[data-status-line]')
    // The specimen renders at least one status line in its state key
    if (!(statusLine instanceof HTMLElement)) {
      return []
    }
    const probe = document.createElement('span')
    probe.className = statusLine.className
    probe.style.cssText =
      'position:absolute;top:0;left:-9999px;display:inline-block;white-space:nowrap'
    document.body.append(probe)
    const values = [10, 11, 20, 40, 60, 80, 99].map((percent) => {
      probe.textContent = `Uploading ${String(percent)}%`
      return Math.round(probe.getBoundingClientRect().width * 100) / 100
    })
    probe.remove()
    return values
  })

  // Assert
  expect(widths).toHaveLength(7)
  expect(new Set(widths).size).toBe(1)
})

test('live numeric counters across Home, Galleries, Variants, Search, and Liquid Glass exhibition use tabular-nums', async ({
  page,
}) => {
  // Arrange
  await page.setViewportSize({ width: 1280, height: 900 })
  const nonTabular: string[] = []
  const checkNumeric = async (
    label: string,
    selector: string,
  ): Promise<void> => {
    const value = await page
      .locator(selector)
      .first()
      .evaluate((element) => getComputedStyle(element).fontVariantNumeric)
    // Every live counter must compute tabular-nums so digit updates never shift surrounding text
    if (value !== 'tabular-nums') {
      nonTabular.push(`${label}: ${value}`)
    }
  }

  // Act
  await page.goto('/')
  await checkNumeric('Home tried count', '[data-tried-words]')

  await page.goto('/galleries')
  await checkNumeric('Galleries status', '.gallery-status')

  await page.goto('/variants')
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0)
  await checkNumeric('Variants chip count', '.variants-chip-count')
  await checkNumeric('Variants total count', '.variants-count')

  await page.keyboard.press('Control+k')
  await searchIsBuilt(page)
  const dialog = page.getByRole('dialog', { name: 'Search Design World' })
  await dialog.getByRole('combobox').fill('drawer')
  await expect(
    dialog.locator('[data-blume-search-results] mark').first(),
  ).toBeVisible()
  await expect(
    dialog.locator('[data-blume-search-filters] button > span').first(),
  ).toBeVisible()
  await checkNumeric(
    'Search chip count',
    '[data-blume-search-filters] button > span',
  )

  await page.goto('/exhibitions/liquid-glass-layer-by-layer')
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0)
  await checkNumeric(
    'Liquid Glass layer badge',
    '[data-piece="pull-apart"] ol li > span:first-child',
  )

  // Assert
  expect(nonTabular).toEqual([])
})
