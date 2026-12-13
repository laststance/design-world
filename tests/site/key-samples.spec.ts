import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

/**
 * Holds what the four reviews of round 3 found on the state keys of seventeen specimens (`pr218-dr-102`, `pr220-dr-101`,
 * `pr242-vl-101`, `pr268-dr-101` and the others of the slice "key sample one-offs"): a sample that does not show the state
 * its words name, or that differs from the live part beside it. Each test measures the live part and the sample in the
 * same window and wants them to agree.
 */

/**
 * Opens a specimen on its own page in a window of the given width and waits until its island has run, so that nothing is
 * read from an empty page.
 *
 * @param page - The browser's page.
 * @param variantId - The variant whose specimen page to open.
 * @param width - The window's width in pixels; 1280 by default.
 */
async function openSpecimen(
  page: Page,
  variantId: string,
  width = 1280,
): Promise<void> {
  await page.setViewportSize({ width, height: 900 })
  await page.goto(`/specimens/${variantId}`)
  await expect(page.locator('html')).toHaveAttribute('data-specimen-ready', '')
}

/**
 * Finds the item of a state key by the name of its state: the sample over its words.
 *
 * @param page - The specimen page.
 * @param name - The state's name, exactly as the key writes it.
 * @returns The item.
 */
function stateItem(page: Page, name: string): Locator {
  return page
    .locator('section[aria-labelledby="states-heading"] ul > li')
    .filter({
      has: page.locator('h3', { hasText: new RegExp(`^${name}$`, 'u') }),
    })
}

/**
 * Reads the words a state's sample shows, whitespace folded.
 *
 * @param page - The specimen page.
 * @param name - The state's name.
 * @returns The text of the sample alone.
 */
async function sampleText(page: Page, name: string): Promise<string> {
  const text = await stateItem(page, name)
    .locator('> div[aria-hidden="true"]')
    .innerText()
  return text.replace(/\s+/gu, ' ').trim()
}

test('the Keyframe selected sample fills the selected diamond as the live selected keyframe does, and leaves the others hollow', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'keyframe--timeline')
  const diamonds = page.locator('[data-sample="keyframe-selected"] .rotate-45')
  await page.getByRole('slider', { name: 'Keyframe 2 of 3' }).focus()

  // Act
  const sample = await diamonds.evaluateAll((boxes) =>
    boxes.map((box) => getComputedStyle(box).backgroundColor),
  )
  const live = await page
    .locator('[data-keyframe-id] span[data-selected="true"]')
    .evaluate((box) => getComputedStyle(box).backgroundColor)

  // Assert
  expect(sample).toHaveLength(3)
  expect(sample[1]).toBe(live)
  expect(sample[0]).not.toBe(live)
  expect(sample[2]).not.toBe(live)
})

test('the three-d tilt key draws the arrow of the live Face right button in every look, and the pass has no gradient', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'three-d-tilt--ferry-pass')

  // Act
  const livePath = await page
    .getByRole('button', { name: 'Face right' })
    .locator('svg path')
    .first()
    .getAttribute('d')
  const samplePaths = await page
    .locator('[data-face] svg path:first-child')
    .evaluateAll((paths) => paths.map((path) => path.getAttribute('d')))
  const cardImage = await page
    .locator('[data-tilt-card]')
    .evaluate((card) => getComputedStyle(card).backgroundImage)

  // Assert
  expect(livePath).toBe('M5 12h14')
  expect(samplePaths).toEqual(['M5 12h14', 'M5 12h14', 'M5 12h14', 'M5 12h14'])
  expect(cardImage).toBe('none')
})

test('the tilt readout keeps tabular figures, so that its width holds as the angles change', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'three-d-tilt--ferry-pass')

  // Act
  const numerals = await page
    .locator('[data-tilt-readout]')
    .evaluate((line) => getComputedStyle(line).fontVariantNumeric)

  // Assert
  expect(numerals).toContain('tabular-nums')
})

