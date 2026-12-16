import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { AREA_IDS, AREA_LABELS } from '../../lib/schemas.ts'

import { entryStates } from './content-state.ts'
import { hitAreaOf, measureHitAreas } from './hit-area.ts'
import {
  holdThePageClock,
  pageHasAnswered,
  turnThePageClock,
} from './page-clock.ts'
import { contrastOutside } from './page-contrast.ts'
import { colourAt, paintedPictureOf } from './painted-picture.ts'
import { searchIsBuilt } from './search-index.ts'
import { pressTab } from './tab-key.ts'

/** How long the field rests before the dialog answers a typed query: `SETTLE_MS` of the dialog (the Blume patch's `Search.astro`). */
const FIELD_REST_MS = 150

/** The time between two keys of a reader who types a description: a key every 40 ms. */
const KEY_GAP_MS = 40

/** The description that the typing test types key by key, whose last word the answer marks. */
const QUESTION_TYPED = 'the little red dot with a number on an icon'

/** A query that no page of the site matches: it has no word the index knows. */
const MISS_QUERY = 'zxqvj kwpf'

/** A question typed as a sentence, with little words, a plural-free list of the words that matter, and a word still being typed. */
const LONG_QUESTION = 'little dot on an icon showing a number'

/**
 * The words of {@link LONG_QUESTION} that the index keeps, with "show" for "showing" (a verb form is marked in the
 * other forms of its verb, "shows"); a mark begins one of them, and none begins a little word.
 */
const QUESTION_WORDS = ['little', 'dot', 'on', 'icon', 'show', 'number']

/** The addresses of the areas with an entry, in the Atlas's order of their folders' names, as the build links them. */
const LIVE_AREA_ADDRESSES = [
  ...new Set(entryStates().map(({ area }) => `/atlas/${area}`)),
].toSorted()

/**
 * Notes, in the press's own task, where the shade and the give of a press on an element are going: the last value of
 * the `filter` of the element and of the `scale` of what is on it among the transitions that the press starts.
 *
 * A transition of the press lasts 150 ms and leaves the page's animations once it ends, and WebKit on a Mac ends a held
 * press's `:active` some 200 ms in, so a read made once the press has come back finds nothing when a loaded machine is
 * slower than that. In the `mousedown` itself the three engines already match `:active`, and asking for the animations
 * there starts the transitions, so the note does not wait on the machine (measured in Chromium, Firefox and WebKit).
 *
 * @param element - The element that the test presses next.
 *
 * @example
 * ```ts
 * await notePressTargetsOf(row)
 * await page.mouse.down()
 * await notedPressTargets(page) // => { shade: 'brightness(0.82)', give: '0.96' }
 * ```
 */
async function notePressTargetsOf(element: Locator): Promise<void> {
  await element.evaluate((pressed) => {
    pressed.addEventListener(
      'mousedown',
      () => {
        const keyframes = pressed
          .getAnimations({ subtree: true })
          .flatMap((run) =>
            run.effect instanceof KeyframeEffect
              ? run.effect.getKeyframes()
              : [],
          )
        const last = (property: string): string | undefined =>
          keyframes
            .map((keyframe) => keyframe[property])
            .filter((value): value is string => typeof value === 'string')
            .at(-1)
        Reflect.set(window, 'notedPressTargets', {
          shade: last('filter'),
          give: last('scale'),
        })
      },
      { capture: true, once: true },
    )
  })
}

/**
 * Reads what {@link notePressTargetsOf} noted at the press.
 *
 * @param page - The page whose element was pressed.
 * @returns The target of the shade and of the give, `undefined` for one that no transition ran to; `undefined` whole
 *   before the press.
 */
async function notedPressTargets(page: Page): Promise<unknown> {
  return page.evaluate((): unknown => Reflect.get(window, 'notedPressTargets'))
}

/** The three descriptions the dialog offers before a word is typed (`SEARCH_EXAMPLES` of components/search-dialog.ts). */
const EXAMPLES = [
  'a panel that slides in from the edge of the screen',
  'a short message that pops up in a corner and goes away by itself',
  'the trail of links at the top that shows the pages above this one',
]

/** What the dialog says while the search's client and index are on their way. */
const LOADING_WORDS =
  'Loading the search… On a slow connection this can take some seconds.'

/** The names of the areas that hold no entry yet, in the Atlas's order: the miss state names them in one sentence. */
const AREAS_NOT_OPEN = AREA_IDS.filter(
  (area) => !LIVE_AREA_ADDRESSES.includes(`/atlas/${area}`),
).map((area) => AREA_LABELS[area])

/** What a mouse's pointer needs each way, in CSS px (`--hit-mouse` in theme.css; DESIGN.md, "Hit areas"). */
const MOUSE_TARGET_PX = 40

/** The windows a mouse can open the dialog in: a tablet's width, a laptop, and a laptop's short window. */
const MOUSE_WINDOWS = [
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
  { width: 1280, height: 600 },
]

/**
 * Measures how far a box stands inside a window.
 *
 * @param box - The box a locator reports, `null` when the element is not drawn.
 * @param screen - The window's size.
 * @returns The box's height, and the room between each of its edges and the window's: negative where the box leaves it.
 * @throws When the element has no box, which means the dialog is not open.
 */
function roomInside(
  box: { x: number; y: number; width: number; height: number } | null,
  screen: { width: number; height: number },
): {
  height: number
  left: number
  top: number
  right: number
  bottom: number
} {
  // A dialog that is not open has no box to measure
  if (box === null) {
    throw new Error('the dialog has no box')
  }
  return {
    height: box.height,
    left: box.x,
    top: box.y,
    right: screen.width - (box.x + box.width),
    bottom: screen.height - (box.y + box.height),
  }
}

/**
 * Reads the dialog's row of filter chips as a reader sees it: whether its chips stand on one line, whether a chip lies
 * past the row's end (under its fade or beyond it), and whether the last chip ends clear of the fade, which is the row's
 * last item and stands after the last chip once the row is at its end.
 *
 * @param row - The row of filter chips.
 * @returns The row's chips' heights and lines, whether more lies beyond its end, and whether the last chip is clear of
 * the fade.
 */
function chipRowOf(row: Element): {
  heights: number[]
  lines: number
  hasMoreBeyond: boolean
  isLastChipClearOfTheFade: boolean
} {
  const chips = [...row.querySelectorAll('button')]
  const box = row.getBoundingClientRect()
  const style = getComputedStyle(row)
  // The fade stands at the end of the row's content, inside its border and padding, once the row is at its end
  const end =
    box.right -
    Number.parseFloat(style.borderRightWidth) -
    Number.parseFloat(style.paddingRight)
  const fadeStart =
    end - Number.parseFloat(getComputedStyle(row, '::after').width)
  const last = chips.at(-1)?.getBoundingClientRect()
  return {
    heights: [
      ...new Set(chips.map((chip) => chip.getBoundingClientRect().height)),
    ],
    lines: new Set(
      chips.map((chip) => Math.round(chip.getBoundingClientRect().top)),
    ).size,
    hasMoreBeyond: chips.some(
      (chip) => chip.getBoundingClientRect().right > fadeStart + 0.5,
    ),
    isLastChipClearOfTheFade:
      last !== undefined && last.right <= fadeStart + 0.5,
  }
}

/**
 * Reads the start of the dialog's row of filter chips as a reader sees it: how strongly its fade is drawn, and whether a
 * chip stands past the row's start edge, cut by it. Runs in the page.
 *
 * @param row - The row of filter chips.
 * @returns The start fade's opacity and whether the start edge cuts a chip.
 */
function startOfChipRow(row: Element): {
  fadeOpacity: string
  isAChipCutAtTheStart: boolean
} {
  const start = row.getBoundingClientRect().left + row.clientLeft
  return {
    fadeOpacity: getComputedStyle(row, '::before').opacity,
    isAChipCutAtTheStart: [...row.querySelectorAll('button')].some(
      (chip) => chip.getBoundingClientRect().left < start - 0.5,
    ),
  }
}

// The meaning layer arrives some moments after the dialog first opens and puts the list on screen in another order, in
// one step. The tests below read, measure and press the rows of the answer they have just seen, and a list replaced
// in the middle of a measure is no fault of the dialog, so the file is held back from all of them. The dialog with the
// layer, its late arrival included, is held by `search-meaning.spec.ts`, which waits for the file.
test.beforeEach(async ({ page }) => {
  await page.route('**/search-meaning.bin.gz', async (route) => route.abort())
})

