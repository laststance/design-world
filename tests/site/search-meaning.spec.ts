import { gzipSync } from 'node:zlib'

import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

import { holdThePageClock, turnThePageClock } from './page-clock.ts'

/** The address of the file the dialog fetches beside its index: the table of word vectors and the entries' vectors. */
const MEANING_FILE = '/search-meaning.bin.gz'

/** What the budget of #204 allows over the wire: 4.6 MB. */
const BUDGET_BYTES = 4_600_000

/** The address of the Japanese table's file, which the dialog fetches the first time a question holds a Japanese character. */
const JAPANESE_MEANING_FILE = '/search-meaning-ja.bin.gz'

/** What round 13 allows the Japanese table over the wire: 4.4 MB (it measured 4,215,004 bytes). */
const JAPANESE_BUDGET_BYTES = 4_400_000

/**
 * A description of a switch, written for this test. The words alone put the toggle group first (a "toggle"); with the
 * meaning layer the switch is first. The question before it ("a control with a sliding knob that enables or disables a
 * feature") lost its carousel first when #847 rewrote 39 Read lines and the words' lengths moved. If a later change
 * moves this order too, write another question whose first row the meaning changes, and check both orders on the
 * build with {@link searchRoutes} of `lib/blume-search.ts`, by the words alone and with the meaning.
 */
const SWITCH_QUESTION = 'toggle with a knob sliding left or right'

/** The pages the question ranks first by the words alone, and by the words and the meaning. */
const FIRST_BY_WORDS = '/atlas/components/toggle-group'
const FIRST_BY_MEANING = '/atlas/components/switch'

/** The results the dialog shows for a question: their routes, in order, without the closing link to browse. */
async function rowsOf(dialog: Locator): Promise<string[]> {
  return dialog
    .locator('[role="option"]:not([data-blume-search-browse])')
    .evaluateAll((rows) =>
      rows.map((row) => row.getAttribute('href') ?? '').filter(Boolean),
    )
}

/**
 * Reads how many results the filter chip "All" counts: the list holds a row for each (#807).
 *
 * @param dialog - The search dialog, with an answer shown.
 * @returns The count of the chip "All".
 */
async function countOfAll(dialog: Locator): Promise<number> {
  const all = dialog
    .locator('[data-blume-search-filters]')
    .getByRole('button', { name: /^All \d+$/u })
  return Number((await all.innerText()).replace(/\D/gu, ''))
}

/**
 * Holds the answer of the meaning file until the test lets it go, so that the dialog is seen in the moments between
 * the words' answer and the fused one.
 *
 * @param page - The page.
 * @returns A function that lets the held answer through.
 */
async function holdMeaningFile(page: Page): Promise<() => void> {
  let release: () => void = () => undefined
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(`**${MEANING_FILE}`, async (route) => {
    await gate
    await route.continue()
  })
  return release
}

/**
 * How long the field rests before the dialog asks what it holds: `SETTLE_MS` of the search dialog
 * (`scripts/patches/blume@2.2.7.patch`), turned on the held clock.
 */
const FIELD_REST_MS = 150

/**
 * Opens the search dialog with the keyboard, and types the question into its field.
 *
 * @param page - The page, at an address.
 * @param question - What to type.
 * @returns The dialog.
 */
async function askInDialog(page: Page, question: string): Promise<Locator> {
  await page.keyboard.press('Control+k')
  const dialog = page.getByRole('dialog', { name: 'Search Design World' })
  await dialog.getByRole('combobox').fill(question)
  await answerIsShown(dialog)
  return dialog
}

/**
 * Opens the search dialog with the keyboard and asks the question on the page's held clock ({@link askOnTheHeldClock}).
 *
 * @param page - The page, at an address, with its clock installed before it opened.
 * @param question - What to type.
 * @returns The dialog, with the words' answer shown.
 */
async function askInDialogOnTheHeldClock(
  page: Page,
  question: string,
): Promise<Locator> {
  const indexIsBuilt = meaningIsAsked(page)
  await page.keyboard.press('Control+k')
  const dialog = page.getByRole('dialog', { name: 'Search Design World' })
  await askOnTheHeldClock(page, dialog, question, indexIsBuilt)
  return dialog
}