test('the Opening and Closing samples of the off canvas panel keep their arrow whole inside the half of the panel that is in the window', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'off-canvas--phone')

  // Each of the two states that move the panel
  for (const state of ['opening', 'closing']) {
    // Act
    const places = await page
      .locator(`[data-sample="${state}"]`)
      .evaluate((frame) => {
        const arrow = frame.querySelector('svg')?.getBoundingClientRect()
        const edge = frame.getBoundingClientRect().left
        return {
          left: Math.round((arrow?.left ?? Number.NaN) - edge),
          right: Math.round((arrow?.right ?? Number.NaN) - edge),
        }
      })

    // Assert
    expect(places.left).toBeGreaterThanOrEqual(0)
    expect(places.right).toBeLessThanOrEqual(28)
  }
})

test('the step samples of the onboarding welcome draw Close for now, with Back and Next together at the right end as the live card has them', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'onboarding--steps')

  // Act
  const words = await sampleText(page, 'Middle step')
  const places = await stateItem(page, 'Middle step')
    .locator('[data-sample="middle-step"] span.inline-flex')
    .evaluateAll((buttons) =>
      buttons.map((button) => ({
        name: button.textContent,
        left: Math.round(button.getBoundingClientRect().left),
        right: Math.round(button.getBoundingClientRect().right),
      })),
    )

  // Assert
  expect(words).toContain('Skip tour Close for now Back Next')
  const byName = Object.fromEntries(places.map((place) => [place.name, place]))
  expect(byName['Back']?.left).toBeGreaterThan(
    byName['Close for now']?.right ?? 0,
  )
  expect(byName['Next']?.left).toBe((byName['Back']?.right ?? 0) + 6)
})

test('the first step sample of the product tour draws the week with the chosen block, not a grey box', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'product-tour--modal-pager-tour')

  // Act
  const drawn = await stateItem(page, 'First step').evaluate((item) => ({
    columns: item.querySelectorAll('[aria-hidden="true"] .bg-white').length,
    blocks: item.querySelectorAll('[class*="bg-indigo-500"]').length,
  }))

  // Assert
  expect(drawn.blocks).toBe(1)
  expect(drawn.columns).toBeGreaterThanOrEqual(5)
})

// Each width of a phone's stage, a phone, a tablet, a small laptop and a laptop in turn
for (const width of [342, 390, 768, 1024, 1280]) {
  test(`the tour's Close button lies clear of the Start the tour button at ${String(width)}px`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'product-tour--modal-pager-tour', width)

    // Act
    const overlap = await page.evaluate(() => {
      const trigger = document
        .querySelector('#tour-trigger')
        ?.getBoundingClientRect()
      const close = document
        .querySelector('[aria-label="Close tour"]')
        ?.getBoundingClientRect()
      // A button that is not on the page has no box to overlap
      if (trigger === undefined || close === undefined) {
        return Number.NaN
      }
      return (
        Math.max(
          0,
          Math.min(trigger.right, close.right) -
            Math.max(trigger.left, close.left),
        ) *
        Math.max(
          0,
          Math.min(trigger.bottom, close.bottom) -
            Math.max(trigger.top, close.top),
        )
      )
    })

    // Assert
    expect(overlap).toBe(0)
  })
}

test('the day samples of the calendar key are 44px days and not bars as wide as the key', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'calendar--booking-month')

  // Act
  const widths: number[] = []
  // Four of the day samples: at rest, today, chosen and unavailable
  for (const name of ['Rest', 'Today', 'Chosen', 'Unavailable']) {
    const box = await stateItem(page, name)
      .locator('> div[aria-hidden="true"] > span')
      .first()
      .boundingBox()
    widths.push(Math.round(box?.width ?? 0))
  }

  // Assert
  expect(widths).toEqual([44, 44, 44, 44])
})