test.describe('with a mouse and a keyboard', { tag: '@desktop' }, () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('the dialog names itself after the site, asks for a name or a description, and lists the areas with an entry before a word is typed', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')

    // Act
    await page
      .locator('[data-blume-header]')
      .getByRole('button', { name: 'Search' })
      .click()
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Assert
    await expect(dialog.getByRole('combobox')).toHaveAttribute(
      'placeholder',
      'Search or describe a UI',
    )
    await expect(
      dialog.locator('[data-blume-search-results]').getByText('Browse by area'),
    ).toBeVisible()
    const rows = dialog.getByRole('option')
    await expect(rows).toHaveCount(EXAMPLES.length + LIVE_AREA_ADDRESSES.length)
    const addresses = await dialog
      .locator('a[role="option"]')
      .evaluateAll((links) =>
        links.map(
          (link) =>
            new URL(link.getAttribute('href') ?? '', 'http://x').pathname,
        ),
      )
    expect(addresses.toSorted()).toEqual(LIVE_AREA_ADDRESSES)
  })

  test('a search that finds nothing echoes the query, says what to try, and links each area with an entry, by a press of the mouse', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page
      .locator('[data-blume-header]')
      .getByRole('button', { name: 'Search' })
      .click()
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    await dialog.getByRole('combobox').fill(MISS_QUERY)

    // Assert
    const miss = dialog.locator('[data-blume-search-miss]')
    await expect(miss).toBeVisible()
    await expect(miss.getByText('0 results for')).toHaveText(
      '0 results for "zxqvj kwpf"',
    )
    await expect(
      miss.getByText(
        'Nothing in the Atlas is described with these words yet. Try other words, or browse instead.',
      ),
    ).toBeVisible()
    await expect(miss.getByText('Browse by area')).toBeVisible()
    const links = miss.getByRole('link')
    await expect(links).toHaveCount(LIVE_AREA_ADDRESSES.length)
    const addresses = await links.evaluateAll((anchors) =>
      anchors.map((anchor) => anchor.getAttribute('href')),
    )
    expect(addresses.toSorted()).toEqual(LIVE_AREA_ADDRESSES)
    // The results the miss replaces are not on the screen
    await expect(dialog.locator('[data-blume-search-grid]')).toBeHidden()
    await expect(dialog.getByRole('option')).toHaveCount(0)

    // Act
    await miss.getByRole('link', { name: /^Components/u }).click()

    // Assert
    await expect(page).toHaveURL(/\/atlas\/components$/u)
    await expect(dialog).toBeHidden()
  })

  test('a search that finds nothing offers its areas to the keyboard: Tab from the field reaches the first area, and Enter opens it', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    await dialog.getByRole('combobox').fill(MISS_QUERY)
    const firstArea = dialog
      .locator('[data-blume-search-miss]')
      .getByRole('link')
      .first()
    await expect(firstArea).toBeVisible()

    // Act
    await pressTab(page)

    // Assert
    await expect(firstArea).toBeFocused()

    // Act
    await page.keyboard.press('Enter')

    // Assert
    await expect(page).toHaveURL(/\/atlas\/[a-z-]+$/u)
  })

  test('before a word is typed the dialog offers three example descriptions, and a press on one asks it and lists its entry first', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    const results = dialog.locator('[data-blume-search-results]')
    await expect(results.getByText('Try a description')).toBeVisible()
    // The examples are the rows that are buttons: the areas under them are links
    const examples = results.locator('button[role="option"]')
    await expect(examples).toHaveText([
      '"a panel that slides in from the edge of the screen"',
      '"a short message that pops up in a corner and goes away by itself"',
      '"the trail of links at the top that shows the pages above this one"',
    ])

    // Act
    await examples.first().click()

    // Assert
    await expect(dialog.getByRole('combobox')).toHaveValue(
      'a panel that slides in from the edge of the screen',
    )
    await expect(dialog.getByRole('combobox')).toBeFocused()
    await expect(dialog.getByRole('option').first()).toHaveText(/^\s*Drawer\s/u)
  })

  test('each example description puts its entry first: Drawer, Toast and Breadcrumbs', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    const field = dialog.getByRole('combobox')
    const firstTitle = dialog
      .getByRole('option')
      .first()
      .locator('span.block')
      .first()

    // Act
    await field.fill('a panel that slides in from the edge of the screen')

    // Assert
    await expect(firstTitle).toHaveText('Drawer')

    // Act
    await field.fill(
      'a short message that pops up in a corner and goes away by itself',
    )

    // Assert
    await expect(firstTitle).toHaveText('Toast')

    // Act
    await field.fill(
      'the trail of links at the top that shows the pages above this one',
    )

    // Assert
    await expect(firstTitle).toHaveText('Breadcrumbs')
  })

  test('every list of results ends with a link to browse the areas of the Atlas, after a word and after a long question', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // A word and a long question: each list ends with the link
    for (const query of ['drawer', LONG_QUESTION]) {
      // Act
      await dialog.getByRole('combobox').fill(query)
      await answerOfTheWordsTyped(dialog)

      // Assert
      const last = dialog.getByRole('option').last()
      await expect(last).toHaveText('Browse the areas of the Atlas')
      await expect(last).toHaveAttribute('href', '/atlas')
      await expect(last).toHaveAttribute('data-blume-search-browse', '')
      await expect(dialog.getByRole('option').first()).not.toHaveText(
        'Browse the areas of the Atlas',
      )
    }

    // Act
    await dialog.getByRole('option').last().click()

    // Assert
    await expect(page).toHaveURL(/\/atlas$/u)
  })

  // A card: protects = a press that comes down while the meaning layer answers the list again keeps the row it came down
  // on, so that its release opens it (#853: in Firefox the list was replaced between the press and its release, and the
  // browse link took the reader nowhere); fails_when = the refine replaces the rows after a press; no_claim = the order
  // the refine gives a list nobody has moved in, which the ranking's own tests read.
  test('a press that comes down while the meaning layer answers the list again keeps its row, so that the row opens', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    await dialog.getByRole('combobox').fill(LONG_QUESTION)
    const browse = dialog.getByRole('option').last()
    await expect(browse).toHaveText('Browse the areas of the Atlas')

    // Act
    // The order of run 48918687329, forced: the refine starts as the layer's arrival starts it, the press comes down on
    // the row, and the refine's answer comes in after it. The refine's own promise says when it has answered.
    const isRowKept = await browse.evaluate(async (row) => {
      const dialogHost = row.closest('blume-search')
      const refineList: unknown =
        dialogHost === null ? undefined : Reflect.get(dialogHost, 'search')
      // The dialog answers a refine through its own search
      if (typeof refineList !== 'function') {
        throw new Error('The search dialog has no search to refine its list')
      }
      const refine: unknown = Reflect.apply(refineList, dialogHost, [true])
      row.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      await refine
      return row.isConnected
    })
    await browse.click()

    // Assert
    expect(isRowKept).toBe(true)
    await expect(page).toHaveURL(/\/atlas$/u)
  })

  test('the arrows reach the closing link like any row, and while it is the current row the preview says where it leads', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    await dialog.getByRole('combobox').fill('drawer')
    await expect(dialog.getByRole('option').first()).toHaveText(/^\s*Drawer\s/u)
    const rows = await dialog.getByRole('option').count()
    const preview = dialog.locator('[data-blume-search-preview]')
    const listWidth = await dialog
      .locator('[data-blume-search-results]')
      .evaluate((list) => list.getBoundingClientRect().width)

    // Act
    // Down every row to the last one, the closing link
    for (let press = 1; press < rows; press += 1) {
      await page.keyboard.press('ArrowDown')
    }

    // Assert
    const last = dialog.getByRole('option').last()
    await expect(last).toHaveAttribute('aria-selected', 'true')
    await expect(last).toHaveText('Browse the areas of the Atlas')
    await expect(preview).toContainText(
      'The Atlas lists its areas, each with the entries it holds.',
    )
    expect(
      await dialog
        .locator('[data-blume-search-results]')
        .evaluate((list) => list.getBoundingClientRect().width),
    ).toBe(listWidth)

    // Act
    await page.keyboard.press('Enter')

    // Assert
    await expect(page).toHaveURL(/\/atlas$/u)
  })

  test('Enter on a row the Tab key reached opens that row, though the arrows chose another after it', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    await dialog.getByRole('combobox').fill('drawer')
    const first = dialog.getByRole('option').first()
    await expect(first).toHaveText(/^\s*Drawer\s/u)
    // One Tab from the field reaches the first row in every engine: the list's box is no stop of its own (#843)
    await pressTab(page)
    await expect(first).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(dialog.getByRole('option').nth(1)).toHaveAttribute(
      'aria-selected',
      'true',
    )

    // Act
    await page.keyboard.press('Enter')

    // Assert
    await expect(page).toHaveURL(/\/atlas\/components\/drawer$/u)
  })

  test('a search that finds nothing names in one sentence the areas that are not open yet, in words and not as links, and never a section the top bar links, as Systems (#807)', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    const topBar = page.locator('[data-blume-header]')
    const sectionsOfTheTopBar = (
      await topBar.getByRole('link').allInnerTexts()
    ).map((text) => text.trim())
    // An area with no entry whose name the top bar links as a live section (Systems, at /systems) is open
    const closed = AREAS_NOT_OPEN.filter(
      (name) => !sectionsOfTheTopBar.includes(name),
    )
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    await dialog.getByRole('combobox').fill(MISS_QUERY)

    // Assert
    const miss = dialog.locator('[data-blume-search-miss]')
    await expect(miss.getByText('0 results for')).toBeVisible()
    expect(sectionsOfTheTopBar).toContain('Systems')
    await expect(miss).not.toContainText('Systems')
    const sentence = miss.getByText(/not open yet\.$/u)
    // With every area open there is nothing to name
    if (closed.length === 0) {
      await expect(sentence).toHaveCount(0)
      return
    }
    await expect(sentence).toBeVisible()
    // Each area not open yet is named, and never linked
    for (const name of closed) {
      await expect(sentence).toContainText(name)
      await expect(miss.getByRole('link', { name })).toHaveCount(0)
    }
  })

  test('a misspelled name finds nothing, and the miss state offers "Did you mean" with the name, which a press asks', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    const field = dialog.getByRole('combobox')

    // Act
    await field.fill('accordian')

    // Assert
    const miss = dialog.locator('[data-blume-search-miss]')
    await expect(miss.getByText('0 results for')).toHaveText(
      '0 results for "accordian"',
    )
    const offer = miss.getByRole('button', {
      name: 'Did you mean "accordion"?',
    })
    await expect(offer).toBeVisible()

    // Act
    await offer.click()

    // Assert
    await expect(field).toHaveValue('accordion')
    await expect(field).toBeFocused()
    await expect(dialog.getByRole('option').first()).toHaveText(
      /^\s*Accordion\s/u,
    )
  })

  test('"modle", the misspelling of Modal that #532 listed, is offered "modal", and the press lists Modal first (#808, pr743-vl-101)', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    const field = dialog.getByRole('combobox')

    // Act
    await field.fill('modle')
    await dialog
      .locator('[data-blume-search-miss]')
      .getByRole('button', { name: 'Did you mean "modal"?' })
      .click()

    // Assert
    await expect(field).toHaveValue('modal')
    await expect(dialog.getByRole('option').first()).toHaveText(/^\s*Modal\s/u)
  })

  test('every result that a filter chip counts is a row of the list, which the arrow keys reach to its last and Enter opens, for "All" and for an area (#807, pr743-mi-102, pr743-vl-103)', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    const chips = dialog.locator('[data-blume-search-filters]')
    const results = dialog.getByRole('group', { name: 'Results' })
    const rows = results.locator(
      'a[role="option"]:not([data-blume-search-browse])',
    )
    await dialog.getByRole('combobox').fill('button')
    const all = chips.getByRole('button', { name: /^All \d+$/u })
    await expect(all).toBeVisible()
    const allCount = Number((await all.innerText()).replace(/\D/gu, ''))

    // Act
    const rowsOfAll = await rows.count()
    const components = chips.getByRole('button', { name: /^Components \d+$/u })
    const componentsCount = Number(
      (await components.innerText()).replace(/\D/gu, ''),
    )
    await components.click()
    await expect(components).toHaveAttribute('aria-pressed', 'true')
    await expect(rows).toHaveCount(componentsCount)
    await dialog.getByRole('combobox').focus()
    // Down from the first row to the last that the chip counts, past the twelfth
    for (let press = 0; press < componentsCount - 1; press += 1) {
      await page.keyboard.press('ArrowDown')
    }
    const last = rows.last()
    const lastAddress = await last.getAttribute('href')

    // Assert
    expect(allCount).toBeGreaterThan(12)
    expect(rowsOfAll).toBe(allCount)
    expect(componentsCount).toBeGreaterThan(12)
    await expect(last).toHaveAttribute('aria-selected', 'true')
    await expect(last).toBeInViewport()

    // Act
    await page.keyboard.press('Enter')

    // Assert
    await expect(page).toHaveURL(new RegExp(`${lastAddress ?? ''}$`, 'u'))
  })

  test('the list is one Tab stop, its current row: one Tab from the field reaches it in every engine, Firefox too, where the box that scrolls was a stop of its own, the next goes on to the chips past every other of the 48 rows, and Shift+Tab comes back to it (#807, #843: pr824-mi-101, pr824-vl-101, pr824-dr-101)', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    await dialog.getByRole('combobox').fill('button')
    const firstChip = dialog
      .locator('[data-blume-search-filters]')
      .getByRole('button')
      .first()
    await expect(firstChip).toHaveText(/^All \d+$/u)
    const current = dialog.locator('[role="option"][aria-selected="true"]')

    // Act
    await pressTab(page)

    // Assert
    await expect(current).toBeFocused()

    // Act
    await pressTab(page)

    // Assert
    await expect(firstChip).toBeFocused()

    // Act
    await pressTab(page, 'back')

    // Assert
    await expect(current).toBeFocused()
  })

  test("no row of the results shows an address of the site as its line: a decision is listed by its own words, and the variants' index by a variant's name (#808, pr747-mi-101)", async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    const rows = dialog.locator('[data-blume-search-results] a[role="option"]')

    // Act
    await dialog.getByRole('combobox').fill('accordion')
    await expect(rows.first()).toHaveText(/^\s*Accordion\s/u)
    const lines = await rows.allInnerTexts()
    const decision = rows.filter({
      hasText: 'A long article: contents beside it, or its sections folded?',
    })

    // Assert
    expect(
      lines.filter((line) => /\/(?:atlas|decisions|variants)\//u.test(line)),
    ).toEqual([])
    await expect(decision).toContainText('Accordion: Help centres')
  })

  test("the preview shows an entry's Used for whole where the pane has room, and runs on to the pane's fading foot (#808, pr743-mi-103, pr743-vl-105)", async ({
    page,
  }) => {
    // Arrange
    const copy = await (
      await page.request.get('/atlas/components/accordion.md')
    ).text()
    const usedFor =
      /^## Used for\n\n(?<text>.+)$/mu.exec(copy)?.groups?.text ?? ''
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    const preview = dialog.locator('[data-blume-search-preview]')

    // Act
    await dialog.getByRole('combobox').fill('accordion')
    await expect(dialog.getByRole('option').first()).toHaveText(
      /^\s*Accordion\s/u,
    )
    const usedForLine = preview
      .locator('[data-preview-line="heading"]', { hasText: /^Used for$/u })
      .locator('xpath=following-sibling::*[1]')
    const pane = await preview.evaluate((element) => ({
      foot: element.getBoundingClientRect().bottom,
      textFoot:
        element.lastElementChild?.lastElementChild?.getBoundingClientRect()
          .bottom ?? 0,
    }))

    // Assert
    expect(usedFor.length).toBeGreaterThan(100)
    await expect(usedForLine).toHaveText(usedFor)
    // The text goes on past the pane's foot, where it fades, and never stops above an empty part of the pane
    expect(pane.textFoot).toBeGreaterThan(pane.foot)
  })

  test('a query that is no misspelling of a name finds nothing and offers no "Did you mean"', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    await dialog.getByRole('combobox').fill(MISS_QUERY)

    // Assert
    const miss = dialog.locator('[data-blume-search-miss]')
    await expect(miss.getByText('0 results for')).toBeVisible()
    await expect(
      miss.getByRole('button', { name: /Did you mean/u }),
    ).toHaveCount(0)
  })

  test('a search that cannot load says that it is not available right now, offers Try again and the link to browse, and Try again brings the search back', async ({
    page,
  }) => {
    // Arrange
    let isIndexBroken = true
    await page.route('**/blume-search.json', async (route) => {
      // The index fails until the test mends it
      if (isIndexBroken) {
        await route.abort()
        return
      }
      await route.continue()
    })
    await page.goto('/')

    // Act
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Assert
    const failure = dialog.locator('[data-blume-search-failure]')
    await expect(
      failure.getByText('Search is not available right now.'),
    ).toBeVisible()
    await expect(
      failure.getByRole('button', { name: 'Try again' }),
    ).toBeVisible()
    await expect(
      failure.getByRole('link', { name: 'Browse the areas of the Atlas' }),
    ).toHaveAttribute('href', '/atlas')
    await expect(dialog.locator('[data-blume-search-miss-state]')).toBeHidden()
    await expect(dialog.getByRole('option')).toHaveCount(0)

    // Act
    isIndexBroken = false
    await failure.getByRole('button', { name: 'Try again' }).click()
    await dialog.getByRole('combobox').fill('drawer')

    // Assert
    await expect(failure).toBeHidden()
    await expect(dialog.getByRole('option').first()).toHaveText(/^\s*Drawer\s/u)
  })

  test('an index that the server answers with an error shows the same failure state, not Blume’s "Something went wrong"', async ({
    page,
  }) => {
    // Arrange
    await page.route('**/blume-search.json', async (route) => {
      await route.fulfill({ status: 500, body: 'not an index' })
    })
    await page.goto('/')
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    await dialog.getByRole('combobox').fill('drawer')

    // Assert
    await expect(
      dialog
        .locator('[data-blume-search-failure]')
        .getByText('Search is not available right now.'),
    ).toBeVisible()
    await expect(dialog.getByText('Something went wrong')).toHaveCount(0)
  })

  // A card: protects = a screen reader hears that a search found nothing or failed (#741: the panel entered the page with
  // its words in one step, which NVDA, JAWS and at times VoiceOver do not announce); fails_when = the status is not in
  // the accessibility tree, empty, before the panel's words come, or does not take the panel's line when it appears;
  // no_claim = what a given screen reader says (no screen reader runs in the suite).
  test('the line of the miss and of the failure is announced: a status of the dialog stands in the accessibility tree, empty, before the panel appears, and then says the panel’s first line', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    await expect(dialog.getByRole('option').first()).toBeVisible()
    const status = dialog.locator('[data-blume-search-miss-status]')
    const panel = dialog.locator('[data-blume-search-miss]')
    // Before any miss, the status is in the tree with no words, and the panel that will show them is no live region
    await expect(status).toHaveAttribute('role', 'status')
    await expect(status).toHaveText('')
    const isInTheTreeBefore = await status.evaluate((element) =>
      element.checkVisibility(),
    )
    await expect(panel).not.toHaveAttribute('role', 'status')

    // Act
    await dialog.getByRole('combobox').fill(MISS_QUERY)

    // Assert
    expect(isInTheTreeBefore).toBe(true)
    await expect(panel).toBeVisible()
    await expect(status).toHaveText(`0 results for "${MISS_QUERY}"`)

    // Act
    await dialog.getByRole('combobox').fill('drawer')

    // Assert
    await expect(dialog.getByRole('option').first()).toHaveText(/^\s*Drawer\s/u)
    await expect(status).toHaveText('')
  })

  test('the line of a search that cannot answer is announced the same way: the status stands empty before it, and then says "Search is not available right now."', async ({
    page,
  }) => {
    // Arrange
    await page.route('**/blume-search.json', async (route) => {
      await route.fulfill({ status: 500, body: 'not an index' })
    })
    await page.goto('/')
    // The status is in the dialog's markup, empty, before the dialog opens and the search fails
    const status = page.locator('[data-blume-search-miss-status]')
    await expect(status).toHaveAttribute('role', 'status')
    await expect(status).toHaveText('')

    // Act
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    await dialog.getByRole('combobox').fill('drawer')

    // Assert
    await expect(dialog.locator('[data-blume-search-failure]')).toBeVisible()
    await expect(status).toHaveText('Search is not available right now.')
  })

  test('a row shows the line of its entry that holds the match, marked, rather than the definition, which opens the preview', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    await dialog.getByRole('combobox').fill('slides in from the edge')

    // Assert
    const firstRow = dialog.getByRole('option').first()
    await expect(firstRow.locator('mark').first()).toBeVisible()
    await expect(
      dialog.locator('[data-blume-search-preview] mark').first(),
    ).toBeVisible()
  })

  test('a design system\'s name typed whole puts its entry first: Atlassian\'s "Flag" lists Toast with the line that names it, and "Snackbar" and "Dialogs" keep Toast and Modal first (#842: pr836-dr-101, pr836-mi-101, pr836-vl-101, pr836-wd-101)', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    const field = dialog.getByRole('combobox')
    const firstRow = dialog.getByRole('option').first()

    // Act
    await field.fill('Flag')

    // Assert
    await expect(firstRow).toHaveText(/^\s*Toast\s/u)
    await expect(firstRow.locator('.line-clamp-2')).toHaveText(
      'Atlassian Design System: Flag',
    )

    // Act
    await field.fill('Snackbar')

    // Assert
    await expect(firstRow).toHaveText(/^\s*Toast\s.*Snackbar/su)

    // Act
    await field.fill('Dialogs')

    // Assert
    await expect(firstRow).toHaveText(/^\s*Modal\s/u)
  })

  test("a row's line is the entry's own sentence that holds the word and never the line of a design system's name, while another part holds it: Button under \"button\" (#843, pr836-wd-102)", async ({
    page,
  }) => {
    // Arrange
    const copy = await (
      await page.request.get('/atlas/components/button.md')
    ).text()
    const systemLines = (
      /^In design systems:\n\n(?<lines>(?:- .+\n)+)/mu.exec(copy)?.groups
        ?.lines ?? ''
    )
      .trim()
      .split('\n')
      .map((line) =>
        line
          .replace(/^- /u, '')
          .replace(/\[(?<name>[^\]]+)\]\([^)]+\)/u, '$<name>'),
      )
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    await dialog.getByRole('combobox').fill('button')
    const firstRow = dialog.getByRole('option').first()
    await expect(firstRow).toHaveText(/^\s*Button\s/u)
    const line = firstRow.locator('.line-clamp-2')
    await expect(line.locator('mark').first()).toBeVisible()
    const lineText = (await line.innerText()).trim()

    // Assert
    expect(systemLines).toContain('Apple Human Interface Guidelines: Buttons')
    expect(systemLines).not.toContain(lineText)
    expect(lineText).toMatch(/\bbutton\b/iu)
  })

  test('the preview opens on the definition and goes on to the part that holds the match from its label, never in the middle of a list, at 768 and 1280px: Close button and Bottom sheet under "drawer" (#843, pr824-wd-101)', async ({
    page,
  }) => {
    // Arrange
    const definitionOf = async (id: string): Promise<string> =>
      /^description: '(?<text>.+)'$/mu.exec(
        await (await page.request.get(`/atlas/components/${id}.md`)).text(),
      )?.groups?.text ?? ''
    const closeButton = await definitionOf('close-button')
    const bottomSheet = await definitionOf('bottom-sheet')
    const seen: Record<string, string[]> = {}

    // Act
    for (const viewport of [
      { width: 1280, height: 800 },
      { width: 768, height: 1024 },
    ]) {
      await page.setViewportSize(viewport)
      await page.goto('/')
      await page.keyboard.press('Control+k')
      await searchIsBuilt(page)
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })
      await dialog.getByRole('combobox').fill('drawer')
      const rows = dialog.getByRole('option')
      await expect(rows.first()).toHaveText(/^\s*Drawer\s/u)
      const titles = await rows.evaluateAll((elements) =>
        elements.map(
          (element) =>
            element.querySelector('.truncate')?.textContent.trim() ?? '',
        ),
      )
      // Each of the two entries the review read, made the current row by the arrow keys
      for (const title of ['Close button', 'Bottom sheet']) {
        const index = titles.indexOf(title)
        // Down the list to the entry's row, one row a key
        for (let steps = 0; steps < index; steps += 1) {
          await page.keyboard.press('ArrowDown')
        }
        await expect(
          dialog.locator('[role="option"][aria-selected="true"]'),
        ).toHaveText(new RegExp(`^\\s*${title}\\s`, 'u'))
        const lines = dialog.locator(
          '[data-blume-search-preview] [data-preview-line]',
        )
        await expect(lines.first()).toHaveText(
          title === 'Close button' ? closeButton : bottomSheet,
        )
        seen[`${title} at ${String(viewport.width)}`] = (
          await lines.allInnerTexts()
        )
          .slice(0, 2)
          .map((text) => text.replace(/\s+/gu, ' ').trim())
        // Back up to the first row, so that the next entry is counted from it
        for (let steps = 0; steps < index; steps += 1) {
          await page.keyboard.press('ArrowUp')
        }
      }
    }

    // Assert
    expect(closeButton.length).toBeGreaterThan(40)
    expect(seen).toEqual({
      'Close button at 1280': [closeButton, 'Used for'],
      'Bottom sheet at 1280': [
        bottomSheet,
        'Also called Half sheet, Modal sheet.',
      ],
      'Close button at 768': [closeButton, 'Used for'],
      'Bottom sheet at 768': [
        bottomSheet,
        'Also called Half sheet, Modal sheet.',
      ],
    })
  })

  test('the search button starts the index on its way when a mouse hovers it, before any press, and the meaning layer only when the dialog opens', async ({
    page,
  }) => {
    // Arrange
    const asked: string[] = []
    page.on('request', (request) => {
      asked.push(new URL(request.url()).pathname)
    })
    await page.goto('/')
    const button = page
      .locator('[data-blume-header]')
      .getByRole('button', { name: 'Search' })
    const indexDownloaded = page.waitForResponse(
      (response) => new URL(response.url()).pathname === '/blume-search.json',
    )

    // Act
    await button.hover()

    // Assert
    await expect.poll(() => asked.includes('/blume-search.json')).toBe(true)
    await indexDownloaded
    expect(asked.filter((path) => path.endsWith('.bin.gz'))).toEqual([])
    await expect(page.getByRole('dialog')).toBeHidden()

    // Act
    await button.click()

    // Assert
    await expect
      .poll(() => asked.filter((path) => path === '/search-meaning.bin.gz'))
      .toEqual(['/search-meaning.bin.gz'])
  })

  test('the search button starts the index on its way when the keyboard brings the focus to it', async ({
    page,
  }) => {
    // Arrange
    const asked: string[] = []
    page.on('request', (request) => {
      asked.push(new URL(request.url()).pathname)
    })
    await page.goto('/')

    // Act
    await page
      .locator('[data-blume-header]')
      .getByRole('button', { name: 'Search' })
      .focus()

    // Assert
    await expect.poll(() => asked.includes('/blume-search.json')).toBe(true)
    await expect(page.getByRole('dialog')).toBeHidden()
  })

  test('Enter on a filter chip the keyboard reached chooses its area as Space does, and the page stays where it is', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/atlas/components/drawer')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    await dialog.getByRole('combobox').fill('menu')
    const chips = dialog.locator('[data-blume-search-filters] button')
    await expect(chips.nth(1)).toBeVisible()
    const chipWords = ((await chips.nth(1).textContent()) ?? '').trim()
    // Tab through the rows to the chip after "All", as a reader of the keyboard does
    for (let step = 0; step < 40; step += 1) {
      await pressTab(page)
      const isOnTheChip = await chips
        .nth(1)
        .evaluate((chip) => chip === document.activeElement)
      // The second chip has the focus: stop there
      if (isOnTheChip) {
        break
      }
    }
    await expect(chips.nth(1)).toBeFocused()

    // Act
    await page.keyboard.press('Enter')
    // Whichever comes first: the chip chooses its area, or the page goes to another address (the fault named by #639)
    const outcome = await Promise.race([
      expect(
        dialog.locator(
          '[data-blume-search-filters] button[aria-pressed="true"]',
        ),
      )
        .toHaveText(chipWords)
        .then(() => 'the chip chose its area')
        .catch(() => 'the chip chose nothing'),
      page
        .waitForURL((url) => !url.pathname.endsWith('/atlas/components/drawer'))
        .then(() => `the page went to ${new URL(page.url()).pathname}`)
        .catch(() => 'the page stayed'),
    ])

    // Assert
    expect(outcome).toBe('the chip chose its area')
    await expect(dialog).toBeVisible()
    await expect(page).toHaveURL(/\/atlas\/components\/drawer$/u)
  })

  test('the miss state goes when the reader types a word that finds something, and comes back for one that does not', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    const field = dialog.getByRole('combobox')
    await field.fill(MISS_QUERY)
    const miss = dialog.locator('[data-blume-search-miss]')
    await expect(miss).toBeVisible()

    // Act
    await field.fill('drawer')

    // Assert
    await expect(miss).toBeHidden()
    await expect(dialog.getByRole('option').first()).toBeVisible()

    // Act
    await field.fill(`${MISS_QUERY} qwzxv`)

    // Assert
    await expect(miss.getByText('0 results for')).toHaveText(
      '0 results for "zxqvj kwpf qwzxv"',
    )
  })

  test('the miss state shows a query of any length inside the dialog, which it never widens', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    const longQuery = `zxqvj${'k'.repeat(300)}`

    // Act
    await dialog.getByRole('combobox').fill(longQuery)

    // Assert
    const miss = dialog.locator('[data-blume-search-miss]')
    await expect(miss).toBeVisible()
    const widths = await miss.evaluate((element) => ({
      scroll: element.scrollWidth,
      client: element.clientWidth,
    }))
    expect(widths.scroll).toBeLessThanOrEqual(widths.client)
  })

  test('the areas of the miss state are targets of 44 by 44 px or more under a mouse too', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    await dialog.getByRole('combobox').fill(MISS_QUERY)
    await expect(dialog.locator('[data-blume-search-miss]')).toBeVisible()

    // Act
    const areas = await measureHitAreas(
      dialog.locator('[data-blume-search-miss]'),
    )

    // Assert
    expect(areas).toHaveLength(LIVE_AREA_ADDRESSES.length)
    expect(
      areas.filter((area) => !area.isEnough).map((area) => area.target),
    ).toEqual([])
  })

  test('a little word typed on the way to a longer one finds results and marks the words it begins, where a sentence of little words still finds nothing', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    const field = dialog.getByRole('combobox')
    const miss = dialog.locator('[data-blume-search-miss]')

    // Act
    await field.fill('an')

    // Assert
    // The answer comes after a rest of the field: the marks are the sign that it has come
    await expect(dialog.locator('mark').first()).toBeVisible()
    await expect(miss).toBeHidden()
    const marked = await dialog
      .locator('mark')
      .evaluateAll((marks) => marks.map((mark) => mark.textContent ?? ''))
    expect(marked.length).toBeGreaterThan(0)
    // Each mark begins with the two letters typed, and no little word of a text is marked
    expect(
      marked.filter((word) => !word.toLowerCase().startsWith('an')),
    ).toEqual([])
    expect(
      marked.filter((word) =>
        ['an', 'and', 'any', 'are', 'as'].includes(word.toLowerCase()),
      ),
    ).toEqual([])

    // Act
    await field.fill('the a of an')

    // Assert
    await expect(miss).toBeVisible()
  })

  test('the result marks stand on whole words the index matched: none on a little word of the question, none on the letters inside another word', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    await dialog.getByRole('combobox').fill(LONG_QUESTION)
    // The answer, not the areas that stand before it
    await expect(dialog.getByRole('group', { name: 'Results' })).toBeVisible()
    const marked = await dialog
      .locator('mark')
      .evaluateAll((marks) => marks.map((mark) => mark.textContent ?? ''))

    // Assert
    expect(marked.length).toBeGreaterThan(0)
    // Each mark begins a word of the question that the index keeps: "numbered" for "number", never "an" or "a"
    expect(
      marked.filter(
        (word) =>
          !QUESTION_WORDS.some((questionWord) =>
            word.toLowerCase().startsWith(questionWord),
          ),
      ),
    ).toEqual([])
    // A little word of the question is no mark, unless a word of the question is itself that word
    expect(
      marked.filter((word) =>
        ['a', 'an', 'the', 'in', 'that'].includes(word.toLowerCase()),
      ),
    ).toEqual([])
  })

  test('the marks pass the contrast of text: white on the border grey', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    await dialog.getByRole('combobox').fill('drawer')
    const mark = dialog.locator('mark').first()
    await expect(mark).toBeVisible()
    const colours = await mark.evaluate((element) => ({
      ink: getComputedStyle(element).color,
      ground: getComputedStyle(element).backgroundColor,
    }))

    // Assert
    expect(colours).toEqual({
      ink: 'rgb(255, 255, 255)',
      ground: 'rgb(58, 58, 58)',
    })
  })

  test('the preview of an entry shows its definition, its other names, its near entries and its use each on a line of its own', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    await dialog.getByRole('combobox').fill('drawer')
    await expect(dialog.getByRole('option').first()).toHaveText(/^\s*Drawer\s/u)
    const preview = await dialog
      .locator('[data-blume-search-preview]')
      .innerText()

    // Assert
    expect(preview).toMatch(/\nAlso called side panel/u)
    expect(preview).toMatch(/\nNot the same as\nModal always blocks/u)
    expect(preview).toMatch(/\nUsed for\nA list of orders/u)
  })

  test('the dialog is a panel of the palette: the second surface, the panel corners, no blur, and a scrim of black at 0.72', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    await expect(dialog).toBeVisible()

    // Act
    const style = await dialog.evaluate((element) => ({
      ground: getComputedStyle(element).backgroundColor,
      radius: getComputedStyle(element).borderTopLeftRadius,
      blur: getComputedStyle(element).backdropFilter,
      scrim: getComputedStyle(element, '::backdrop').backgroundColor,
    }))

    // Assert
    expect(style).toEqual({
      ground: 'rgb(24, 24, 24)',
      radius: '22px',
      blur: 'none',
      scrim: 'color(srgb 0 0 0 / 0.72)',
    })
  })

  test('under a mouse the dialog shows the Esc key cap and no Close control, and its key hints', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')

    // Act
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Assert
    await expect(dialog.locator('kbd', { hasText: 'Esc' })).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Close' })).toBeHidden()
    await expect(dialog.locator('[data-blume-search-hints]')).toBeVisible()
  })

  test('the first open has its list of areas in the frame the dialog opens in, while the client and the index are still on their way', async ({
    page,
  }) => {
    // Arrange
    // The search client and the index are held back until the test lets them go: a first open on a slow line
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    await page.route(/search-client|blume-search\.json/u, async (route) => {
      await gate
      await route.continue()
    })
    await page.goto('/')

    // Act
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Assert
    await expect(dialog.getByRole('option')).toHaveCount(
      EXAMPLES.length + LIVE_AREA_ADDRESSES.length,
    )
    await expect(
      dialog.locator('[data-blume-search-results]').getByText('Browse by area'),
    ).toBeVisible()
    // The status that will say it loads is in the page before it has words, so that a screen reader hears them
    const status = dialog.locator('[data-blume-search-message]')
    await expect(status).toHaveAttribute('role', 'status')
    await expect(status).toHaveText('')

    // Act
    // A word typed while the index is on its way waits for it
    await dialog.getByRole('combobox').fill('drawer')

    // Assert
    await expect(
      dialog.getByRole('status').filter({ hasText: LOADING_WORDS }),
    ).toBeVisible()

    // Act
    release()

    // Assert
    await expect(dialog.getByRole('option').first()).toHaveText(/^\s*Drawer\s/u)
  })

  // Each window of a mouse the list scrolls in, before a word is typed and with results
  for (const { width, height } of [
    { width: 1280, height: 800 },
    { width: 768, height: 1024 },
  ]) {
    test(`with a mouse at ${String(width)} by ${String(height)} the list shows that it goes on wherever it is scrolled to: a row's letters stand half faded under the fade at its foot (#821)`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height })
      await page.goto('/')
      await page.keyboard.press('Control+k')
      await searchIsBuilt(page)
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })
      const list = dialog.locator('[data-blume-search-results]')
      await expect(dialog.getByRole('option').first()).toBeVisible()

      // Act
      const placesWithNoSign: number[] = []
      // The list of areas, then a list of results, drawn to its last row (the link that ends it)
      for (const query of ['', 'drawer']) {
        await dialog.getByRole('combobox').fill(query)
        await expect(
          query === ''
            ? dialog.getByRole('option', { name: 'Components' })
            : dialog.locator('[data-blume-search-browse]'),
        ).toBeAttached()
        const unsigned = await list.evaluate((box) => {
          const fade = Number.parseFloat(
            getComputedStyle(box, '::after').height,
          )
          // The letters of a line stand in the middle third of its box
          const lettersOf = () =>
            [
              ...box.querySelectorAll('[role="option"] span.flex-1 > span'),
            ].flatMap((line) =>
              [...line.getClientRects()].map((rect) => ({
                top: rect.top + rect.height / 3,
                bottom: rect.bottom - rect.height / 3,
              })),
            )
          const places: number[] = []
          const last = Math.min(160, box.scrollHeight - box.clientHeight - 2)
          // Every fourth pixel of the first 160 the list scrolls, while more lies below
          for (let place = 0; place <= last; place += 4) {
            box.scrollTop = place
            const bottom = box.getBoundingClientRect().bottom
            const letters = lettersOf()
            const isMoreBelow = letters.some((line) => line.bottom > bottom)
            const isSigned = letters.some(
              (line) =>
                line.bottom > bottom - 0.8 * fade &&
                line.top < bottom - 0.2 * fade,
            )
            // A place with rows below the foot where no row's letters stand between a fifth and four fifths covered
            // reads as the end; at the end itself every row is seen above the fade
            if (isMoreBelow && !isSigned) {
              places.push(place)
            }
          }
          box.scrollTop = 0
          return places
        })
        placesWithNoSign.push(...unsigned)
      }

      // Assert
      expect(placesWithNoSign).toEqual([])
    })
  }

  test('the list of areas scrolls under a fade at its foot, and at its end the last area stands clear of the fade', async ({
    page,
  }) => {
    // Arrange
    // A short window: in a tall one the dialog holds every area and the list has nothing to scroll
    await page.setViewportSize({ width: 1280, height: 600 })
    await page.goto('/')
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    const box = dialog.locator('[data-blume-search-results]')
    await expect(dialog.getByRole('option').first()).toBeVisible()

    // Act
    const atTheTop = await box.evaluate((element) => {
      const bottom = element.getBoundingClientRect().bottom
      const boxStyle = getComputedStyle(element)
      const fade = getComputedStyle(element, '::after')
      return {
        scrolls: element.scrollHeight > element.clientHeight,
        paddingBottom: boxStyle.paddingBottom,
        fadePosition: fade.position,
        fadeBottom: fade.bottom,
        fadeHeight: fade.height,
        rowsUnderTheFade: [
          ...element.querySelectorAll('[role="option"]'),
        ].filter((row) => {
          const rect = row.getBoundingClientRect()
          return rect.bottom > bottom - 64 && rect.top < bottom
        }).length,
      }
    })
    await box.evaluate((element) => {
      element.scrollTop = element.scrollHeight
    })
    const atTheEnd = await box.evaluate((element) => {
      const last = [...element.querySelectorAll('[role="option"]')].at(-1)
      return (
        element.getBoundingClientRect().bottom -
        (last?.getBoundingClientRect().bottom ?? 0)
      )
    })

    // Assert
    expect(atTheTop.scrolls).toBe(true)
    // Zero bottom padding keeps the sticky bottom fade flush with the scrollport's foot, leaving no unmasked row sliver
    expect(atTheTop.paddingBottom).toBe('0px')
    expect(atTheTop.fadePosition).toBe('sticky')
    expect(atTheTop.fadeBottom).toBe('0px')
    expect(atTheTop.fadeHeight).toBe('64px')
    // A row is under the fade while more stands below it
    expect(atTheTop.rowsUnderTheFade).toBeGreaterThan(0)
    // At the end the last row ends 64px or more above the box's foot, where the fade stands
    expect(atTheEnd).toBeGreaterThanOrEqual(64)
  })

  test('the miss state scrolls under a fade at its foot as well, and its last area can be reached', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 390, height: 600 })
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    await dialog.getByRole('combobox').fill(MISS_QUERY)
    const miss = dialog.locator('[data-blume-search-miss]')
    await expect(miss).toBeVisible()

    // Act
    const fade = await miss.evaluate((element) => {
      const style = getComputedStyle(element, '::after')
      return {
        scrolls: element.scrollHeight > element.clientHeight,
        position: style.position,
        height: style.height,
      }
    })
    const lastArea = miss.getByRole('link').last()
    await lastArea.scrollIntoViewIfNeeded()

    // Assert
    expect(fade).toEqual({ scrolls: true, position: 'sticky', height: '64px' })
    await expect(lastArea).toBeInViewport()
  })

  test('a held press on a result row darkens it and gives what is on it, as on every control', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    await dialog.getByRole('combobox').fill('drawer')
    const row = dialog.getByRole('option').nth(1)
    await expect(dialog.getByRole('option').first()).toHaveText(/^\s*Drawer\s/u)
    const rowBox = await row.boundingBox()
    // A row with no box is not on the screen
    if (rowBox === null) {
      throw new Error('the second result has no box')
    }
    await notePressTargetsOf(row)

    // Act
    await page.mouse.move(rowBox.x + 40, rowBox.y + 10)
    await page.mouse.down()

    // Assert
    // The press starts a transition to the shade and the give, noted in the press's own task
    await expect
      .poll(async () => notedPressTargets(page))
      .toEqual({ shade: 'brightness(0.82)', give: '0.96' })
    // Away from the row before the release, so that the press leaves nothing opened
    await page.mouse.move(5, 5)
    await page.mouse.up()
  })

  test('a held press on an area of the miss state darkens it and gives what is on it, and its hover fades over 150ms', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    await dialog.getByRole('combobox').fill(MISS_QUERY)
    const area = dialog
      .locator('[data-blume-search-miss]')
      .getByRole('link')
      .first()
    await expect(area).toBeVisible()
    const resting = await area.evaluate((element) => ({
      shade: getComputedStyle(element).filter,
      transition: getComputedStyle(element).transitionProperty,
      duration: getComputedStyle(element).transitionDuration,
    }))
    const areaBox = await area.boundingBox()
    // An area with no box is not on the screen
    if (areaBox === null) {
      throw new Error('the first area has no box')
    }
    await notePressTargetsOf(area)

    // Act
    await page.mouse.move(areaBox.x + 20, areaBox.y + 10)
    await page.mouse.down()

    // Assert
    // The press starts a transition to the shade and the give, noted in the press's own task
    await expect
      .poll(async () => notedPressTargets(page))
      .toEqual({ shade: 'brightness(0.82)', give: '0.96' })
    expect(resting.shade).toBe('none')
    expect(resting.transition).toContain('background-color')
    expect(resting.duration).toContain('0.15s')
    await page.mouse.move(5, 5)
    await page.mouse.up()
  })

  test('the strip of key hints is shown with results and gone in the miss state, where none of its three keys does anything', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    const field = dialog.getByRole('combobox')
    const hints = dialog.locator('[data-blume-search-hints]')

    // Act
    await field.fill('drawer')
    await expect(dialog.getByRole('option').first()).toBeVisible()

    // Assert
    await expect(hints).toBeVisible()

    // Act
    await field.fill(MISS_QUERY)
    await expect(dialog.locator('[data-blume-search-miss]')).toBeVisible()

    // Assert
    await expect(hints).toBeHidden()

    // Act
    await field.fill('drawer')

    // Assert
    await expect(hints).toBeVisible()
  })

  test('under a mouse the chips are one row that moves sideways, as under a finger, and not a box of rows that scrolls down', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    await dialog.getByRole('combobox').fill('drawer')
    const chips = dialog.locator('[data-blume-search-filters]')
    await expect(chips.getByRole('button').first()).toBeVisible()
    const row = await chips.evaluate((element) => ({
      wrap: getComputedStyle(element).flexWrap,
      overflowX: getComputedStyle(element).overflowX,
      overflowY: getComputedStyle(element).overflowY,
    }))

    // Assert
    expect(row).toEqual({
      wrap: 'nowrap',
      overflowX: 'auto',
      overflowY: 'hidden',
    })
  })

  // Each window of a mouse, and in it each state of the dialog, as a test of its own so that the one that fails names itself
  for (const { width, height } of MOUSE_WINDOWS.filter(
    ({ height: windowHeight }) => windowHeight !== 600,
  )) {
    // Each state of the dialog
    for (const [name, query] of [
      ['before a word is typed', ''],
      ['with a word that has results', 'drawer'],
      ['with a long question', LONG_QUESTION],
      ['with a query that finds nothing', MISS_QUERY],
    ] as const) {
      test(`with a mouse at ${String(width)} px every control of the open dialog ${name} takes a press over 40 by 40 px`, async ({
        page,
      }) => {
        // Arrange
        await page.setViewportSize({ width, height })
        await page.goto('/')
        await page.keyboard.press('Control+k')
        await searchIsBuilt(page)
        const dialog = page.getByRole('dialog', { name: 'Search Design World' })
        await dialog.getByRole('combobox').fill(query)
        // Wait for the state that belongs to this query (a miss must wait for the miss panel, not stale initial options)
        if (query === MISS_QUERY) {
          await expect(
            dialog.locator('[data-blume-search-miss]:not([hidden])'),
          ).toBeVisible()
        } else {
          await expect(dialog.getByRole('option').first()).toBeVisible()
          // An answer with results has its chips on the screen before they are measured
          if (query !== '') {
            await expect(
              dialog.locator('[data-blume-search-filters]').getByRole('button'),
            ).not.toHaveCount(0)
          }
        }

        // Act
        const areas = await measureHitAreas(dialog, {
          minimum: MOUSE_TARGET_PX,
        })

        // Assert
        // The field and the rows, the chips or the areas are all there to be judged
        expect(areas.length).toBeGreaterThan(LIVE_AREA_ADDRESSES.length - 1)
        expect(
          areas
            .filter((area) => !area.isEnough)
            .map(
              (area) =>
                `${area.target}: ${String(area.hit.width)}x${String(area.hit.height)}`,
            ),
        ).toEqual([])
      })
    }
  }

  test('with a mouse the rows of the areas listed before a word is typed are 40px high', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')

    // Act
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    await expect(dialog.getByRole('option').first()).toBeVisible()
    const heights = await dialog
      .getByRole('option')
      .evaluateAll((rows) => [
        ...new Set(rows.map((row) => row.getBoundingClientRect().height)),
      ])

    // Assert
    expect(heights).toEqual([40])
  })

  // protects=every area of an answer is in reach of a mouse and none hides with no sign (#537: a box of two rows cut its
  // third through the words and hid UX, Devices and Pages); fails_when=the chips wrap into rows again, the row loses its
  // fade while more lies beyond, the wheel no longer moves it, or the fade covers the last chip at the end;
  // no_claim=a finger's row, which the phone's tests read
  test('with a mouse at 1280 px the filter chips are one row of 40px whose end fades while more chips lie beyond, and the wheel brings in the last chip, clear of the fade', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    // "a" is in nearly every page, so that its chips are more than the row shows
    await dialog.getByRole('combobox').fill('a')
    const chips = dialog.locator('[data-blume-search-filters]')
    await expect(chips.getByRole('button').first()).toBeVisible()

    // Act
    const atRest = await chips.evaluate(chipRowOf)
    await chips.hover()
    await page.mouse.wheel(0, 2000)
    await expect
      .poll(async () =>
        chips.evaluate(
          (row) => row.scrollWidth - row.clientWidth - row.scrollLeft,
        ),
      )
      .toBeLessThan(1)
    const atTheEnd = await chips.evaluate(chipRowOf)

    // Assert
    expect(atRest).toEqual({
      heights: [40],
      lines: 1,
      hasMoreBeyond: true,
      isLastChipClearOfTheFade: false,
    })
    expect(atTheEnd).toEqual({
      heights: [40],
      lines: 1,
      hasMoreBeyond: false,
      isLastChipClearOfTheFade: true,
    })
  })

  // protects=once the row of chips has moved, the chip it cuts at its start is not cut with no cue (pr564-mi-101,
  // pr564-dr-101, pr564-vl-101, pr564-wd-102: "evices 1" and "ecisions 2" at the start after a wheel); fails_when=the start
  // shows no fade once the row has moved, or shows one at rest over the first chip; no_claim=the end's fade, which the test
  // above reads
  test('with a mouse at 1280 px the row of chips fades at its start once a wheel has moved it, and not at rest', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    // "a" is in nearly every page, so that its chips are more than the row shows
    await dialog.getByRole('combobox').fill('a')
    const chips = dialog.locator('[data-blume-search-filters]')
    await expect(chips.getByRole('button').first()).toBeVisible()
    const atRest = await chips.evaluate(startOfChipRow)

    // Act
    await chips.hover()
    await page.mouse.wheel(0, 240)

    // Assert
    expect(atRest).toEqual({ fadeOpacity: '0', isAChipCutAtTheStart: false })
    await expect
      .poll(async () => chips.evaluate(startOfChipRow))
      .toEqual({ fadeOpacity: '1', isAChipCutAtTheStart: true })
  })

  // protects=the row of chips is no Tab stop of its own (pr564-wd-106: Firefox stopped on the row between the results and
  // the first chip, with no name, its ring cut at the dialog's edge); fails_when=the focus rests on the row itself;
  // no_claim=the chips' own stops, which the test above reads
  test('with a keyboard Shift+Tab from the first chip goes back past the row of chips, which is no Tab stop of its own', async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    await dialog.getByRole('combobox').fill('drawer')
    const chips = dialog.locator('[data-blume-search-filters]')
    await expect(chips.getByRole('button').first()).toBeVisible()
    await chips.getByRole('button').first().focus()

    // Act
    await pressTab(page, 'back')

    // Assert
    await expect(chips).not.toBeFocused()
    await expect(chips.getByRole('button').first()).not.toBeFocused()
  })

  test('with a mouse a word with results shows at least six whole rows above the fade of the list in a window of 1280 by 800', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    await dialog.getByRole('combobox').fill('drawer')
    await expect(dialog.getByRole('option').first()).toHaveText(/^\s*Drawer\s/u)
    const wholeRows = await dialog
      .locator('[data-blume-search-results]')
      .evaluate((list) => {
        const fade = Number.parseFloat(getComputedStyle(list, '::after').height)
        const foot = list.getBoundingClientRect().bottom - fade
        return [...list.querySelectorAll('[role="option"]')].filter(
          (row) => row.getBoundingClientRect().bottom <= foot + 0.5,
        ).length
      })

    // Assert
    expect(wholeRows).toBeGreaterThanOrEqual(6)
  })

  // Each window of a mouse, with the tallest answer the dialog gives and with the shortest
  for (const { width, height } of MOUSE_WINDOWS) {
    test(`with a mouse the dialog stays inside a window of ${String(width)} by ${String(height)} with results and before a word is typed`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height })
      await page.goto('/')
      await page.keyboard.press('Control+k')
      await searchIsBuilt(page)
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })
      await expect(dialog.getByRole('option').first()).toBeVisible()

      // Act
      const beforeAWord = await dialog.boundingBox()
      await dialog.getByRole('combobox').fill('a')
      await expect(dialog.locator('[data-blume-search-filters]')).toBeVisible()
      const withResults = await dialog.boundingBox()

      // Assert
      const roomBefore = roomInside(beforeAWord, { width, height })
      const roomWith = roomInside(withResults, { width, height })
      expect(
        Math.min(
          roomBefore.left,
          roomBefore.top,
          roomBefore.right,
          roomBefore.bottom,
          roomWith.left,
          roomWith.top,
          roomWith.right,
          roomWith.bottom,
        ),
      ).toBeGreaterThanOrEqual(0)
    })
  }

  test('no excerpt of a row runs two parts of an entry together: each is cut from one line of the page’s text, or from a label and the line under it', async ({
    page,
  }) => {
    // Arrange
    const index = await (await page.request.get('/blume-search.json')).json()
    // The dialog strips agent-only lines (`Address:` and `Data:`, `withoutAgentLines`) before building excerpts
    const linesByRoute = new Map<string, string[]>(
      index.map(
        (document: { route: string; content: string; description: string }) => [
          document.route,
          [
            document.description,
            ...document.content
              .split('\n')
              .filter((line) => !/^(?:Address|Data): /u.test(line.trim())),
          ],
        ],
      ),
    )
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    const crossings: string[] = []
    let checked = 0

    // Act
    // Words that match in the first line of an entry, in a label and in the lines under it
    for (const query of ['drawer', 'dismiss', 'used', 'overlay', 'checks']) {
      await dialog.getByRole('combobox').fill(query)
      // Wait for this query's own marked results rather than the previous query or the Browse by area list
      await expect(
        dialog.locator('[data-blume-search-results] mark').first(),
      ).toHaveText(new RegExp(`^${query.slice(0, 3)}`, 'iu'))
      await expect(dialog.getByRole('option').first()).toBeVisible()
      const rows = await dialog.getByRole('option').evaluateAll((options) =>
        options.map((option) => ({
          route: new URL(option.getAttribute('href') ?? '', 'http://x')
            .pathname,
          excerpt: option.querySelector('.line-clamp-2')?.textContent ?? '',
        })),
      )
      // Each row the query found
      for (const { route, excerpt } of rows) {
        // The fences of a window are no text of the page
        const words = excerpt.replace(/^…/u, '').replace(/…$/u, '').trim()
        const lines = linesByRoute.get(route) ?? []
        // A row with no excerpt has nothing to read
        if (words === '') {
          continue
        }
        checked += 1
        // A label of a few words with no stop in it heads the line under it, and a row may show both
        const isInOnePart = lines.some(
          (line, position) =>
            line.includes(words) ||
            (/^[^.!?:;…]{1,40}$/u.test(line.trim()) &&
              `${line.trim()} ${lines[position + 1] ?? ''}`.includes(words)),
        )
        // An excerpt that no one part holds ran two parts together
        if (!isInOnePart) {
          crossings.push(`${query}: ${route}: ${words}`)
        }
      }
    }

    // Assert
    // A run that checked no row would pass on nothing
    expect(checked).toBeGreaterThan(20)
    expect(crossings).toEqual([])
  })

  test('the filter chips name the site’s own sections: none says "Docs", and the pages that sit in no group stand under "About"', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    await dialog.getByRole('combobox').fill('agents')
    const chips = dialog.locator('[data-blume-search-filters]')
    await expect(chips.getByRole('button').first()).toBeVisible()
    const names = await chips
      .getByRole('button')
      .evaluateAll((buttons) =>
        buttons.map((button) => (button.firstChild?.textContent ?? '').trim()),
      )

    // Assert
    expect(names).toContain('About')
    expect(names).not.toContain('Docs')
  })

  test('the preview sets each label apart from its text, white and heavier, with no colon, and ends in no fragment of a word and in no ellipsis after a full stop', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    const preview = dialog.locator('[data-blume-search-preview]')
    const endsBadly = /(?:[-'.]…|\w-)\s*$/u
    const endings: string[] = []
    const labels: { text: string; color: string; weight: string }[] = []

    // Act
    // Words of several pages, so that a window ends in a different place for each
    for (const query of ['drawer', 'menu', 'account', 'sheet', 'avatar']) {
      await dialog.getByRole('combobox').fill(query)
      // The answer to this word: the first word marked in the list begins with it, not with the word before
      await expect(
        dialog.locator('[data-blume-search-results] mark').first(),
      ).toHaveText(new RegExp(`^${query}`, 'iu'))
      // The first three rows, one after the other
      for (let row = 0; row < 3; row += 1) {
        await dialog.getByRole('option').nth(row).hover()
        // The read waits for the page's answer to the hover: the preview of the row under the pointer (#1081)
        await pageHasAnswered(page)
        const text = (await preview.innerText()).trim()
        // A window that ends badly is kept to be named
        if (endsBadly.test(text)) {
          endings.push(`${query} ${String(row)}: …${text.slice(-30)}`)
        }
      }
    }
    // The pointer off the rows: a row under a pointer takes the selection when the list is drawn again
    await page.mouse.move(5, 5)
    await dialog.getByRole('combobox').fill('drawer')
    await expect(dialog.getByRole('option').first()).toHaveText(/^\s*Drawer\s/u)
    labels.push(
      ...(await preview.locator('[data-preview-label]').evaluateAll((spans) =>
        spans.map((span) => ({
          text: span.textContent ?? '',
          color: getComputedStyle(span).color,
          weight: getComputedStyle(span).fontWeight,
        })),
      )),
    )

    // Assert
    expect(endings).toEqual([])
    // "In design systems" stands between the names and "Not the same as", each system's name a label of its row (#828)
    expect(labels.slice(0, 9)).toEqual([
      { text: 'Also called', color: 'rgb(255, 255, 255)', weight: '500' },
      { text: 'In design systems', color: 'rgb(255, 255, 255)', weight: '500' },
      { text: 'Astryx', color: 'rgb(255, 255, 255)', weight: '500' },
      {
        text: 'Atlassian Design System',
        color: 'rgb(255, 255, 255)',
        weight: '500',
      },
      {
        text: 'Atlassian Design System',
        color: 'rgb(255, 255, 255)',
        weight: '500',
      },
      { text: 'Material Design', color: 'rgb(255, 255, 255)', weight: '500' },
      { text: 'Material Design', color: 'rgb(255, 255, 255)', weight: '500' },
      { text: 'Not the same as', color: 'rgb(255, 255, 255)', weight: '500' },
      { text: 'Modal', color: 'rgb(255, 255, 255)', weight: '500' },
    ])
    expect(labels.map(({ text }) => text)).toContain('Used for')
    expect(labels.filter(({ text }) => text.endsWith(':'))).toEqual([])
  })

  test('the dialog opens in one frame: it and its scrim stand at full strength in the frame after the press, with no fade', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.locator('[data-blume-search-open]').first().waitFor()

    // Act
    const frames = await page.evaluate(async () => {
      const dialog = document.querySelector('[data-blume-search-dialog]')
      // The page must hold the dialog before it can be opened
      if (!(dialog instanceof HTMLElement)) {
        throw new Error('no dialog')
      }
      document.querySelector<HTMLElement>('[data-blume-search-open]')?.click()
      await new Promise((resolve) => {
        requestAnimationFrame(resolve)
      })
      return {
        display: getComputedStyle(dialog).display,
        opacity: getComputedStyle(dialog).opacity,
        scrim: getComputedStyle(dialog, '::backdrop').backgroundColor,
        transition: getComputedStyle(dialog).transitionDuration,
        animation: getComputedStyle(dialog).animationName,
        scrimTransition: getComputedStyle(dialog, '::backdrop')
          .transitionDuration,
        scrimAnimation: getComputedStyle(dialog, '::backdrop').animationName,
      }
    })

    // Assert
    expect(frames).toEqual({
      display: 'flex',
      opacity: '1',
      scrim: 'color(srgb 0 0 0 / 0.72)',
      transition: '0s',
      animation: 'none',
      scrimTransition: '0s',
      scrimAnimation: 'none',
    })
  })

  test('the field has the corners of a field, 14px, and room at its sides, so that its double ring is neither a square slab nor a pill', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    const field = await dialog.getByRole('combobox').evaluate((element) => ({
      radius: getComputedStyle(element).borderTopLeftRadius,
      padding: getComputedStyle(element).paddingLeft,
      outline: getComputedStyle(element).outlineStyle,
      ring: getComputedStyle(element).boxShadow,
    }))

    // Assert
    expect(field).toEqual({
      radius: '14px',
      padding: '12px',
      outline: 'solid',
      ring: 'rgb(0, 0, 0) 0px 0px 0px 2px',
    })
  })

  // The window the preview pane stands in: from 48rem the dialog has two columns once there is a hit
  for (const width of [768, 1280]) {
    test(`at ${String(width)} px the list takes the dialog's whole width before a word is typed, and gives the pane its room back with the first hit`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height: 800 })
      await page.goto('/')
      await page.keyboard.press('Control+k')
      await searchIsBuilt(page)
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })
      const results = dialog.locator('[data-blume-search-results]')
      await expect(dialog.getByRole('option').first()).toBeVisible()

      // Act
      const before = await dialog.evaluate((element) => {
        const list = element.querySelector('[data-blume-search-results]')
        return {
          list: list?.getBoundingClientRect().width ?? 0,
          dialog: element.getBoundingClientRect().width,
        }
      })
      await dialog.getByRole('combobox').fill('drawer')
      await expect(dialog.getByRole('option').first()).toHaveText(
        /^\s*Drawer\s/u,
      )
      const after = await results.evaluate((element) => ({
        list: element.getBoundingClientRect().width,
      }))

      // Assert
      expect(before.list).toBeGreaterThan(before.dialog * 0.9)
      expect(after.list).toBeLessThan(400)
      await expect(dialog.locator('[data-blume-search-preview]')).toBeVisible()
    })

    test(`at ${String(width)} px the advice of the miss state leaves no word alone on its last line`, async ({
      page,
    }) => {
      // Arrange
      await page.setViewportSize({ width, height: 800 })
      await page.goto('/')
      await page.keyboard.press('Control+k')
      await searchIsBuilt(page)
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })

      // Act
      await dialog.getByRole('combobox').fill(MISS_QUERY)
      const advice = dialog.locator('.miss-advice')
      await expect(advice).toBeVisible()
      const wordsOnTheLastLine = await advice.evaluate((element) => {
        const text = element.firstChild
        // An advice with no words has no last line
        if (text === null) {
          return 0
        }
        const rows = new Map<number, number>()
        const words = [...(text.textContent ?? '').matchAll(/\S+/gu)]
        // Each word, in the row of the line it stands on
        for (const word of words) {
          const range = document.createRange()
          range.setStart(text, word.index)
          range.setEnd(text, word.index + word[0].length)
          const top = Math.round(range.getBoundingClientRect().top)
          rows.set(top, (rows.get(top) ?? 0) + 1)
        }
        return rows.get(Math.max(...rows.keys())) ?? 0
      })

      // Assert
      expect(wordsOnTheLastLine).toBeGreaterThan(1)
    })
  }

  test('a question typed in Japanese marks the English words it is asked as, in the rows and in the preview, so that each result shows its reason', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    await dialog
      .getByRole('combobox')
      .fill('アイコンの右上についている赤い丸と数字')
    await expect(dialog.getByRole('group', { name: 'Results' })).toBeVisible()
    const marked = await dialog
      .locator('mark')
      .evaluateAll((marks) =>
        marks.map((mark) => (mark.textContent ?? '').toLowerCase()),
      )

    // Assert
    expect(marked.length).toBeGreaterThan(3)
    // Only the English words of the question's Japanese words: the vocabulary of the index (circle, icon, number ...)
    const words = [
      'round',
      'circle',
      'icon',
      'number',
      'top-right',
      'corner',
      'red',
    ]
    expect(
      marked.filter((word) => !words.some((known) => word.startsWith(known))),
    ).toEqual([])
  })

  test('no mark falls on a direction, a joining word or the number one, though the index reads them', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    await dialog
      .getByRole('combobox')
      .fill('a switch that slides left and right to turn a setting on or off')
    await expect(dialog.getByRole('group', { name: 'Results' })).toBeVisible()
    const marked = await dialog
      .locator('mark')
      .evaluateAll((marks) =>
        marks.map((mark) => (mark.textContent ?? '').toLowerCase()),
      )

    // Assert
    expect(marked.length).toBeGreaterThan(0)
    expect(
      marked.filter((word) =>
        ['on', 'off', 'to', 'up', 'one', 'out', 'over'].includes(word),
      ),
    ).toEqual([])
  })

  test('the preview shows no address line for an agent: the entry page shows none under its variants', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    // The words of Skeuomorphism's one variant, which its text holds nowhere above its Variants: the pane's window of
    // 600 characters opens on the match, so it stands on the variant's block (its title, then the Address and Data
    // lines, then its credit) however long the entry's facts above grow. A question of the entry's name opened the
    // window at the top of the text, and Badge's near entries (#489) pushed its variants out of it (#650).
    await dialog.getByRole('combobox').fill('leather paper metal')
    await expect(dialog.getByRole('option').first()).toHaveText(
      /^\s*Skeuomorphism\s/u,
    )
    const preview = await dialog
      .locator('[data-blume-search-preview]')
      .innerText()

    // Assert
    // The window reaches the entry's variants: the title of the variant stands above where its address lines would,
    // and its credit after them, so the window spans the place of both lines
    expect(preview).toContain('Variants')
    expect(preview).toContain('Leather, paper and metal')
    expect(preview).toContain('Made for this site, December 2026')
    expect(preview).not.toMatch(/^(?:Address|Data):/mu)
    expect(preview).not.toContain('https://')
    expect(preview).not.toContain('/variants/skeuomorphism--states.json')
  })

  test('the first key typed keeps the list in its place: it starts where it started, and the filter chips stand under it', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    const list = dialog.locator('[data-blume-search-results]')
    await expect(dialog.getByRole('option').first()).toBeVisible()
    const before = await list.boundingBox()

    // Act
    await dialog.getByRole('combobox').pressSequentially('dra')
    const chips = dialog.locator('[data-blume-search-filters]')
    await expect(chips.getByRole('button').first()).toBeVisible()
    const after = await list.boundingBox()
    const strip = await chips.boundingBox()

    // Assert
    expect(after?.y).toBe(before?.y)
    expect(strip?.y).toBeGreaterThan((after?.y ?? 0) + (after?.height ?? 0) - 1)
  })

  // protects=the list answers when the field has rested 150 ms (DESIGN.md, "Typing"), not at each key; fails_when=a
  // row is drawn while the reader types or before the rest ends, as a shorter rest or an answer to the first key draws
  // it, or the answer is not in at the rest's end, as a longer rest leaves it; no_claim=the time a reader's machine
  // takes
  test('a description typed key by key does not flash a result for each key: the list answers when the field rests', async ({
    page,
  }) => {
    // Arrange
    // The field's rest is a timer of the page: on a loaded Mac the keys came further apart than the rest, and the list
    // answered between them (#1109). The clock is installed before the page opens and held once the index is built, which
    // the dialog's request of the meaning file tells (an installed clock keeps no performance marks)
    await page.clock.install()
    await page.goto('/')
    const indexIsBuilt = page.waitForRequest((request) =>
      request.url().includes('search-meaning.bin.gz'),
    )
    await page.keyboard.press('Control+k')
    await indexIsBuilt
    await holdThePageClock(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    await expect(dialog.getByRole('option').first()).toBeVisible()
    await page.evaluate(() => {
      const list = document.querySelector('[data-blume-search-results]')
      const titles: string[] = []
      new MutationObserver(() => {
        const first = list?.querySelector('[role="option"]')?.textContent ?? ''
        // A first row that is the one before it is no change
        if (titles.at(-1) !== first) {
          titles.push(first)
        }
      }).observe(list ?? document.body, { childList: true, subtree: true })
      Object.assign(window, { shownFirst: titles })
    })

    // Act
    await dialog.getByRole('combobox').focus()
    // A reader's typing: a key every 40 ms of the page's clock, the clock turned between two keys only, so that a rest
    // shorter than the gap answers at each key, however slow the machine between them
    for (const [index, character] of [...QUESTION_TYPED].entries()) {
      // The first key comes at once, each later one 40 ms after the key before it
      if (index > 0) {
        await turnThePageClock(page, KEY_GAP_MS)
      }
      await page.keyboard.type(character)
    }
    // A millisecond before the field's rest ends, counted from the last key
    await turnThePageClock(page, FIELD_REST_MS - 1)
    const shownBeforeTheRestEnds = await page.evaluate(() =>
      Reflect.get(window, 'shownFirst'),
    )
    // The rest ends 150 ms after the last key, and the list answers the whole question, its last word marked in a row
    await turnThePageClock(page, 1)
    await expect(
      dialog.locator('mark', { hasText: /^icon/iu }).first(),
    ).toBeVisible()
    const shown = await page.evaluate(() => Reflect.get(window, 'shownFirst'))

    // Assert
    // Nothing was answered while the reader typed, nor until the field had rested its 150 ms
    expect(shownBeforeTheRestEnds).toEqual([])
    // Once the field rested, the list emptied and took the answer to the words typed: one answer (it was 12 and more)
    expect(shown.length).toBeLessThanOrEqual(2)
  })

  test('Enter pressed as the last key is typed opens the first result of the words typed, not of the list before them', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    const field = dialog.getByRole('combobox')
    // The index is in: a word is answered, then the field is emptied and the list of areas is back
    await field.fill('drawer')
    await expect(dialog.getByRole('group', { name: 'Results' })).toBeVisible()
    await field.fill('')
    await expect(dialog.getByRole('option')).toHaveCount(
      EXAMPLES.length + LIVE_AREA_ADDRESSES.length,
    )

    // Act
    // No wait between the last letter and Enter: the list is still the list of areas
    await dialog.getByRole('combobox').pressSequentially('drawer')
    await page.keyboard.press('Enter')

    // Assert
    await expect(page).toHaveURL(/\/atlas\/components\/drawer$/u)
  })

  test('the arrow keys scroll the list so that the selected row stands above the fade at its foot, never under it', async ({
    page,
  }) => {
    // Arrange
    // A short window: in a tall one the dialog holds every area and the list has nothing to scroll
    await page.setViewportSize({ width: 1280, height: 600 })
    await page.goto('/')
    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })
    const list = dialog.locator('[data-blume-search-results]')
    await expect(dialog.getByRole('option').first()).toBeVisible()

    // Act
    // Down the whole list of examples and areas, past the foot of the box
    for (
      let press = 0;
      press < EXAMPLES.length + LIVE_AREA_ADDRESSES.length - 1;
      press += 1
    ) {
      await page.keyboard.press('ArrowDown')
    }
    const gap = await list.evaluate((box) => {
      const selected = box.querySelector('[aria-selected="true"]')
      return (
        box.getBoundingClientRect().bottom -
        (selected?.getBoundingClientRect().bottom ?? 0)
      )
    })

    // Assert
    // The fade is 64px high: the row ends above it, give or take a pixel of rounding
    expect(gap).toBeGreaterThanOrEqual(63)
  })

  test('a label that stands alone heads its part with 12px above it, and the first line of the preview has none', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    await dialog.getByRole('combobox').fill('drawer')
    await expect(dialog.getByRole('option').first()).toHaveText(/^\s*Drawer\s/u)
    const margins = await dialog
      .locator('[data-blume-search-preview] [data-preview-line]')
      .evaluateAll((lines) =>
        lines.map((line) => ({
          kind: line.getAttribute('data-preview-line') ?? 'text',
          marginTop: getComputedStyle(line).marginTop,
        })),
      )

    // Assert
    expect(margins[0]?.marginTop).toBe('0px')
    const headings = margins
      .slice(1)
      .filter(({ kind }) => kind === 'heading')
      .map(({ marginTop }) => marginTop)
    // "Not the same as" and "Used for" at least, each with its 12px
    expect(headings.length).toBeGreaterThanOrEqual(2)
    expect([...new Set(headings)]).toEqual(['12px'])
  })

  test('the filter chips come after the list in the page, so that the Tab key meets them where the eye does', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    await dialog.getByRole('combobox').fill('drawer')
    const chips = dialog.locator('[data-blume-search-filters]')
    await expect(chips.getByRole('button').first()).toBeVisible()
    const order = await chips.evaluate((element) => {
      const list = document.querySelector('[data-blume-search-results]')
      return {
        isAfterTheList: Boolean(
          list &&
          list.compareDocumentPosition(element) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ),
        isBelowTheList:
          element.getBoundingClientRect().top >=
          (list?.getBoundingClientRect().bottom ?? Infinity) - 1,
      }
    })

    // Assert
    expect(order).toEqual({ isAfterTheList: true, isBelowTheList: true })
  })
})