/**
 * Notes the dialog's request for the meaning file, which it sends once it has built the index: the build is one long
 * task of the page's, and a hold of the clock sent while it runs reaches the page only after it.
 *
 * @param page - The page, before the dialog opens.
 * @returns What settles when the dialog asks for the file.
 */
async function meaningIsAsked(page: Page): Promise<unknown> {
  return page.waitForRequest((request) => request.url().includes(MEANING_FILE))
}

/**
 * Holds the page's clock once the dialog has built its index, then types the question and turns the clock through the
 * field's rest, so that the dialog asks it on the held clock. The index's build is one long task, which the hold's trip
 * to the page would wait behind while the page's clock runs on: on an iPhone's engine on a loaded runner it ran past
 * the hold's second (`Cannot fast-forward to the past`, 1 of 60 runs), so the hold waits for the request that follows
 * the build. The dialog puts a list in the fused order only within a second of the question asked, read
 * from the page's clock: held before the question, that second neither runs out while a loaded machine is slow between
 * two steps of the test, nor lets a test that waits for no reorder pass because it ran out, and the hold's own jump
 * falls before it starts. The rows past the first twelve come a frame after the answer, so the clock turns once more.
 *
 * @param page - The page, with its clock installed before it opened.
 * @param dialog - The open search dialog.
 * @param question - What to type.
 * @param indexIsBuilt - What {@link meaningIsAsked} gave before the dialog opened.
 */
async function askOnTheHeldClock(
  page: Page,
  dialog: Locator,
  question: string,
  indexIsBuilt: Promise<unknown>,
): Promise<void> {
  await indexIsBuilt
  await holdThePageClock(page)
  await dialog.getByRole('combobox').fill(question)
  await turnThePageClock(page, FIELD_REST_MS)
  await answerIsShown(dialog)
  await letTheHeldPageSettle(page)
}

/**
 * Waits until the dialog lists the answer to the question typed and no longer the pages it lists for an empty field
 * ("Popular"): the answer is the group "Results", which stands once the index is built and has ranked the question.
 *
 * @param dialog - The search dialog, with a question typed into its field.
 */
async function answerIsShown(dialog: Locator): Promise<void> {
  await expect(dialog.getByRole('group', { name: 'Results' })).toBeVisible()
  await expect(dialog.getByRole('option').first()).toBeVisible()
}

/**
 * Lets the page, whose clock is held, take in what has just happened: the clock runs a moment, and the round trip
 * lets the promises that a reorder is made of finish.
 *
 * @param page - The page, with its clock held.
 */
async function letTheHeldPageSettle(page: Page): Promise<void> {
  await turnThePageClock(page, 100)
  await page.evaluate(async () => Promise.resolve())
}

/**
 * Waits until the dialog's client has read the meaning file, which it tells the window by an event. The event is noted
 * by the script that {@link noteTheArrivalOfTheMeaning} adds, and not read from the page's timeline: a page whose clock
 * is held has an empty timeline.
 *
 * @param page - The page.
 */
async function meaningIsRead(page: Page): Promise<void> {
  // Asked from here, round trip by round trip, since the page's own polling stands still when its clock is held
  await expect
    .poll(async () =>
      page.evaluate(() => Reflect.get(window, 'meaningArrived') === true),
    )
    .toBe(true)
}

/**
 * Has every page of the test note the arrival of the meaning layer: the dialog's client tells the window by the event
 * `blume:search-meaning` once, and the script remembers it for {@link meaningIsRead}.
 *
 * @param page - The page, before it is opened at an address.
 */
async function noteTheArrivalOfTheMeaning(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.addEventListener('blume:search-meaning', () => {
      Object.assign(window, { meaningArrived: true })
    })
  })
}

test.beforeEach(async ({ page }) => {
  await noteTheArrivalOfTheMeaning(page)
})