test('the inspector key names no check box in its lead, and its panel samples draw the actions, the list of selected packs and the question their words name', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'bulk-action-bar--inspector')

  // Act
  const lead = await page
    .locator('section[aria-labelledby="states-heading"] > p')
    .innerText()
  const one = await sampleText(page, 'Panel with one pack')
  const several = await sampleText(page, 'Panel with several')
  const crosses = await stateItem(page, 'Panel with several')
    .locator('ul li')
    .count()
  const asks = await sampleText(page, 'Delete asks again')

  // Assert
  expect(lead).toBe(
    'Every state of the list and its panel, held still and named. Use the list above to see each one as it happens.',
  )
  expect(one).toBe(
    'Oak timeline Alder shelf · Linked Copy to… Delete 1 pack Clear Esc',
  )
  expect(several).toContain('Copy to…')
  expect(crosses).toBe(4)
  expect(asks).toContain('Cancel')
  expect(asks).toContain('Delete 4')
})

test('the presets key draws Dusk with the live Dusk picture, a tile layout that repeats, and no well this variant lacks', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'image-well--presets')

  // Act
  const liveDusk = await page
    .locator('[aria-label="Looks"] > *')
    .first()
    .locator('span')
    .first()
    .evaluate((thumb) => getComputedStyle(thumb).backgroundImage)
  const sampleDusk = await stateItem(page, 'Preset at rest')
    .locator('> div[aria-hidden="true"] span')
    .first()
    .evaluate((thumb) => getComputedStyle(thumb).backgroundImage)
  const tile = await stateItem(page, 'Layout Tile')
    .locator('> div[aria-hidden="true"] > div')
    .evaluate((swatch) => ({
      repeat: getComputedStyle(swatch).backgroundRepeat,
      size: getComputedStyle(swatch).backgroundSize,
    }))
  const chips = await stateItem(page, 'Well with a picture')
    .locator('> div[aria-hidden="true"]')
    .innerText()

  // Assert
  expect(sampleDusk).toBe(liveDusk)
  expect(tile).toEqual({ repeat: 'repeat', size: '25px auto' })
  expect(chips.trim()).toBe('Dunes')
  await expect(page.getByRole('heading', { name: 'Customise' })).toBeVisible()
})

/** What the key of an image-well variant draws for "Well with a picture" and "Layout Tile". */
interface WellKeyRead {
  /** The size of the sample's well, in pixels. */
  readonly well: readonly [number, number]
  /** The width of the sample, in pixels: a well as wide as the page's holds all of it. */
  readonly sampleWidth: number
  /** The words inside the well: a chip with the picture's name, none in a thumbnail. */
  readonly wordsInWell: string
  /** All the words of the sample. */
  readonly words: string
  /** How the Tile layout sample repeats its picture. */
  readonly tile: { readonly repeat: string; readonly size: string }
}

/**
 * Reads what the key of an image-well page draws for its well with a picture and for the Tile layout.
 *
 * @param page - The page of one of the five image-well variants, or a page built like one.
 * @returns The size of the sample's well, the words in it and beside it, and the repeat of the Tile sample.
 */
async function readWellKey(page: Page): Promise<WellKeyRead> {
  const sample = stateItem(page, 'Well with a picture').locator(
    '> div[aria-hidden="true"]',
  )
  const well = sample.locator('div.relative').first()
  const box = await well.boundingBox()
  const sampleBox = await sample.boundingBox()
  const tile = await stateItem(page, 'Layout Tile')
    .locator('> div[aria-hidden="true"] > div')
    .evaluate((swatch) => ({
      repeat: getComputedStyle(swatch).backgroundRepeat,
      size: getComputedStyle(swatch).backgroundSize,
    }))
  return {
    well: [Math.round(box?.width ?? 0), Math.round(box?.height ?? 0)],
    sampleWidth: Math.round(sampleBox?.width ?? 0),
    wordsInWell: (await well.innerText()).trim(),
    words: await sampleText(page, 'Well with a picture'),
    tile,
  }
}

/**
 * Names what a thumbnail variant's key gets wrong: its well is 96 by 64px and holds no words, since the name stands beside it.
 *
 * @param read - What the key draws.
 * @returns One line for each fault.
 */