// The screens that a finger is the reader's pointer on: a phone, which is a mobile browser, and a tablet
for (const screen of [
  { name: 'a phone', width: 390, height: 844, isPhone: true },
  { name: 'a tablet 768 px wide', width: 768, height: 1024, isPhone: false },
]) {
  test.describe(screen.name, () => {
    test.use({
      viewport: { width: screen.width, height: screen.height },
      hasTouch: true,
      isMobile: screen.isPhone,
    })

    test(`on ${screen.name} the list of areas before a word is typed shows that it goes on: the last row seen stands faded under the fade at its foot (#807, pr743-wd-101)`, async ({
      page,
    }) => {
      // Arrange
      await page.goto('/')
      await page
        .locator('[data-blume-header]')
        .getByRole('button', { name: 'Search' })
        .tap()
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })
      const list = dialog.locator('[data-blume-search-results]')
      await expect(dialog.getByRole('option').first()).toBeVisible()

      // Act
      const foot = await list.evaluate((box) => {
        const fade = Number.parseFloat(getComputedStyle(box, '::after').height)
        const bottom = box.getBoundingClientRect().bottom
        // The letters of a line stand in the middle third of its box
        const letters = [...box.querySelectorAll('[role="option"]')].flatMap(
          (row) =>
            [...row.querySelectorAll('span.flex-1 > span')].flatMap((line) =>
              [...line.getClientRects()].map((rect) => ({
                top: rect.top + rect.height / 3,
                bottom: rect.bottom - rect.height / 3,
              })),
            ),
        )
        // How much of a line the fade covers at a height, from 0 (clear) to 1 (hidden)
        const covered = (y: number) =>
          Math.min(1, Math.max(0, (y - (bottom - fade)) / fade))
        // The last line whose letters are seen at their top: a line further down is hidden under the fade
        const lastSeen = letters
          .filter((line) => covered(line.top) < 0.8)
          .at(-1)
        return {
          scrolls: box.scrollHeight > box.clientHeight,
          coveredThroughTheMiddle: covered(
            ((lastSeen?.top ?? bottom) + (lastSeen?.bottom ?? bottom)) / 2,
          ),
        }
      })

      // Assert
      expect(foot.scrolls).toBe(true)
      // The last row seen is faded through the middle of its letters by a quarter or more: it does not read as the last
      expect(foot.coveredThroughTheMiddle).toBeGreaterThanOrEqual(0.25)
    })

    test(`on ${screen.name} every result that "All" counts is a row that a finger scrolls to and opens (#807)`, async ({
      page,
    }) => {
      // Arrange
      await page.goto('/')
      await page
        .locator('[data-blume-header]')
        .getByRole('button', { name: 'Search' })
        .tap()
      await searchIsBuilt(page)
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })
      const all = dialog
        .locator('[data-blume-search-filters]')
        .getByRole('button', { name: /^All \d+$/u })
      const rows = dialog.locator(
        '[data-blume-search-results] a[role="option"]:not([data-blume-search-browse])',
      )
      await dialog.getByRole('combobox').fill('button')
      await expect(all).toBeVisible()
      const allCount = Number((await all.innerText()).replace(/\D/gu, ''))

      // Act
      await expect(rows).toHaveCount(allCount)
      const last = rows.last()
      const lastAddress = await last.getAttribute('href')
      await last.scrollIntoViewIfNeeded()

      // Assert
      expect(allCount).toBeGreaterThan(12)
      await expect(last).toBeInViewport()

      // Act
      await last.tap()

      // Assert
      await expect(page).toHaveURL(new RegExp(`${lastAddress ?? ''}$`, 'u'))
    })

    test(`on ${screen.name} every control of the open dialog, with results, is a target that a finger presses over 44 by 44 px`, async ({
      page,
    }) => {
      // Arrange
      await page.goto('/')
      await page
        .locator('[data-blume-header]')
        .getByRole('button', { name: 'Search' })
        .tap()
      await searchIsBuilt(page)
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })
      await dialog.getByRole('combobox').fill('drawer')
      await expect(dialog.getByRole('option').first()).toBeVisible()
      await expect(
        dialog.getByRole('button', { name: 'Components' }),
      ).toBeVisible()

      // Act
      const areas = await measureHitAreas(dialog)

      // Assert
      // The field, the Close control, the filter chips and the rows are all there to be judged
      expect(areas.length).toBeGreaterThan(8)
      expect(
        areas
          .filter((area) => !area.isEnough)
          .map(
            (area) =>
              `${area.target}: ${String(area.hit.width)}x${String(area.hit.height)}`,
          ),
      ).toEqual([])
    })

    test(`on ${screen.name} every control of the open dialog, before a word is typed, is a target that a finger presses over 44 by 44 px`, async ({
      page,
    }) => {
      // Arrange
      await page.goto('/')
      await page
        .locator('[data-blume-header]')
        .getByRole('button', { name: 'Search' })
        .tap()
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })
      await expect(dialog.getByRole('option').first()).toBeVisible()

      // Act
      const areas = await measureHitAreas(dialog)

      // Assert
      expect(areas.length).toBeGreaterThan(LIVE_AREA_ADDRESSES.length)
      expect(
        areas
          .filter((area) => !area.isEnough)
          .map(
            (area) =>
              `${area.target}: ${String(area.hit.width)}x${String(area.hit.height)}`,
          ),
      ).toEqual([])
    })

    test(`on ${screen.name} every control of the miss state is a target that a finger presses over 44 by 44 px`, async ({
      page,
    }) => {
      // Arrange
      await page.goto('/')
      await page
        .locator('[data-blume-header]')
        .getByRole('button', { name: 'Search' })
        .tap()
      await searchIsBuilt(page)
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })
      await dialog.getByRole('combobox').fill(MISS_QUERY)
      await expect(dialog.locator('[data-blume-search-miss]')).toBeVisible()

      // Act
      const areas = await measureHitAreas(dialog)

      // Assert
      // The field, the Close control and every area
      expect(areas).toHaveLength(LIVE_AREA_ADDRESSES.length + 2)
      expect(
        areas
          .filter((area) => !area.isEnough)
          .map(
            (area) =>
              `${area.target}: ${String(area.hit.width)}x${String(area.hit.height)}`,
          ),
      ).toEqual([])
    })

    test(`on ${screen.name} a tap on Close shuts the dialog and frees the page to scroll`, async ({
      page,
    }) => {
      // Arrange
      await page.goto('/')
      await page
        .locator('[data-blume-header]')
        .getByRole('button', { name: 'Search' })
        .tap()
      await searchIsBuilt(page)
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })
      await dialog.getByRole('combobox').fill('drawer')
      await expect(page.locator('html')).toHaveAttribute(
        'data-blume-search-dialog-open',
        '',
      )

      // Act
      await dialog.getByRole('button', { name: 'Close' }).tap()

      // Assert
      await expect(dialog).toBeHidden()
      await expect(page.locator('html')).not.toHaveAttribute(
        'data-blume-search-dialog-open',
        '',
      )
    })

    test(`on ${screen.name} a tap on an area of the miss state opens that area`, async ({
      page,
    }) => {
      // Arrange
      await page.goto('/')
      await page
        .locator('[data-blume-header]')
        .getByRole('button', { name: 'Search' })
        .tap()
      await searchIsBuilt(page)
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })
      await dialog.getByRole('combobox').fill(MISS_QUERY)
      const area = dialog
        .locator('[data-blume-search-miss]')
        .getByRole('link', { name: /^Components/u })
      await expect(area).toBeVisible()
      expect((await hitAreaOf(area))?.isEnough).toBe(true)

      // Act
      await area.tap()

      // Assert
      await expect(page).toHaveURL(/\/atlas\/components$/u)
    })

    test(`on ${screen.name} no row of the page can be read beside or under the dialog: its brightest text reaches 1.3:1 against its ground at most`, async ({
      page,
    }) => {
      // Arrange
      await page.goto('/atlas/components/drawer')
      await page
        .locator('[data-blume-header]')
        .getByRole('button', { name: 'Search' })
        .tap()
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })
      await expect(dialog.getByRole('option').first()).toBeVisible()
      const box = await dialog.boundingBox()
      // A dialog that is not open has no box to measure
      if (box === null) {
        throw new Error('the dialog has no box')
      }

      // Act
      // What a reader sees of the page: the picture of the window outside the dialog and its border
      const contrast = await contrastOutside(page, {
        x: box.x - 3,
        y: box.y - 3,
        width: box.width + 6,
        height: box.height + 6,
      })

      // Assert
      expect(contrast).toBeLessThanOrEqual(1.3)
    })

    test(`on ${screen.name} the filter chips are one row of 44px that a finger moves sideways`, async ({
      page,
    }) => {
      // Arrange
      await page.goto('/')
      await page
        .locator('[data-blume-header]')
        .getByRole('button', { name: 'Search' })
        .tap()
      await searchIsBuilt(page)
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })

      // Act
      await dialog.getByRole('combobox').fill('drawer')
      const chips = dialog.locator('[data-blume-search-filters]')
      await expect(chips.getByRole('button').first()).toBeVisible()
      const row = await chips.evaluate((element) => {
        const buttons = [...element.querySelectorAll('button')]
        return {
          wrap: getComputedStyle(element).flexWrap,
          tops: [
            ...new Set(
              buttons.map((button) =>
                Math.round(button.getBoundingClientRect().top),
              ),
            ),
          ].length,
          heights: [
            ...new Set(
              buttons.map((button) =>
                Math.round(button.getBoundingClientRect().height),
              ),
            ),
          ],
          boxHeight: Math.round(element.getBoundingClientRect().height),
          movesSideways: element.scrollWidth > element.clientWidth,
          fade: getComputedStyle(element, '::after').position,
        }
      })

      // Assert
      expect(row).toEqual({
        wrap: 'nowrap',
        tops: 1,
        heights: [44],
        boxHeight: 61,
        movesSideways: true,
        fade: 'sticky',
      })
    })

    test(`on ${screen.name} the dialog stays inside the window and keeps its 480px with results, since a soft keyboard covers the lower part of a touch window`, async ({
      page,
    }) => {
      // Arrange
      await page.goto('/')
      await page
        .locator('[data-blume-header]')
        .getByRole('button', { name: 'Search' })
        .tap()
      await searchIsBuilt(page)
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })

      // Act
      await dialog.getByRole('combobox').fill('a')
      await expect(dialog.getByRole('option').first()).toBeVisible()
      const box = await dialog.boundingBox()

      // Assert
      const room = roomInside(box, screen)
      // Firefox lays the 480px out as 479.99999
      expect(Math.round(room.height)).toBe(480)
      expect(
        Math.min(room.left, room.top, room.right, room.bottom),
      ).toBeGreaterThanOrEqual(0)
    })

    test(`on ${screen.name} the dialog shows no key cap or key hint, which name keys that a finger has not`, async ({
      page,
    }) => {
      // Arrange
      await page.goto('/')

      // Act
      await page
        .locator('[data-blume-header]')
        .getByRole('button', { name: 'Search' })
        .tap()
      await searchIsBuilt(page)
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })
      await dialog.getByRole('combobox').fill('drawer')
      await expect(dialog.getByRole('option').first()).toBeVisible()

      // Assert
      await expect(dialog.locator('kbd:visible')).toHaveCount(0)
    })

    // protects=on a touch screen every area of an answer is in reach and the row says that more lies beyond (#537);
    // fails_when=the row loses its fade while chips lie past its end, or the fade still covers the last chip at the end;
    // no_claim=how a finger moves the row, which the browser does
    test(`on ${screen.name} the row of chips fades at its end while more lie beyond, and at its end the last chip stands clear of the fade`, async ({
      page,
    }) => {
      // Arrange
      await page.goto('/')
      await page
        .locator('[data-blume-header]')
        .getByRole('button', { name: 'Search' })
        .tap()
      await searchIsBuilt(page)
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })
      // "a" is in nearly every page, so that its chips are more than the row shows
      await dialog.getByRole('combobox').fill('a')
      const chips = dialog.locator('[data-blume-search-filters]')
      await expect(chips.getByRole('button').first()).toBeVisible()

      // Act
      const atRest = await chips.evaluate(chipRowOf)
      await chips.evaluate((row) => {
        row.scrollTo({ left: row.scrollWidth, behavior: 'instant' })
      })
      const atTheEnd = await chips.evaluate(chipRowOf)

      // Assert
      expect(atRest).toEqual({
        heights: [44],
        lines: 1,
        hasMoreBeyond: true,
        isLastChipClearOfTheFade: false,
      })
      expect(atTheEnd).toEqual({
        heights: [44],
        lines: 1,
        hasMoreBeyond: false,
        isLastChipClearOfTheFade: true,
      })
    })
  })
}