test.describe('the meaning layer of the search', { tag: '@desktop' }, () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('is fetched when the dialog first opens and not by any page before, so that no page weighs more for it', async ({
    page,
  }) => {
    // Arrange
    const requested: string[] = []
    page.on('request', (request) => {
      // Only the meaning file's requests are of interest
      if (request.url().includes('search-meaning')) {
        requested.push(request.url())
      }
    })

    // Act
    await page.goto('/')
    await page.goto('/atlas/components/button')
    await page.waitForLoadState('networkidle')
    const beforeOpening = [...requested]
    await askInDialog(page, 'drawer')
    await meaningIsRead(page)

    // Assert
    expect(beforeOpening).toEqual([])
    expect(requested).toHaveLength(1)
  })

  test('is 4.6 MB or less over the wire and is a gzip file the dialog unzips itself', async ({
    page,
  }) => {
    // Arrange
    const response = await page.request.get(MEANING_FILE)

    // Act
    const body = await response.body()

    // Assert
    expect(response.ok()).toBe(true)
    expect(body.length).toBeLessThanOrEqual(BUDGET_BYTES)
    // The preview server and some hosts send the file with the encoding already undone
    const isStillGzip = body[0] === 0x1f && body[1] === 0x8b
    const isUnzipped = body.subarray(0, 5).toString('utf8') === 'DWSM2'
    expect(isStillGzip || isUnzipped).toBe(true)
  })

  test('fetches the Japanese table only once a question holds a Japanese character, and once, so that a reader who asks in English alone fetches nothing more', async ({
    page,
  }) => {
    // Arrange
    const requested: string[] = []
    page.on('request', (request) => {
      // Only the Japanese table's requests are of interest
      if (request.url().includes(JAPANESE_MEANING_FILE)) {
        requested.push(request.url())
      }
    })

    // Act
    await page.goto('/')
    const dialog = await askInDialog(page, 'drawer')
    await meaningIsRead(page)
    await dialog
      .getByRole('combobox')
      .fill('a panel that slides in from the edge')
    await answerIsShown(dialog)
    const afterEnglish = [...requested]
    await dialog.getByRole('combobox').fill('画面の端から出てくるパネル')
    await answerIsShown(dialog)
    await expect.poll(() => requested.length).toBe(1)
    await dialog.getByRole('combobox').fill('横から出てくるメニュー')
    await answerIsShown(dialog)

    // Assert
    expect(afterEnglish).toEqual([])
    expect(requested).toHaveLength(1)
  })

  test('serves the Japanese table in 4.4 MB or less over the wire, as a gzip file the dialog unzips itself', async ({
    page,
  }) => {
    // Arrange
    const response = await page.request.get(JAPANESE_MEANING_FILE)

    // Act
    const body = await response.body()
    // The preview server and some hosts send the file with the encoding already undone: gzipped again as the build
    // gzips it, it is the bytes a host that sends it as it stands puts on the wire
    const isStillGzip = body[0] === 0x1f && body[1] === 0x8b
    const isUnzipped = body.subarray(0, 5).toString('utf8') === 'DWSM2'
    const overTheWire = isStillGzip ? body : gzipSync(body, { level: 9 })

    // Assert
    expect(response.ok()).toBe(true)
    expect(isStillGzip || isUnzipped).toBe(true)
    expect(overTheWire.length).toBeLessThanOrEqual(JAPANESE_BUDGET_BYTES)
  })

  test('serves the notices of the model as plain text and links them from the licence page as a row of its own', async ({
    page,
  }) => {
    // Arrange
    const response = await page.request.get('/search-meaning-licence.txt')

    // Act
    const notices = await response.text()
    await page.goto('/licence')
    const row = page.getByRole('link', {
      name: /Notices of the search's models/u,
    })

    // Assert
    expect(response.ok()).toBe(true)
    expect(response.headers()['content-type']).toContain('text/plain')
    expect(notices).toContain('Copyright (c) 2024 Thomas van Dongen')
    expect(notices).toContain('allenai/c4')
    await expect(row).toBeVisible()
    await expect(row).toHaveAttribute('href', '/search-meaning-licence.txt')
  })

  test('shows the words’ list at once, then the fused list in one step, a row for every result "All" counts again, without the dialog or its list changing size', async ({
    page,
  }) => {
    // Arrange
    await page.clock.install()
    const release = await holdMeaningFile(page)
    await page.goto('/')
    const dialog = await askInDialogOnTheHeldClock(page, SWITCH_QUESTION)
    const list = dialog.locator('[data-blume-search-results]')
    const wordsRows = await rowsOf(dialog)
    const counted = await countOfAll(dialog)
    const dialogBefore = await dialog.boundingBox()
    const listBefore = await list.boundingBox()

    // Act
    release()
    await expect(dialog.getByRole('option').first()).toHaveAttribute(
      'href',
      FIRST_BY_MEANING,
    )
    const fusedRows = await rowsOf(dialog)

    // Assert
    expect(wordsRows[0]).toBe(FIRST_BY_WORDS)
    expect(counted).toBeGreaterThan(12)
    expect(wordsRows).toHaveLength(counted)
    expect(fusedRows).toHaveLength(counted)
    expect(await dialog.boundingBox()).toEqual(dialogBefore)
    expect(await list.boundingBox()).toEqual(listBefore)
  })

  test('puts nothing out of place while motion is reduced: the same answer and the same boxes', async ({
    page,
  }) => {
    // Arrange
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.clock.install()
    const release = await holdMeaningFile(page)
    await page.goto('/')
    const dialog = await askInDialogOnTheHeldClock(page, SWITCH_QUESTION)
    const dialogBefore = await dialog.boundingBox()

    // Act
    release()
    await expect(dialog.getByRole('option').first()).toHaveAttribute(
      'href',
      FIRST_BY_MEANING,
    )

    // Assert
    expect(await dialog.boundingBox()).toEqual(dialogBefore)
  })

  test('leaves the list as it is when the reader has moved in it with the arrow keys before the file arrives', async ({
    page,
  }) => {
    // Arrange
    await page.clock.install()
    const release = await holdMeaningFile(page)
    await page.goto('/')
    const dialog = await askInDialogOnTheHeldClock(page, SWITCH_QUESTION)
    const wordsRows = await rowsOf(dialog)
    await page.keyboard.press('ArrowDown')
    await expect(dialog.getByRole('option').nth(1)).toHaveAttribute(
      'aria-selected',
      'true',
    )

    // Act
    release()
    await meaningIsRead(page)
    await letTheHeldPageSettle(page)

    // Assert
    expect(await rowsOf(dialog)).toEqual(wordsRows)
    await expect(dialog.getByRole('option').nth(1)).toHaveAttribute(
      'aria-selected',
      'true',
    )
  })

  test('leaves the list as it is when the reader has moved the pointer onto a row before the file arrives, so that no other page comes under it', async ({
    page,
  }) => {
    // Arrange
    await page.clock.install()
    const release = await holdMeaningFile(page)
    await page.goto('/')
    const dialog = await askInDialogOnTheHeldClock(page, SWITCH_QUESTION)
    const wordsRows = await rowsOf(dialog)
    const hovered = dialog.getByRole('option').nth(5)
    const box = await hovered.boundingBox()
    // A row has a box when it is on the screen
    if (box === null) {
      throw new Error('the sixth row has no box')
    }
    const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    await page.mouse.move(centre.x - 60, centre.y - 60)
    await page.mouse.move(centre.x, centre.y, { steps: 6 })
    await expect(hovered).toHaveAttribute('aria-selected', 'true')

    // Act
    release()
    await meaningIsRead(page)
    await letTheHeldPageSettle(page)

    // Assert
    expect(await rowsOf(dialog)).toEqual(wordsRows)
    await expect(hovered).toHaveAttribute('href', wordsRows[5] ?? '')
    await expect(hovered).toHaveAttribute('aria-selected', 'true')
  })

  test('leaves the list as it is when the reader has pressed Tab out of the field before the file arrives, so that the focus is not lost with the rows', async ({
    page,
  }) => {
    // Arrange
    await page.clock.install()
    const release = await holdMeaningFile(page)
    await page.goto('/')
    const dialog = await askInDialogOnTheHeldClock(page, SWITCH_QUESTION)
    const wordsRows = await rowsOf(dialog)
    // Where Tab leads from the field is each engine's own (a row's link, a pill, or out of the page): the test notes it
    await page.keyboard.press('Tab')
    const isStillInTheField = await page.evaluate(() => {
      Object.assign(window, { focusedByTab: document.activeElement })
      return document.activeElement?.matches('input') === true
    })

    // Act
    release()
    await meaningIsRead(page)
    await letTheHeldPageSettle(page)

    // Assert
    expect(isStillInTheField).toBe(false)
    expect(await rowsOf(dialog)).toEqual(wordsRows)
    expect(
      await page.evaluate(
        () => document.activeElement === Reflect.get(window, 'focusedByTab'),
      ),
    ).toBe(true)
  })

  test('leaves the list as it is when the file arrives more than a second after the question was asked, so that a slow line never reorders a list the reader is already in', async ({
    page,
  }) => {
    // Arrange
    await page.clock.install()
    const release = await holdMeaningFile(page)
    await page.goto('/')
    const dialog = await askInDialogOnTheHeldClock(page, SWITCH_QUESTION)
    const wordsRows = await rowsOf(dialog)
    // The page's clock runs on for a second and a half, and then the file arrives
    await turnThePageClock(page, 1_500)

    // Act
    release()
    await meaningIsRead(page)
    await letTheHeldPageSettle(page)

    // Assert
    expect(wordsRows[0]).toBe(FIRST_BY_WORDS)
    expect(await rowsOf(dialog)).toEqual(wordsRows)
  })

  test('answers a question typed after the file has arrived in the fused order at once, and Enter opens the first row', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await meaningIsRead(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    await dialog.getByRole('combobox').fill(SWITCH_QUESTION)
    await expect(dialog.getByRole('option').first()).toHaveAttribute(
      'href',
      FIRST_BY_MEANING,
    )
    await page.keyboard.press('Enter')

    // Assert
    await expect(page).toHaveURL(new RegExp(`${FIRST_BY_MEANING}$`, 'u'))
  })

  test('keeps the pages the words found when the file arrives, so that a name typed alone does not list parts that only sound close to it', async ({
    page,
  }) => {
    // Arrange
    await page.clock.install()
    const release = await holdMeaningFile(page)
    await page.goto('/')
    const dialog = await askInDialogOnTheHeldClock(page, 'drawer')
    const wordsRows = await rowsOf(dialog)

    // Act
    release()
    await meaningIsRead(page)
    await letTheHeldPageSettle(page)
    const fusedRows = await rowsOf(dialog)

    // Assert
    // Every page the words found stands in the fused list, and no other: the layer puts them in another order alone
    expect(wordsRows.length).toBeGreaterThan(12)
    expect(fusedRows.toSorted()).toEqual(wordsRows.toSorted())
    await expect(dialog.getByRole('option').first()).toHaveAttribute(
      'href',
      '/atlas/components/drawer',
    )
  })

  test('still says that nothing matches for a sentence of little words, since the layer never answers alone', async ({
    page,
  }) => {
    // Arrange
    await page.goto('/')
    await page.keyboard.press('Control+k')
    await meaningIsRead(page)
    const dialog = page.getByRole('dialog', { name: 'Search Design World' })

    // Act
    await dialog.getByRole('combobox').fill('the a of an')

    // Assert
    await expect(dialog.locator('[data-blume-search-miss]')).toBeVisible()
    await expect(dialog.getByRole('option')).toHaveCount(0)
  })
})