function thumbnailFaultsOf(read: WellKeyRead): string[] {
  const faults: string[] = []
  // The thumbnail's own size
  if (read.well[0] !== 96 || read.well[1] !== 64) {
    faults.push(`the well is ${read.well.join(' by ')}px, not 96 by 64`)
  }
  // No chip in a thumbnail: its name stands beside it
  if (read.wordsInWell !== '') {
    faults.push(`the thumbnail holds "${read.wordsInWell}"`)
  }
  return faults
}

/**
 * Names what a whole-row variant's key gets wrong: its well is as wide as its sample and 80px tall, with the chip in it.
 *
 * @param read - What the key draws.
 * @returns One line for each fault.
 */
function rowFaultsOf(read: WellKeyRead): string[] {
  const faults: string[] = []
  // The row's well is as wide as its sample
  if (read.well[0] !== read.sampleWidth || read.well[1] !== 80) {
    faults.push(
      `the well is ${read.well.join(' by ')}px, not the sample's width by 80`,
    )
  }
  // The chip with the picture's name stands in a row's well
  if (read.wordsInWell !== 'Dunes') {
    faults.push(`the well holds "${read.wordsInWell}", not the chip "Dunes"`)
  }
  return faults
}

/**
 * Names what a key draws that is not the well of its variant: a variant with a thumbnail has a 96 by 64px well with its
 * name beside it and no chip; a variant with a whole-row well has a well as wide as its sample, 80px tall, with the
 * chip in it.
 *
 * @param read - What the key draws.
 * @param kind - The variant's well: `thumbnail` (compact, preview, presets) or `row` (gallery, quick change).
 * @returns One line for each fault; none when the key draws the variant's own part.
 */
function wellKeyFaultsOf(
  read: WellKeyRead,
  kind: 'thumbnail' | 'row',
): string[] {
  const faults =
    kind === 'thumbnail' ? thumbnailFaultsOf(read) : rowFaultsOf(read)
  // The picture's name is in the sample, in the well or beside it
  if (read.words !== 'Dunes') {
    faults.push(`the sample says "${read.words}", not "Dunes"`)
  }
  // The Tile layout repeats its picture at the live tile's share of the window
  if (read.tile.repeat !== 'repeat' || read.tile.size !== '25px auto') {
    faults.push(`the Tile layout is ${read.tile.repeat} at ${read.tile.size}`)
  }
  return faults
}

// Each of the five image-well variants, with the kind of well it has
for (const { variant, kind } of [
  { variant: 'image-well--compact', kind: 'thumbnail' },
  { variant: 'image-well--preview', kind: 'thumbnail' },
  { variant: 'image-well--presets', kind: 'thumbnail' },
  { variant: 'image-well--gallery', kind: 'row' },
  { variant: 'image-well--quick-change', kind: 'row' },
] as const) {
  test(`the key of ${variant} draws the well of this variant (${kind}) and a Tile layout that repeats its picture`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, variant)

    // Act
    const faults = wellKeyFaultsOf(await readWellKey(page), kind)

    // Assert
    expect(faults).toEqual([])
  })
}

test('the well key read names a wide well with a chip in a variant that has a thumbnail, and a thumbnail in a variant that has a whole row', async ({
  page,
}) => {
  // Arrange
  const keyOf = (wellStyle: string, inside: string, beside: string): string =>
    `<!doctype html><body style="margin: 0"><section aria-labelledby="states-heading"><h2 id="states-heading">States</h2><ul style="width: 300px"><li><h3>Well with a picture</h3><div aria-hidden="true"><div class="relative" style="${wellStyle}">${inside}</div>${beside}</div></li><li><h3>Layout Tile</h3><div aria-hidden="true"><div style="background-repeat: repeat; background-size: 25px auto; width: 40px; height: 40px"></div></div></li></ul></section></body>`
  const wideWithChip = keyOf('width: 300px; height: 80px', 'Dunes', '')
  const thumbnail = keyOf('width: 96px; height: 64px', '', '<span>Dunes</span>')

  // Act
  await page.setContent(wideWithChip)
  const wideRead = await readWellKey(page)
  await page.setContent(thumbnail)
  const thumbnailRead = await readWellKey(page)

  // Assert
  expect(wellKeyFaultsOf(wideRead, 'thumbnail')).toEqual([
    'the well is 300 by 80px, not 96 by 64',
    'the thumbnail holds "Dunes"',
  ])
  expect(wellKeyFaultsOf(wideRead, 'row')).toEqual([])
  expect(wellKeyFaultsOf(thumbnailRead, 'row')).toEqual([
    "the well is 96 by 64px, not the sample's width by 80",
    'the well holds "", not the chip "Dunes"',
  ])
  expect(wellKeyFaultsOf(thumbnailRead, 'thumbnail')).toEqual([])
})