test.describe(
  'the search dialog with a mouse and a keyboard: one current row, a whole preview and the areas of a miss in even rows',
  { tag: '@desktop' },
  () => {
    test.use({ viewport: { width: 1280, height: 800 } })

    test('after the arrows choose the third row and the Tab key leaves the field, the row with the focus is the one filled and previewed, and Enter would open it', async ({
      page,
    }) => {
      // Arrange
      await page.goto('/')
      await page
        .locator('[data-blume-header]')
        .getByRole('button', { name: 'Search' })
        .click()
      await searchIsBuilt(page)
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })
      await dialog.getByRole('combobox').fill('drawer')
      // The results of the word, not the list of areas that stands before a word is typed
      await expect(dialog.getByRole('option').first()).toHaveText(
        /^\s*Drawer\s/u,
      )
      await page.keyboard.press('ArrowDown')
      await page.keyboard.press('ArrowDown')
      await expect(dialog.getByRole('option').nth(2)).toHaveAttribute(
        'aria-selected',
        'true',
      )

      // Act
      // Firefox stops once on the list's own box, which scrolls, before the first row: the Tab key goes on to a row
      const isOnARow = async (): Promise<boolean> =>
        page.evaluate(
          () => document.activeElement?.getAttribute('role') === 'option',
        )
      // Press Tab until a row has the focus, at most three times
      for (let stops = 0; stops < 3 && !(await isOnARow()); stops += 1) {
        await pressTab(page)
      }

      // Assert
      const thirdRow = dialog.getByRole('option').nth(2)
      const thirdId = await thirdRow.getAttribute('id')
      const current = dialog.locator('[role="option"][aria-selected="true"]')
      await expect(current).toHaveCount(1)
      const focusedId = await page.evaluate(() => document.activeElement?.id)
      expect(focusedId).toBe(thirdId)
      await expect(current).toHaveAttribute('id', thirdId ?? '')
      // The pane shows the page of the row that has the focus
      const rowTitle = await current.locator('.truncate').first().textContent()
      await expect(
        dialog.locator('[data-blume-search-preview] h3'),
      ).toContainText((rowTitle ?? '').trim().slice(0, 12))
    })

    test('the first Escape closes the dialog even with a query typed, clears the query for the next open, and restores focus to the opener', async ({
      page,
    }) => {
      // Arrange
      await page.goto('/')
      const headerOpener = page
        .locator('[data-blume-header]')
        .getByRole('button', { name: 'Search' })
      await headerOpener.click()
      await searchIsBuilt(page)
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })
      const field = dialog.getByRole('combobox')
      await field.fill('drawer')
      await expect(dialog.getByRole('option').first()).toHaveText(
        /^\s*Drawer\s/u,
      )

      // Act
      await page.keyboard.press('Escape')

      // Assert
      await expect(dialog).toBeHidden()
      await expect(headerOpener).toBeFocused()

      // Act
      await headerOpener.click()

      // Assert
      await expect(dialog).toBeVisible()
      await expect(field).toHaveValue('')
      await page.keyboard.press('Escape')
      await expect(dialog).toBeHidden()

      // Act
      const homeOpener = page.locator('[data-open-search]').first()
      await homeOpener.click()
      await expect(dialog).toBeVisible()
      await field.fill('modal')
      await page.keyboard.press('Escape')

      // Assert
      await expect(dialog).toBeHidden()
      await expect(homeOpener).toBeFocused()
    })

    test('opening the dialog by clicking the home search field keeps the first row selected even when the resting pointer sits over a lower row', async ({
      page,
    }) => {
      // Arrange
      await page.goto('/')
      // A row that slides under the resting pointer gets the pointer's boundary event when the browser next updates what
      // the pointer is over (Chromium within a frame or two, Firefox and WebKit later): that is the moment a stray
      // selection would happen, so the test counts the rows that got it and waits for one
      await page.evaluate(() => {
        Reflect.set(window, 'rowsThePointerCameOver', 0)
        document.addEventListener(
          'pointerover',
          (event) => {
            // Only a row of the results counts
            if (
              event.target instanceof Element &&
              event.target.closest('[role="option"]') !== null
            ) {
              const counted: unknown = Reflect.get(
                window,
                'rowsThePointerCameOver',
              )
              Reflect.set(window, 'rowsThePointerCameOver', Number(counted) + 1)
            }
          },
          { capture: true },
        )
      })
      const homeOpener = page.locator('[data-open-search]').first()
      const openerBox = await homeOpener.boundingBox()
      // Home page search field must be visible to click
      if (openerBox === null) {
        throw new Error('The home search field has no box.')
      }

      // Act
      await page.mouse.move(
        openerBox.x + openerBox.width / 2,
        openerBox.y + openerBox.height / 2,
      )
      await page.mouse.click(
        openerBox.x + openerBox.width / 2,
        openerBox.y + openerBox.height / 2,
      )
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })
      await expect(dialog.getByRole('option').first()).toBeVisible()
      await expect
        .poll(async () =>
          page.evaluate(() =>
            Number(Reflect.get(window, 'rowsThePointerCameOver')),
          ),
        )
        .toBeGreaterThan(0)

      // Assert
      await expect(dialog.getByRole('option').first()).toHaveAttribute(
        'aria-selected',
        'true',
      )
      await expect(
        dialog.locator('[role="option"][aria-selected="true"]'),
      ).toHaveCount(1)
    })

    test('the preview of every result under "drawer" opens on the first word of its definition, never on the tail of a line ("…shows.", "…usually opened from…")', async ({
      page,
    }) => {
      // Arrange
      await page.goto('/')
      await page
        .locator('[data-blume-header]')
        .getByRole('button', { name: 'Search' })
        .click()
      await searchIsBuilt(page)
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })
      await dialog.getByRole('combobox').fill('drawer')
      await expect(dialog.getByRole('option').first()).toHaveText(
        /^\s*Drawer\s/u,
      )
      // Every result: the closing link to browse the areas has no page to preview
      const rows = dialog.locator(
        '[role="option"]:not([data-blume-search-browse])',
      )
      const firstLines: string[] = []

      // Act
      // Each result in turn: the pane shows its page, and its first line is read
      for (let index = 0; index < (await rows.count()); index += 1) {
        await rows.nth(index).hover()
        // The read waits for the page's answer to the hover: the first line of the row's preview (#1081)
        await pageHasAnswered(page)
        firstLines.push(
          (await dialog
            .locator('[data-blume-search-preview] [data-preview-line]')
            .first()
            .textContent()) ?? '',
        )
      }

      // Assert
      expect(firstLines.length).toBeGreaterThan(8)
      expect(firstLines.filter((line) => line.startsWith('…'))).toEqual([])
    })
  },
)