// The screens that a finger is the reader's pointer on: a phone, which is a mobile browser, and a tablet
for (const screen of [
  { name: 'a phone', width: 390, height: 844, isPhone: true },
  { name: 'a tablet 768 px wide', width: 768, height: 1024, isPhone: false },
]) {
  test.describe(`the meaning layer of the search on ${screen.name}`, () => {
    test.use({
      viewport: { width: screen.width, height: screen.height },
      hasTouch: true,
      isMobile: screen.isPhone,
    })

    test(`on ${screen.name} a dialog opened by a tap puts the fused list in place of the words’ list when the file arrives, a row for every result "All" counts again, without its box changing`, async ({
      page,
    }) => {
      // Arrange
      await page.clock.install()
      const release = await holdMeaningFile(page)
      await page.goto('/')
      const indexIsBuilt = meaningIsAsked(page)
      await page
        .locator('[data-blume-header]')
        .getByRole('button', { name: 'Search' })
        .tap()
      const dialog = page.getByRole('dialog', { name: 'Search Design World' })
      await askOnTheHeldClock(page, dialog, SWITCH_QUESTION, indexIsBuilt)
      const wordsRows = await rowsOf(dialog)
      const counted = await countOfAll(dialog)
      const dialogBefore = await dialog.boundingBox()

      // Act
      release()
      await expect(dialog.getByRole('option').first()).toHaveAttribute(
        'href',
        FIRST_BY_MEANING,
      )
      const fusedRows = await rowsOf(dialog)

      // Assert
      expect(wordsRows[0]).toBe(FIRST_BY_WORDS)
      expect(counted).toBeGreaterThan(12)
      expect(wordsRows).toHaveLength(counted)
      expect(fusedRows).toHaveLength(counted)
      expect(await dialog.boundingBox()).toEqual(dialogBefore)
    })
  })
}