test('the autoplay key draws the clip and the control of each state, with the poster words the live clip says, and no message over the clip whose sound was refused (#993)', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'autoplay--hero-loop')

  // Act
  const playing = await sampleText(page, 'Playing')
  const paused = await sampleText(page, 'Paused')
  const blocked = await sampleText(page, 'Blocked')
  const held = await sampleText(page, 'Held')

  // Assert
  expect(playing).toContain('Pause the loop')
  expect(playing).not.toContain('Waiting')
  expect(paused).toContain('Paused. Play the loop')
  expect(blocked).toContain('Play the loop')
  expect(blocked).toContain('play() rejected')
  expect(blocked).not.toContain('Waiting')
  expect(blocked).not.toContain('refused')
  expect(held).toContain('Waiting: reduced motion is on. Play the loop')
})

test('the busy state key draws its rows in the face of the live rows, and the stuck sample draws the failure row', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'busy-state--results')
  await page.getByRole('button', { name: 'Load results' }).click()
  await expect(
    page
      .getByRole('list', { name: 'Search results' })
      .getByRole('listitem')
      .first(),
  ).toBeVisible()

  // Act
  const liveFace = await page
    .getByRole('list', { name: 'Search results' })
    .getByRole('listitem')
    .first()
    .evaluate((row) => getComputedStyle(row).fontFamily)
  const sampleFace = await stateItem(page, 'Done')
    .locator('> div[aria-hidden="true"] p')
    .first()
    .evaluate((row) => getComputedStyle(row).fontFamily)
  const stuck = await sampleText(page, 'Stuck busy')

  // Assert
  expect(liveFace).toContain('Albert Sans')
  expect(sampleFace).toBe(liveFace)
  expect(stuck).toContain('Could not load the rest of the results.')
})

test('the combo button focus sample puts the ring on one half, as the live control does', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'combo-button--option-with-consequence')

  // Act
  const rings = await stateItem(page, 'Focus')
    .locator('> div[aria-hidden="true"] > div > span')
    .evaluateAll((halves) =>
      halves.map((half) => getComputedStyle(half).outlineStyle),
    )

  // Assert
  expect(rings).toEqual(['solid', 'none'])
})

test('the one question key draws the OK button, the Sending button and Answer again as buttons would be drawn', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'one-thing-per-page--full-screen-question')

  // Act
  const rest = await sampleText(page, 'Question at rest')
  const sending = await sampleText(page, 'Sending the last answer')
  const done = await sampleText(page, 'Done')
  const againEdge = await stateItem(page, 'Done')
    .locator('> div[aria-hidden="true"] span')
    .last()
    .evaluate((button) => getComputedStyle(button).borderTopWidth)

  // Assert
  expect(rest).toBe('What should we call you? Your first name OK')
  expect(sending).toContain('Sending')
  expect(done).toBe('You are on the list Answer again')
  expect(againEdge).toBe('1px')
})

test('a filter chosen after the feed failed to load leaves the status line on the failure the error box shows', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'activity-feed--workspace')
  await page
    .getByRole('button', { name: 'Make the next load fail', exact: true })
    .click()
  await page.getByRole('button', { name: 'Reload feed', exact: true }).click()
  await expect(page.getByText('The feed could not be loaded')).toBeVisible()

  // Act
  await page.getByRole('button', { name: 'Mentions', exact: true }).click()

  // Assert
  await expect(page.getByRole('status')).toHaveText(
    'Could not load the feed. Press Try again to ask once more.',
  )
  await expect(page.getByText('The feed could not be loaded')).toBeVisible()
})