// One test for each of the two windows where the areas of a miss stand in more than one column
for (const width of [768, 1280] as const) {
  test(`at ${String(width)}px the areas of a search that finds nothing stand in rows where none is alone, though thirteen areas do not divide by the columns`, async ({
    page,
  }) => {
    // Arrange
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    await page
      .locator('[data-blume-header]')
      .getByRole('button', { name: 'Search' })
      .click()
    await searchIsBuilt(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    await dialog.getByRole('combobox').fill(MISS_QUERY)
    await expect(dialog.locator('[data-blume-search-miss]')).toBeVisible()
    const tops = await dialog
      .locator('.miss-areas a')
      .evaluateAll((tiles) =>
        tiles.map((tile) => Math.round(tile.getBoundingClientRect().top)),
      )
    const perRow = [...Map.groupBy(tops, (top) => top).values()].map(
      (row) => row.length,
    )

    // Assert
    expect(tops).toHaveLength(LIVE_AREA_ADDRESSES.length)
    // More than one tile to a row, and no row of one
    expect(Math.max(...perRow)).toBeGreaterThan(1)
    expect(perRow.filter((count) => count === 1)).toEqual([])
  })
}

/**
 * The style a picture of the row of chips is taken with: both fades solid red, their opacity left as it is, so that the
 * start fade shows only once the row has moved, as the reader sees it.
 */
const FADES_IN_RED =
  '[data-blume-search-filters]::before, [data-blume-search-filters]::after { background: rgb(255 0 0) !important; }'

/** How far the site's focus mark reaches past a control: its 2px offset and its 2px width (theme.css, `:focus-visible`). */
const RING_REACH_PX = 4

/** A run of columns of a picture of the row of chips, in px from the row's left edge; `to` is the column after its last. */
interface ColumnRun {
  readonly from: number
  readonly to: number
}

/**
 * Photographs the row of chips with its fades painted red and reads, along the row's middle line, the runs of columns
 * where the red reached the screen: the fades' painted boxes, read from the picture and not from a model of the style.
 *
 * @param page - The page with the dialog open.
 * @param row - The row of chips.
 * @returns The picture's width and the red runs, from left to right.
 */
async function paintedFadesOf(
  page: Page,
  row: Locator,
): Promise<{ width: number; reds: ColumnRun[] }> {
  // The start fade's opacity follows the row's scroll timeline, which a picture taken with animations disabled cancels
  const picture = await paintedPictureOf(page, row, FADES_IN_RED, 'allow')
  const middle = Math.floor(picture.height / 2)
  const reds: ColumnRun[] = []
  // Each column of the middle line
  for (let column = 0; column < picture.width; column += 1) {
    const [red, green, blue] = colourAt(picture, column, middle)
    // A column the red did not reach: the row's greys and white hold none of it
    if (red - Math.max(green, blue) <= 48) {
      continue
    }
    const last = reds.at(-1)
    // A red column goes on the run before it, or starts a run of its own
    if (last?.to === column) {
      reds[reds.length - 1] = { from: last.from, to: column + 1 }
    } else {
      reds.push({ from: column, to: column + 1 })
    }
  }
  return { width: picture.width, reds }
}

/**
 * Reads the span of a chip with the reach of its ring, in px from the row's left edge, as the picture of the row counts
 * them. Runs in the page.
 *
 * @param row - The row of chips.
 * @param chip - Which chip, and how far its ring reaches.
 * @param chip.selector - A selector of the chip inside the row, or `null` for the focused chip.
 * @param chip.reach - The reach of its ring when it has none of its own on screen, or `null` to read its outline.
 * @returns The chip's words and its span with its ring, or `null` when no such chip is in the row.
 */
function ringSpanOf(
  row: Element,
  chip: { selector: string | null; reach: number | null },
): { chip: string; from: number; to: number } | null {
  const element =
    chip.selector === null
      ? document.activeElement
      : row.querySelector(chip.selector)
  // No chip of the row has the focus, or none matches
  if (element === null || element === row || !row.contains(element)) {
    return null
  }
  const style = getComputedStyle(element)
  const reach =
    chip.reach ??
    Number.parseFloat(style.outlineOffset) +
      Number.parseFloat(style.outlineWidth)
  const box = element.getBoundingClientRect()
  const left = row.getBoundingClientRect().left
  return {
    chip: (element.textContent ?? '').trim().replaceAll(/\s+/gu, ' '),
    from: box.left - reach - left,
    to: box.right + reach - left,
  }
}

/**
 * Names a span that a red run of the painted fades overlaps by more than a pixel: a row that stands on a fraction of a
 * pixel is photographed from the whole pixel next to it.
 *
 * @param span - A chip's span with its ring.
 * @param reds - The red runs of the picture.
 * @returns The chip's words with the overlapped runs, or `null` when the span is clear of them all.
 */
function overlapOf(
  span: { chip: string; from: number; to: number },
  reds: ColumnRun[],
): string | null {
  const overlapped = reds.filter(
    (run) => span.to > run.from + 1 && span.from < run.to - 1,
  )
  return overlapped.length === 0
    ? null
    : `${span.chip} (${span.from.toFixed(1)} to ${span.to.toFixed(1)}) under ${overlapped.map((run) => `${String(run.from)} to ${String(run.to)}`).join(', ')}`
}

/** Where a chip of the row stands: its words, its span in px from the row's left edge, and the window's point to press. */
interface ChipPlace {
  readonly words: string
  readonly from: number
  readonly to: number
  readonly rowLeft: number
  readonly middle: number
}

/**
 * Reads where each chip of the row stands. Runs in the page.
 *
 * @param row - The row of chips.
 * @returns Each chip's words, its span from the row's left edge, the row's left edge in the window and the chip's middle
 * line.
 */
function chipPlacesOf(row: Element): ChipPlace[] {
  const rowLeft = row.getBoundingClientRect().left
  return [...row.querySelectorAll('button')].map((chip) => {
    const box = chip.getBoundingClientRect()
    return {
      words: (chip.textContent ?? '').trim(),
      from: box.left - rowLeft,
      to: box.right - rowLeft,
      rowLeft,
      middle: box.top + box.height / 2,
    }
  })
}

/**
 * Finds the first chip that reaches into the painted end fade, and the point of it a press takes: a part that shows, or
 * a part under the fade, which lets a press through.
 *
 * @param chips - Where the chips stand.
 * @param reds - The red runs of the row's picture, the end fade last.
 * @returns The chip's words and the window's point to press.
 * @throws When no chip reaches into the end fade, which a row longer than its box always has.
 */
function pressOnTheChipCutAtTheEnd(
  chips: ChipPlace[],
  reds: ColumnRun[],
): { words: string; x: number; y: number } {
  const fadeFrom = reds.at(-1)?.from ?? 0
  const chip = chips.find((place) => place.to > fadeFrom)
  // A row whose chips all show has no chip for a press to bring in
  if (chip === undefined) {
    throw new Error('no chip reaches into the end fade')
  }
  return {
    words: chip.words,
    x: chip.rowLeft + Math.min(chip.from + 8, fadeFrom + 24),
    y: chip.middle,
  }
}

/**
 * Finds the last chip that reaches into the painted start fade, and the point of it a press takes.
 *
 * @param chips - Where the chips stand.
 * @param reds - The red runs of the row's picture, the start fade first.
 * @returns The chip's words and the window's point to press.
 * @throws When no chip reaches into the start fade, which a row at its end always has.
 */
function pressOnTheChipCutAtTheStart(
  chips: ChipPlace[],
  reds: ColumnRun[],
): { words: string; x: number; y: number } {
  const fadeTo = reds[0]?.to ?? 0
  const chip = chips.findLast((place) => place.from < fadeTo)
  // A row whose chips all show has no chip for a press to bring in
  if (chip === undefined) {
    throw new Error('no chip reaches into the start fade')
  }
  return {
    words: chip.words,
    x: chip.rowLeft + Math.max(chip.to - 8, fadeTo - 24),
    y: chip.middle,
  }
}

/**
 * Photographs the row and says whether the pressed chip, with the room of its ring, stands clear of the painted fades.
 *
 * @param page - The page with the dialog open.
 * @param row - The row of chips.
 * @returns `'clear'`, or the chip's words with the fades it stands under.
 */
async function pressedChipAgainstTheFades(
  page: Page,
  row: Locator,
): Promise<string> {
  const span = await row.evaluate(ringSpanOf, {
    selector: '[aria-pressed="true"]',
    reach: RING_REACH_PX,
  })
  const { reds } = await paintedFadesOf(page, row)
  // A row with no pressed chip has nothing to judge
  if (span === null) {
    return 'no pressed chip'
  }
  return overlapOf(span, reds) ?? 'clear'
}

// Each window a reader's mouse and keyboard meet the dialog in
for (const [width, height] of [
  [390, 844],
  [768, 1024],
  [1280, 800],
] as const) {
  test.describe(
    `the row of chips at ${String(width)}px`,
    { tag: '@desktop' },
    () => {
      test.use({ viewport: { width, height } })

      // protects=a chip cut at either edge of the row shows no letter at full ink outside a fade (pr610-dr-101,
      // pr610-mi-101, pr610-wd-101: both fades stood 12px inside the row's edges, inside its padding); fails_when=either
      // fade's painted box starts inside the row's edge, or the end fade covers the last chip at the row's end;
      // no_claim=the fades' gradients, which the style test holds
      test(`at ${String(width)}px each fade of the row of chips is painted from the row's own edge, and at the row's end the end fade stands after the last chip`, async ({
        page,
      }) => {
        // Arrange
        await page.goto('/')
        await page.keyboard.press('Control+k')
        await searchIsBuilt(page)
        const dialog = page.getByRole('dialog', { name: 'Search Design World' })
        // "a" is in nearly every page, so that its chips are more than the row shows
        await dialog.getByRole('combobox').fill('a')
        const row = dialog.locator('[data-blume-search-filters]')
        await expect(row.getByRole('button').nth(5)).toBeAttached()

        // Act
        const atRest = await paintedFadesOf(page, row)
        const middle = await row.evaluate((element) => {
          element.scrollLeft = Math.floor(
            (element.scrollWidth - element.clientWidth) / 2,
          )
          return element.scrollLeft
        })
        const moved = await paintedFadesOf(page, row)
        const lastChipEnd = await row.evaluate((element) => {
          element.scrollLeft = element.scrollWidth
          return (
            (element
              .querySelector('button:last-of-type')
              ?.getBoundingClientRect().right ?? 0) -
            element.getBoundingClientRect().left
          )
        })
        const atTheEnd = await paintedFadesOf(page, row)

        // Assert
        // The row moves far enough for its start fade to come in whole
        expect(middle).toBeGreaterThan(48)
        // At rest the end fade alone, painted to the row's end edge (a row that stands on a fraction of a pixel may
        // leave its last column too faint to count)
        expect(atRest.reds).toHaveLength(1)
        expect(atRest.width - (atRest.reds[0]?.to ?? 0)).toBeLessThanOrEqual(1)
        // Once the row has moved, the start fade from its start edge and the end fade to its end edge
        expect(moved.reds).toHaveLength(2)
        expect(moved.reds[0]?.from).toBeLessThanOrEqual(1)
        expect(moved.width - (moved.reds[1]?.to ?? 0)).toBeLessThanOrEqual(1)
        // At the row's end the start fade from its start edge, and the end fade after the last chip
        expect(atTheEnd.reds).toHaveLength(2)
        expect(atTheEnd.reds[0]?.from).toBeLessThanOrEqual(1)
        expect(atTheEnd.reds[1]?.from).toBeGreaterThanOrEqual(lastChipEnd)
      })

      // Each way through the row, a test of its own: Tab from the first chip to the last, and Shift+Tab from the last back
      // to the first, which walked one after the other in one test took 22.3 s of its 30 s in WebKit at 1280px (#1061)
      for (const { key, from, keyWords } of [
        { key: 'on', from: 'first', keyWords: 'Tab' },
        { key: 'back', from: 'last', keyWords: 'Shift+Tab' },
      ] as const) {
        // protects=the keyboard brings each chip whole into view with its double ring clear of both fades (pr610-vl-102:
        // the fades reached 44px in while a chip's ring stopped 32px from the edge, so the fade's end dimmed the ring and
        // the chip); fails_when=a chip that Tab, or Shift+Tab in the other test, reaches has its ring under a painted
        // fade; no_claim=a finger's row, which has no Tab key
        test(`at ${String(width)}px every chip that ${keyWords} brings into view from the ${from} chip on has its ring clear of the painted fades`, async ({
          page,
        }) => {
          // Arrange
          await page.goto('/')
          await page.keyboard.press('Control+k')
          await searchIsBuilt(page)
          const dialog = page.getByRole('dialog', {
            name: 'Search Design World',
          })
          // "a" is in nearly every page, so that its chips are more than the row shows
          await dialog.getByRole('combobox').fill('a')
          const row = dialog.locator('[data-blume-search-filters]')
          const chips = row.getByRole('button')
          await expect(chips.nth(5)).toBeAttached()
          const count = await chips.count()
          // The walk starts on the chip at its own end of the row, as a walk there and back turned at the last chip
          await (from === 'first' ? chips.first() : chips.last()).focus()

          // Act
          const overlaps: (string | null)[] = []
          // The fades are painted alike wherever the row stands alike, so each place of the row is photographed once
          const fadesAtPlace = new Map<number, ColumnRun[]>()
          // Each chip in turn to the other end of the row
          for (let step = 1; step < count; step += 1) {
            await pressTab(page, key)
            const span = await row.evaluate(ringSpanOf, {
              selector: null,
              reach: null,
            })
            const place = await row.evaluate((element) => element.scrollLeft)
            const reds =
              fadesAtPlace.get(place) ?? (await paintedFadesOf(page, row)).reds
            fadesAtPlace.set(place, reds)
            overlaps.push(
              span === null
                ? `step ${String(step)}: no chip`
                : overlapOf(span, reds),
            )
          }

          // Assert
          expect(count).toBeGreaterThan(5)
          expect(overlaps.filter((overlap) => overlap !== null)).toEqual([])
        })
      }

      // protects=a press on a chip cut by a fade brings it whole into view, clear of the fade with the room of its ring
      // (pr610-vl-102: after a press Components 27 stood 32px from the edge, under the fade's end); fails_when=the chip
      // that a press selects stands under a painted fade, at the row's end or at its start; no_claim=where a finger's
      // swipe leaves the row
      test(`at ${String(width)}px a chip that a press brings into view stands with the reach of its ring clear of the painted fades`, async ({
        page,
      }) => {
        // Arrange
        await page.goto('/')
        await page.keyboard.press('Control+k')
        await searchIsBuilt(page)
        const dialog = page.getByRole('dialog', { name: 'Search Design World' })
        // "a" is in nearly every page, so that its chips are more than the row shows
        await dialog.getByRole('combobox').fill('a')
        const row = dialog.locator('[data-blume-search-filters]')
        await expect(row.getByRole('button').nth(5)).toBeAttached()

        // Act
        const chipsAtRest = await row.evaluate(chipPlacesOf)
        const fadesAtRest = await paintedFadesOf(page, row)
        const cutAtTheEnd = pressOnTheChipCutAtTheEnd(
          chipsAtRest,
          fadesAtRest.reds,
        )
        await page.mouse.click(cutAtTheEnd.x, cutAtTheEnd.y)
        await expect(row.locator('[aria-pressed="true"]')).toHaveText(
          cutAtTheEnd.words,
        )
        const atTheEnd = await pressedChipAgainstTheFades(page, row)
        await row.evaluate((element) => {
          element.scrollLeft = element.scrollWidth
        })
        const chipsAtTheEnd = await row.evaluate(chipPlacesOf)
        const fadesAtTheEnd = await paintedFadesOf(page, row)
        const cutAtTheStart = pressOnTheChipCutAtTheStart(
          chipsAtTheEnd,
          fadesAtTheEnd.reds,
        )
        await page.mouse.click(cutAtTheStart.x, cutAtTheStart.y)
        await expect(row.locator('[aria-pressed="true"]')).toHaveText(
          cutAtTheStart.words,
        )
        const atTheStart = await pressedChipAgainstTheFades(page, row)

        // Assert
        expect({ atTheEnd, atTheStart }).toEqual({
          atTheEnd: 'clear',
          atTheStart: 'clear',
        })
      })
    },
  )
}

/**
 * Waits until the search dialog has answered the words in its field: no typed query waits for the field to rest, and no
 * answer is on its way (the dialog's own `settleTimer` and `answer`). Until then the list on screen answers the words
 * before, and every list ends with the link to browse the Atlas, so a read of the last row passed on the list of
 * "drawer", and the press on it came as the answer to the long question replaced the list 150ms after the field was
 * filled: the press went to no row, and the page stayed where it was (Firefox on Linux, one run in ten, #850).
 *
 * The test of the link that ends every list calls it after each query it types.
 *
 * @param dialog - The search dialog.
 * @returns Nothing, once the list on screen answers the words in the field.
 */
async function answerOfTheWordsTyped(dialog: Locator): Promise<void> {
  await expect
    .poll(async () =>
      dialog.evaluate((element) => {
        const dialogHost = element.closest('blume-search')
        return (
          dialogHost !== null &&
          Reflect.get(dialogHost, 'settleTimer') === undefined &&
          Reflect.get(dialogHost, 'answer') === undefined
        )
      }),
    )
    .toBe(true)
}

/**
 * Makes every way to the clipboard fail in the page, in every browser alike, before its scripts run: the asynchronous
 * Clipboard API rejects both its writes, as a refused permission does, and the old copy command does nothing.
 *
 * @param page - The page, before it goes to the address.
 */
async function refuseTheClipboard(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const refuse = async (): Promise<never> => {
      throw new DOMException('Write permission denied.', 'NotAllowedError')
    }
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { write: refuse, writeText: refuse },
    })
    document.execCommand = () => false
  })
}

// Each window a reader's mouse and keyboard meet an entry page in
for (const [width, height] of [
  [390, 844],
  [768, 1024],
  [1280, 800],
] as const) {
  test.describe(
    `a copy of the page that failed at ${String(width)}px`,
    { tag: '@desktop' },
    () => {
      test.use({ viewport: { width, height } })

      // protects=a reader whose browser refuses the clipboard still gets the page's text (#485, design review D22 rule 1:
      // on a copy failure the text appears on the spot, selected, with a line asking the reader to copy it by hand);
      // fails_when="Copy page" only flashes "Copy failed", the Markdown is not selected whole in a focused field, the dialog
      // leaves the window, a control of it is under a mouse's 40px, or it moves as it opens;
      // no_claim=a touch screen's long press, which no headless browser makes
      test(`at ${String(width)}px a copy the browser refuses opens the page's Markdown on the spot, selected whole, under a line that asks the reader to copy it by hand`, async ({
        page,
      }) => {
        // Arrange
        await refuseTheClipboard(page)
        // Blume's flash of the label stands for a timer of 1.5 s, which the test holds from the page's first moment: on
        // the wall's clock a stall of a second and a gap of an expect's looks can pass the flash (#716, #1081)
        await page.clock.install()
        await page.goto('/atlas/components/drawer')
        await holdThePageClock(page)
        const markdown = await (
          await page.request.get('/atlas/components/drawer.md')
        ).text()
        const copyPage = page.locator(
          '[data-entry-actions] [data-blume-copy-page]',
        )

        // Act
        await copyPage.click()

        // Assert
        const dialog = page.getByRole('dialog', {
          name: 'Copy the page by hand',
        })
        const field = dialog.getByRole('textbox', {
          name: "The page's Markdown",
        })
        await expect(copyPage).toHaveText('Copy failed')
        await expect(
          dialog.getByText(
            'The page could not be copied for you. Its Markdown is selected below: copy it by hand.',
          ),
        ).toBeVisible()
        await expect(field).toBeVisible()
        await expect(field).toBeFocused()
        expect(markdown).toContain('Escape closes the drawer.')
        await expect(field).toHaveValue(markdown)
        expect(
          await field.evaluate((element) =>
            element instanceof HTMLTextAreaElement
              ? [element.selectionStart, element.selectionEnd]
              : [],
          ),
        ).toEqual([0, markdown.length])
        // The field shows the Markdown's first lines, where a selection would have scrolled it to its end
        expect(await field.evaluate((element) => element.scrollTop)).toBe(0)
        // The dialog stands inside the window, in its middle
        const box = await dialog.boundingBox()
        expect(box !== null && box.x >= 0 && box.y >= 0).toBe(true)
        expect(
          box !== null &&
            box.x + box.width <= width &&
            box.y + box.height <= height,
        ).toBe(true)
        expect(
          box === null ? width : Math.abs(width - box.width - 2 * box.x),
        ).toBeLessThanOrEqual(1)
        expect(
          await dialog.evaluate(
            (element) => element.getAnimations({ subtree: true }).length,
          ),
        ).toBe(0)
        expect(
          (await measureHitAreas(dialog, { minimum: MOUSE_TARGET_PX }))
            .filter((area) => !area.isEnough)
            .map(
              (area) =>
                `${area.target}: ${String(area.hit.width)}x${String(area.hit.height)}`,
            ),
        ).toEqual([])
      })

      // protects=the dialog lets the reader go back to where they were (#485); fails_when=Escape leaves the dialog open,
      // or the focus lands anywhere but "Copy page"; no_claim="Close", which the dialog's own form closes the same way
      test(`at ${String(width)}px Escape closes the dialog of a copy that failed and gives the focus back to "Copy page"`, async ({
        page,
      }) => {
        // Arrange
        await refuseTheClipboard(page)
        await page.goto('/atlas/components/drawer')
        const copyPage = page.locator(
          '[data-entry-actions] [data-blume-copy-page]',
        )
        await copyPage.click()
        const dialog = page.getByRole('dialog', {
          name: 'Copy the page by hand',
        })
        await expect(dialog.getByRole('textbox')).toBeFocused()

        // Act
        await page.keyboard.press('Escape')

        // Assert
        await expect(dialog).toBeHidden()
        await expect(copyPage).toBeFocused()
      })

      // protects=a reader whose Markdown did not load is told so and can reach it at its own address (#485); fails_when=the
      // dialog offers an empty field or no link to the page's `.md` address; no_claim=why the load failed
      test(`at ${String(width)}px a copy whose Markdown did not load says so and links the Markdown at its own address`, async ({
        page,
      }) => {
        // Arrange
        await page.route('**/atlas/components/drawer.md', async (route) => {
          await route.fulfill({ status: 500, body: '' })
        })
        await page.goto('/atlas/components/drawer')
        const copyPage = page.locator(
          '[data-entry-actions] [data-blume-copy-page]',
        )

        // Act
        await copyPage.click()
        const dialog = page.getByRole('dialog', {
          name: 'Copy the page by hand',
        })
        await expect(dialog).toBeVisible()

        // Assert
        await expect(
          dialog.getByText(
            'The page could not be copied for you, and its Markdown did not load. Open it at its own address and copy it from there.',
          ),
        ).toBeVisible()
        await expect(
          dialog.getByRole('link', { name: "Open the page's Markdown" }),
        ).toHaveAttribute('href', '/atlas/components/drawer.md')
        await expect(dialog.getByRole('textbox')).toHaveCount(0)
      })
    },
  )
}