// Each width of a phone's stage, a phone, a tablet and a laptop in turn
for (const width of [342, 390, 768, 1280]) {
  test(`the Unread sample of the activity feed holds its facts on one line at ${String(width)}px`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'activity-feed--workspace', width)

    // Act
    const lines = await page
      .locator('[data-sample="unread"] > span:first-child > span')
      .evaluateAll((spans) =>
        spans.map((span) => {
          const range = document.createRange()
          range.selectNodeContents(span)
          const tops = [...range.getClientRects()].map((rect) =>
            Math.round(rect.top),
          )
          return new Set(tops).size
        }),
      )

    // Assert
    expect(lines).toEqual([1, 1])
  })
}

test('the applied filters key draws Clear all under the chips, the words of an empty row and a count that holds tabular figures', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'applied-filters--catalogue')

  // Act
  const applied = await sampleText(page, 'Filters applied')
  const none = await sampleText(page, 'No filters')
  const numerals = await page
    .getByText('Showing 12 of 12 items', { exact: true })
    .evaluate((count) => getComputedStyle(count).fontVariantNumeric)

  // Assert
  expect(applied).toContain('Lamps × White × Clear all')
  expect(none).toContain('No filters applied.')
  expect(numerals).toContain('tabular-nums')
})

test('the picker footer key draws the manager with its field and buttons, the rename row with five colours, and the delete question with Cancel and Delete', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'combobox--picker-footer')

  // Act
  const manager = await sampleText(page, 'Manager open')
  const rename = await sampleText(page, 'Row being renamed')
  const colours = await stateItem(page, 'Row being renamed')
    .locator('.size-6')
    .count()
  const asks = await sampleText(page, 'Delete asks first')

  // Assert
  expect(manager).toContain('Manage categories New category Add')
  expect(manager).toContain('General 7 entries Rename')
  expect(manager).toContain('Studio 3 entries Rename Delete')
  expect(manager).toContain('Done')
  expect(rename).toBe('Studio Save Cancel')
  expect(colours).toBe(5)
  expect(asks).toContain('Cancel Delete Studio')
})

test('the launcher banner has no gradient, no circles and no eyebrow chip', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'dashboard--launcher-home')

  // Act
  const banner = page.locator('section[aria-labelledby="launcher-banner"]')
  const image = await banner.evaluate(
    (section) => getComputedStyle(section).backgroundImage,
  )
  const chips = await banner.locator('p.rounded-full').count()

  // Assert
  expect(image).toBe('none')
  expect(chips).toBe(0)
})

test('the held copies of the buy button are inert buttons in the face of the live button, the select is 44px tall and the buy button holds one line', async ({
  page,
}) => {
  // Arrange
  await openSpecimen(page, 'anti-design--page')

  // Act
  const face = await page.evaluate(() => {
    const live = document.querySelector('.ad-stage button:not(.fake)')
    const held = [...document.querySelectorAll('.ad-stage button.fake')]
    return {
      liveFace: live === null ? '' : getComputedStyle(live).fontFamily,
      heldFaces: held.map((copy) => getComputedStyle(copy).fontFamily),
      heldInert: held.map((copy) => copy.hasAttribute('inert')),
      restInert: document.querySelector('.ad-stage')?.hasAttribute('inert'),
    }
  })
  const select = await page.locator('#ad-fmt').boundingBox()

  // Assert
  expect(face.heldFaces).toEqual([face.liveFace, face.liveFace, face.liveFace])
  expect(face.heldInert).toEqual([true, true, true])
  expect(face.restInert).toBe(true)
  expect(Math.round(select?.height ?? 0)).toBe(44)
})

// Each width of a phone's stage and a phone in turn
for (const width of [342, 390]) {
  test(`BUY THE TAPE stands on one line at ${String(width)}px`, async ({
    page,
  }) => {
    // Arrange
    await openSpecimen(page, 'anti-design--page', width)

    // Act
    const button = await page.locator('.ad-big').boundingBox()

    // Assert
    expect(Math.round(button?.height ?? 0)).toBe(64)
  })
}
